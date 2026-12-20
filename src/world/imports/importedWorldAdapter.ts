import * as THREE from 'three';
import { ChunkedWorldAdapter as MorphAdapter } from '#jielliuq-morph/three';
import { morphEngine } from '../../flight/packagedMotion';
import { ChunkedWorldAdapter as PackageAdapter } from '#jielliuq/three';
import { ChunkedWorldAdapter as ApertureAdapter } from '#jielliuq-aperture/three';
import { ChunkedWorldAdapter as ContinuityAdapter } from '#jielliuq-continuity/three';
import type { SurfaceLease } from '#jielliuq-continuity';
import type { GlideState } from '../../flight/surfaceGlide';
import { forwardFromAttitude, type Vec3 } from '../../core/math';
import { ChunkedWorldAdapter } from '../chunkedWorldAdapter';
import { fingerprintValues, seededRandom } from '../deterministic';
import type { RenderableWorld, SpawnState } from '../renderWorld';
import { range } from '../rng';
import { resolveWorldSettings } from '../worldConfig';
import type { SurfaceProvider, WorldStats } from '../worldTypes';
import { UnifiedSurfaceQuery } from '../unifiedSurfaceQuery';
import type { ImportedMotion } from './importedMotion';
import { disposeWorldScenes, type AnalyzedWorldScene } from './sceneAnalyzer';
import type { WorldManifest } from './worldManifest';
import { motionCompatibility } from './motionCompatibility';
import type { DistrictAssets } from '../hybrid/importDistrict';

export class ImportedWorldAdapter implements RenderableWorld, SurfaceProvider {
  public readonly kind = 'imported';
  public readonly settings;
  public readonly root: THREE.Group;
  public readonly motionCompatibility;
  private readonly adapter: ChunkedWorldAdapter | MorphAdapter | PackageAdapter | ApertureAdapter | ContinuityAdapter;
  private trajectoryLease?: SurfaceLease;
  private readonly districtSurfaces?: Set<string>;
  private readonly surfaces = new UnifiedSurfaceQuery({
    queryNearest: (position, range) => this.adapter.queryNearest(position, range),
    queryProximity: (position, range) => this.adapter.queryNearest(position, range, this.surfaceId),
    queryGlide: (position, range) => this.adapter.queryGlide(position, range, this.surfaceId),
  });
  private spawn?: SpawnState;
  private readonly collisionView = new THREE.Group();
  private readonly surfaceId: string;
  private disposed = false;
  public disposedGeometryCount = 0;

  public constructor(
    public readonly manifest: WorldManifest,
    private readonly scene: AnalyzedWorldScene,
    private readonly sourceScenes: readonly THREE.Group[],
    private readonly motion?: ImportedMotion,
    forceLegacy = false,
    public readonly district?: DistrictAssets,
  ) {
    this.motionCompatibility = district?.motion ?? motionCompatibility(manifest, forceLegacy);
    this.adapter = this.motionCompatibility.engine === 'legacy' ? new ChunkedWorldAdapter()
      : this.motionCompatibility.engine === morphEngine ? new MorphAdapter()
      : district ? new ContinuityAdapter() : this.motionCompatibility.engine === 'jielliuq/0.4.0' ? new ApertureAdapter() : new PackageAdapter();
    this.settings = resolveWorldSettings({ seed: String(district?.manifest.seed ?? Number.parseInt(manifest.id.slice(0, 8), 16)) });
    const origin = { x: 0, y: 0, z: 0 };
    const physicalId = district?.collision.sha256 ?? manifest.id;
    this.surfaceId = `local-${physicalId}-surface`;
    if (district) this.districtSurfaces = new Set(scene.surfaceSpans!.SURFACE.map(span => span.id));
    for (const [geometry, id, surfaceSpans] of [
      [scene.surfaces, this.surfaceId, scene.surfaceSpans?.SURFACE],
      [scene.foundation, 'vertical-core-footings-v1', undefined],
      [scene.basin, 'watershed-'+physicalId, undefined],
      [scene.obstacles, `local-${physicalId}-obstacle`, scene.surfaceSpans?.OBSTACLE],
    ] as const) {
      if (!geometry) continue;
      this.adapter.addChunk({ id, chunkX: 0, chunkZ: 0, origin, bounds: geometry.boundingBox!, geometry, surfaceSpans });
    }
    motion?.attach(this.surfaces.dynamic, scene.dynamic, this.collisionView);
    for (const [geometry, color] of [[scene.surfaces, 0x62ffd6], [scene.obstacles, 0xffa178], [scene.foundation, 0xffa178], [scene.basin,0xadd898]] as const) {
      if (!geometry) continue;
      this.collisionView.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.62, depthWrite: false,
        wireframe: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      })));
    }
    // The collision vertices already include the imported scene's transform.
    const group = new THREE.Group();
    group.name = 'imported-world';
    group.add(scene.root, this.collisionView);
    this.root = group;
    this.setCollisionVisible(false);
    if (district) district.leases.publish(district.manifest.chunks[0].id,district.collision.sha256,
      () => this.releaseResources(),district.leases.worldEpoch);
  }

  /** Hold support throughout capture, contact, reacquisition and the swept handoff. */
  public retainMotion(state: GlideState): boolean {
    if (!this.district) return true;
    if (this.disposed) return false;
    if (state.phase === 'FLIGHT' || state.phase === 'ARMED') return true;
    const surface = state.trajectory?.surfaceId ?? state.logicalSurfaceId ?? state.surfaceId;
    // A release or recovery step can carry forward the previous accepted surface.
    if (this.trajectoryLease?.valid() && (!surface || this.trajectoryLease.identity.surfaceId === surface)) return true;
    if (!surface || !this.districtSurfaces?.has(surface)) return false;
    const next = this.district.leases.acquire(this.district.manifest.chunks[0].id, surface);
    if (!next) return false;
    this.trajectoryLease?.release();
    this.trajectoryLease = next;
    return true;
  }

  public releaseTrajectory(): void {
    this.trajectoryLease?.release();
    this.trajectoryLease = undefined;
  }

  public setCollisionVisible(visible: boolean): void {
    this.collisionView.visible = visible;
  }

  public isCollisionVisible(): boolean { return this.collisionView.visible; }

  public getSpawn(): SpawnState {
    return this.getDefaultSpawn();
  }

  public getDefaultSpawn(): SpawnState {
    const spawn = this.spawn ??= this.chooseSpawn();
    return { ...spawn, position: { ...spawn.position } };
  }

  public getRenderOrigin(): Vec3 { return { x: 0, y: 0, z: 0 }; }
  public getLocalPosition(position: Vec3): Vec3 { return { ...position }; }
  public isCollisionCovered(position: Vec3): boolean {
    // A fully installed finite file contains its entire physical world, including
    // empty exterior space. Retiring its last owner removes that proof of coverage.
    return !this.disposed && Number.isFinite(position.x + position.y + position.z);
  }
  public isCompanionCovered(position: Vec3): boolean { return this.isCollisionCovered(position); }
  public semanticCandidates(position: Vec3) { return this.scene.semantics?.near(position) ?? []; }
  public getAdapterStats() { return this.adapter.getStats(); }
  public queryNearest(position: Vec3, maxDistance: number) { return this.isGlideVolumeCovered(position,maxDistance) ? this.surfaces.queryNearest(position, maxDistance) : null; }
  public queryGlide(position: Vec3, range: number) { return this.queryGlideAhead(position, range, 0); }
  public queryGlideAhead(position: Vec3, range: number, seconds: number, includeObstacles = false) {
    if (!this.isGlideVolumeCovered(position,range) || !Number.isFinite(seconds)) return null;
    const hit = this.surfaces.queryGlideAhead(position, range, seconds, includeObstacles);
    if (!this.district || !hit) return hit;
    // The BVH batches several surfaces. Publish the contacted face's stable ID
    // to both trajectory planners and contact following, including first capture.
    const id = hit.contact?.logicalSurfaceId;
    return id && this.districtSurfaces?.has(id) ? {...hit, surfaceId:id} : null;
  }
  public isGlideVolumeCovered(center: Vec3, radius = 0) {
    return Number.isFinite(radius) && radius >= 0 && this.isCollisionCovered(center);
  }
  public glideChordClear(from: Vec3, to: Vec3, radius: number, start: number, end: number) {
    if (!this.isGlideVolumeCovered(from,radius) || !this.isGlideVolumeCovered(to,radius) || !Number.isFinite(start) || !Number.isFinite(end)) return false;
    if (this.adapter instanceof PackageAdapter || this.adapter instanceof ApertureAdapter || this.adapter instanceof ContinuityAdapter) {
      return !this.adapter.sweepSphere(from, to, radius);
    }
    return this.surfaces.glideChordClear(from, to, radius, start, end);
  }
  public queryProximity(position: Vec3, maxDistance: number) { return this.surfaces.queryProximity(position, maxDistance); }
  public queryStatic(position: Vec3, range: number) { return this.surfaces.queryStatic(position, range); }
  public sweepDynamic(from: Vec3, to: Vec3, radius: number) { return this.surfaces.sweepDynamic(from, to, radius); }
  public stepMotion(dt: number): void { this.motion?.step(dt); }
  public resetMotion(): void { this.motion?.reset(); }
  public setMotionRunning(running: boolean): void { this.motion?.setRunning(running); }
  public isMotionRunning(): boolean { return this.motion?.isRunning ?? false; }
  public getDynamicSnapshot() { return this.motion?.snapshot() ?? []; }

  public routeHint(position: Vec3, forward: Vec3): Vec3 | undefined {
    let best: Vec3 | undefined;
    let bestCost = Infinity;
    for (const point of this.scene.routeHints ?? []) {
      const dx = point.x - position.x, dy = point.y - position.y, dz = point.z - position.z;
      const ahead = dx * forward.x + dy * forward.y + dz * forward.z;
      const distance = Math.hypot(dx,dy,dz);
      if (ahead < 12 || distance > 110 || ahead < 0.5 * distance) continue;
      const cost = Math.abs(distance - 65) + distance - ahead;
      if (cost < bestCost) {
        bestCost = cost;
        best = {x:point.x,y:point.y,z:point.z};
      }
    }
    return best;
  }

  public getFingerprint(): number {
    const source = [this.manifest.id, JSON.stringify(this.manifest.options)];
    return this.manifest.variant ? fingerprintValues(...source, String(this.manifest.variant.seed)) : fingerprintValues(...source);
  }

  public getStats(): WorldStats {
    const triangles = this.disposed ? 0 : this.scene.triangles;
    return { chunks: 0, buildings: 0, bridges: 0, islands: 0,
      collisionTriangles: this.disposed ? 0 : this.manifest.collisionTriangles + ((this.scene.foundation?.attributes.position.count ?? 0)+(this.scene.basin?.index?.count ?? 0))/3, renderTriangles: triangles };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.releaseTrajectory();
    if (this.district) this.district.leases.reset(this.district.leases.worldEpoch + 1);
    else this.releaseResources();
  }
  private releaseResources(): void {
    this.disposed = true;
    this.scene.semantics?.dispose();
    this.adapter.dispose();
    const moving = this.surfaces.dynamic.count;
    this.motion?.dispose();
    this.surfaces.dynamic.dispose();
    this.disposedGeometryCount = moving + disposeWorldScenes([...this.sourceScenes, this.collisionView]);
    this.root.clear();
  }

  private chooseSpawn(): SpawnState {
    const { options } = this.manifest;
    const yaw = THREE.MathUtils.degToRad(options.spawnYaw);
    const entry = this.district?.manifest.spawn;
    const aim = entry && new THREE.Vector3().fromArray(entry.toward).sub(new THREE.Vector3().fromArray(entry.position));
    const pitch = aim ? Math.atan2(aim.y, Math.hypot(aim.x,aim.z)) : 0;
    const speed = 66;
    const direction = forwardFromAttitude({ yaw, pitch, roll: 0 });
    const safe = (position: Vec3, corridor = 22, heading = direction) => {
      for (let distance = 0; distance <= corridor; distance += 2) {
        const point = { x: position.x + distance * heading.x, y: position.y + distance * heading.y, z: position.z + distance * heading.z };
        if (this.queryNearest(point, 6.5)) return false;
      }
      return true;
    };
    const clearVariantCorridor = (position: Vec3): boolean => {
      if (!safe(position, 60)) return false;
      if (!this.motion || !this.surfaces.dynamic.count) return true;
      try {
        for (let step = 0; step < 10; step++) {
          this.motion.step(0.1);
          if (!safe(position, 60)) return false;
        }
        return true;
      } finally { this.motion.reset(); }
    };
    if (options.spawn) {
      const clear = this.manifest.variant ? clearVariantCorridor(options.spawn) : safe(options.spawn);
      if (!clear) throw new Error('出生点或前方航线太靠近碰撞面，请调整坐标或使用自动出生点。');
      return { position: { ...options.spawn }, yaw, pitch, speed };
    }

    const authored = this.scene.authoredSpawn;
    if (authored && !options.spawnYaw && this.scene.bounds.distanceToPoint(authored.position) <= 120) {
      const {x,y,z} = authored.position;
      const heading = forwardFromAttitude({yaw:authored.yaw,pitch,roll:0});
      if (safe({x,y,z}, 60, heading)) return {position:{x,y,z},yaw:authored.yaw,pitch,speed};
    }
    const { max } = this.scene.bounds;
    const edge = Math.abs(direction.x) * max.x + Math.abs(direction.z) * max.z;
    const y = max.y + 14;
    const approach = { x: -(edge + 10) * direction.x, y, z: -(edge + 10) * direction.z };
    if (this.manifest.variant) {
      const random = seededRandom(this.manifest.id, this.manifest.variant.seed, 'imported-corridor-v1');
      const cross = { x: -direction.z, z: direction.x };
      const halfWidth = Math.abs(cross.x) * max.x + Math.abs(cross.z) * max.z;
      for (let lane = 0; lane < 14; lane++) {
        const lateral = range(random, -0.84, 0.84) * halfWidth;
        const position = { x: approach.x + cross.x * lateral, y: Math.max(12, max.y * range(random, 0.28, 0.84)),
          z: approach.z + cross.z * lateral };
        const entrance = { x: position.x + direction.x * 50, y: position.y, z: position.z + direction.z * 50 };
        if (this.queryProximity(entrance, 48) && clearVariantCorridor(position)) return { position, yaw, pitch, speed };
      }
      if (clearVariantCorridor(approach)) return { position: approach, yaw, pitch, speed };
      throw new Error('此变体没有安全的出生航线。');
    }
    for (const position of [approach, { x: 0, y, z: 0 },
      { x: max.x * 0.65, y, z: max.z * 0.65 }, { x: -max.x * 0.65, y, z: -max.z * 0.65 }]) {
      if (safe(position) && (this.queryProximity(position, 32) || this.queryNearest(position, 32))) return { position, yaw, pitch, speed };
    }
    return { position: approach, yaw, pitch, speed };
  }
}
