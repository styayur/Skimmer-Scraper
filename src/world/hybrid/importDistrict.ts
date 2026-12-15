import { surfaceDetail } from '../surfaceDetail';
import { Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { MOTION_CAPABILITIES, negotiateMotionCapabilities, observeStaticIdentity, SurfaceLeasePool,
  type MotionQualification, type PhysicalIdentity } from 'jielliuq-continuity';
import { defaultWorldImportOptions } from '../imports/worldManifest';
import { analyzeWorldScene, disposeWorldScenes, type AnalyzedWorldScene } from '../imports/sceneAnalyzer';
import type { ConfigureWorldTextures } from '../imports/worldCodecs';
import { inspectWorldGlb } from '../imports/worldGlbPreflight';
import { ImportedWorldAdapter } from '../imports/importedWorldAdapter';
import { matchesLabBounds, type LabEntry, type readLabFolder } from './labPackage';
import { districts, type District } from './districts';
import { fetchBytes, loadAsset, point, readDistrictManifest, sha256, type Asset, type DistrictManifest } from './package';

// Reviewed client records are copied alongside replay evidence. The manifest cannot grant permission.
import reviewed from './qualification.json';
import verdant from './verdant-qualification.json';
const qualifications: readonly MotionQualification[] = [reviewed, verdant] as MotionQualification[];
export const districtEngine = 'jielliuq/' + MOTION_CAPABILITIES.version;

export interface DistrictAssets {
  entry: District | LabEntry;
  manifest: DistrictManifest;
  collision: Asset;
  base: URL;
  identity: PhysicalIdentity;
  leases: SurfaceLeasePool;
  motion: {engine: string; reason: string};
}
export async function importDistrict(url: URL, expectedManifest: string, epoch: number,
  signal: AbortSignal, configure: ConfigureWorldTextures, forceLegacy: boolean,
  local?: Awaited<ReturnType<typeof readLabFolder>>) {
  const lab = import.meta.env.DEV ? local : undefined;
  const raw = lab?.raw ?? await fetchBytes(url, 128*1024, signal);
  if (await sha256(raw) !== expectedManifest) throw Error('District manifest identity mismatch');
  const manifest = readDistrictManifest(raw);
  const entry = lab?.entry ?? districts.find(d => d.hash === expectedManifest && d.id === manifest.worldId);
  if (!entry || entry.hash !== expectedManifest || entry.id !== manifest.worldId) throw Error('Unrecognized world identity');
  const resources = new Map<Asset['role'], ArrayBuffer>();
  for (const descriptor of manifest.assets.filter(a => a.required))
    resources.set(descriptor.role, lab ? await lab.asset(descriptor,signal) : await loadAsset(url, descriptor, signal));
  const collision = manifest.assets.find(a => a.role === 'collision')!;
  const collisionData = resources.get('collision')!, meshData = resources.get('mesh')!, motionData = resources.get('motion')!;
  const collisionInfo = inspectWorldGlb(collisionData), meshInfo = inspectWorldGlb(meshData);
  const decode = (role: Asset['role'], format: string) => {
    const value = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(resources.get(role)));
    if (value?.format !== format || value.version !== 1) throw Error('Unsupported ' + role + ' resource');
    return value;
  };
  const routes = decode('motion','v2w-static-routes').routes;
  const anchors = decode('semantic','v2w-city-semantics').anchors;
  const regions = decode('structure','v2w-urban-structure').districts;
  if (!Array.isArray(routes) || !routes.length || routes.length > 64 || !Array.isArray(anchors) || anchors.length > 256 ||
    !Array.isArray(regions) || regions.length !== 1) throw Error('Invalid district resources');
  const direction = new Vector3().fromArray(manifest.spawn.toward).sub(new Vector3().fromArray(manifest.spawn.position));
  const [x,y,z] = manifest.spawn.position;
  const options = {...defaultWorldImportOptions, spawn:{x,y,z}, spawnYaw: Math.atan2(-direction.x,-direction.z)*180/Math.PI};
  const { parseWorldGlb } = await import('../imports/worldCodecs');
  const owned: Group[] = [];
  let scene: AnalyzedWorldScene | undefined;
  let world: ImportedWorldAdapter | undefined;
  try {
    signal.throwIfAborted();
    const solids = await parseWorldGlb(collisionData, collisionInfo.extensions, configure);
    owned.push(...solids.scenes);
    if (solids.animations.length) throw Error('Animated collision is unsupported');
    scene = analyzeWorldScene(solids.scene, options, undefined, undefined, true);
    const min = scene.bounds.min.toArray(), max = scene.bounds.max.toArray();
    if (lab ? (!matchesLabBounds(min,collision.bounds.min,'min') || !matchesLabBounds(max,collision.bounds.max,'max'))
      : min.some((n,i) => Math.abs(n-collision.bounds.min[i]) > 0.0001) ||
      max.some((n,i) => Math.abs(n-collision.bounds.max[i]) > 0.0001))
      throw Error('Decoded collision bounds differ from the declared finite geometry');
    const surfaces = new Set(scene.surfaceSpans!.SURFACE.map(span => span.id));
    scene.routeHints = [];
    for (const route of routes) {
      if (!surfaces.has(route.surfaceId) || !Array.isArray(route.points) || route.points.length < 2 ||
        route.points.length > 512 || !route.points.every(point)) throw Error('Unresolved motion route');
      for (const p of route.points) scene.routeHints.push(new Vector3().fromArray(p));
    }
    signal.throwIfAborted();
    const skins = await parseWorldGlb(meshData, meshInfo.extensions, configure);
    owned.push(...skins.scenes);
    scene.root = skins.scene;
    scene.triangles = 0;
    skins.scene.traverseVisible(node => {
      if (!(node instanceof Mesh)) return;
      scene!.triangles += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3;
      if (lab || !(node.material instanceof MeshStandardMaterial)) return;
      // Only the two digest-verified district skins use these authored material roles.
      const role = node.material.name;
      node.receiveShadow = !node.material.transparent;
      node.castShadow = node.receiveShadow && !['river','shelf','lantern'].includes(role);
      if (role === 'limestone') surfaceDetail(node.material,'limestone');
      if (role === 'glass' || role === 'glass-bays') surfaceDetail(node.material,'bay');
      if (role === 'shelf' || role === 'river') surfaceDetail(node.material,'river');
      if (role === 'strata' || role === 'deep') surfaceDetail(node.material,'strata');
    });
    const identity = await observeStaticIdentity({...manifest, transform:collision.transform,
      collisionBytes:new Uint8Array(collisionData), motionBytes:new Uint8Array(motionData)});
    const decision = negotiateMotionCapabilities({identity,geometry:'finite-static', coordinates:'RH-Y-up-meters',
      profile:manifest.motion.profile,required:manifest.motion.required,bodyRadius:3.2,fixedHz:120},qualifications);
    signal.throwIfAborted();
    const district: DistrictAssets = { entry, manifest, collision, identity, base: url, leases:new SurfaceLeasePool(epoch),
      motion:lab ? {engine:'legacy',reason:'experimental-unqualified'} : {engine:decision.supported && !forceLegacy ? districtEngine : 'legacy',reason:forceLegacy?'requested':decision.reason}};
    const size = scene.bounds.getSize(new Vector3());
    world = new ImportedWorldAdapter({id:expectedManifest,name:entry.title,options,
      bounds:{x:size.x,y:size.y,z:size.z},bytes:manifest.assets.filter(a=>a.required).reduce((n,a)=>n+a.byteLength,0),
      nodes:scene.nodes,materials:scene.materials,textures:scene.textures,texturePixels:meshInfo.texturePixels,
      triangles:scene.triangles,collisionTriangles:scene.collisionTriangles,meshRoles:scene.meshRoles,animations:[]},scene,owned,undefined,!!lab || forceLegacy,district);
    world.getDefaultSpawn();
    return world;
  } catch (error) {
    if (world) world.dispose();
    else { scene?.semantics?.dispose(); scene?.surfaces?.dispose(); scene?.obstacles?.dispose(); disposeWorldScenes(owned); }
    throw error;
  }
}
