import { Scene, type Camera, type Group, type Vector3, type WebGLRenderer } from 'three';
import type { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import { loadAsset, type Asset } from '../world/hybrid/package';

const maximumSplats = 65536;
const parallaxMargin = 32;
const minimumSeparation = 128;
type Bounds = Asset['bounds'];

// Leave the authored view untouched inside the flying district. Outside, approach
// a finite observation point smoothly (unit derivative on both sides of the edge).
export function backdropOffset(eye: number, lo: number, hi: number): number {
  const edge = Math.max(lo, Math.min(hi, eye));
  const extra = eye - edge;
  return extra - extra / (1 + Math.abs(extra) / parallaxMargin);
}
export class DistrictSkyline {
  private controller?: AbortController;
  private pending?: Promise<void>;
  private mesh?: SplatMesh;
  private spark?: SparkRenderer;
  private scope?: Scene;
  private districtBounds?: Bounds;
  public status: 'off'|'loading'|'visible'|'unavailable' = 'off';
  public count = 0;
  public decodeMs = 0;
  public constructor(private readonly renderer: WebGLRenderer) {}
  public async load(root: Group, base: URL, asset: Asset, physical: Bounds) {
    this.release();
    this.status = 'loading';
    const controller = this.controller = new AbortController();
    // WASM decoding already in progress cannot be interrupted. At most one decoder
    // holds data. Superseded requests leave the queue without allocating a page.
    if (this.pending) await this.pending;
    if (controller.signal.aborted) return;
    let complete!: () => void;
    const pending = this.pending = new Promise<void>(resolve => { complete = resolve; });
    let mesh: SplatMesh | undefined;
    let spark: SparkRenderer | undefined;
    try {
      if (asset.byteLength > maximumSplats * 32 || asset.byteLength % 32) throw Error('Skyline page outside budget');
      const bytes = await loadAsset(base, asset, controller.signal);
      const data = new DataView(bytes);
      // A rotating ellipsoid fits inside a sphere of three times its largest sigma.
      // Every possible effective camera XZ is in the physical AABB plus the margin.
      const safeRadius = Math.hypot(...[0,2].map(axis =>
        Math.max(Math.abs(physical.min[axis]), Math.abs(physical.max[axis])) + parallaxMargin)) + minimumSeparation;
      for (let offset = 0; offset < bytes.byteLength; offset += 32) {
        for (let j = 0; j < 6; j++) {
          const value = data.getFloat32(offset + j*4, true);
          if (!Number.isFinite(value) || (j >= 3 && value <= 0)) throw Error('Invalid skyline Gaussian');
        }
        const extent = 3 * Math.max(...[12,16,20].map(i => data.getFloat32(offset+i,true)));
        if (Math.hypot(data.getFloat32(offset,true),data.getFloat32(offset+8,true)) - extent < safeRadius)
          throw Error('Skyline enters the playable district');
      }
      const api = await import('@sparkjsdev/spark');
      controller.signal.throwIfAborted();
      const start = performance.now();
      mesh = new api.SplatMesh({fileBytes: bytes, fileType: api.SplatFileType.SPLAT, raycastable: false,
        maxSplats: bytes.byteLength / 32, editable: false, enableLod: false});
      await mesh.initialized;
      controller.signal.throwIfAborted();
      // This immutable generator has no global splat edits or dependencies on
      // game objects. Spark can discover its generators in this subtree while
      // Three still draws it in the original scene, camera and depth buffer.
      const scope = new Scene();
      scope.name = 'Vertical Core Gaussian skyline';
      class SkylineRenderer extends api.SparkRenderer {
        override onBeforeRender(renderer: WebGLRenderer, _scene: Scene, camera: Camera) {
          super.onBeforeRender(renderer, scope, camera);
        }
      }
      spark = new SkylineRenderer({renderer: this.renderer, enableLod: false, maxPagedSplats: maximumSplats});
      scope.add(spark, mesh);
      root.add(scope);
      this.scope = scope;
      this.spark = spark; this.mesh = mesh; this.districtBounds = physical;
      this.count = bytes.byteLength / 32;
      this.decodeMs = performance.now() - start;
      this.status = 'visible';
    } catch {
      mesh?.dispose(); spark?.dispose();
      if (!controller.signal.aborted) this.status = 'unavailable';
    } finally {
      if (this.pending === pending) this.pending = undefined;
      complete();
    }
  }
  public get offset() {
    const p = this.mesh?.position;
    return p ? {x:p.x,y:p.y,z:p.z} : null;
  }
  public follow(eye: Vector3) {
    const bounds = this.districtBounds;
    if (!this.mesh || !bounds) return;
    this.mesh.position.set(backdropOffset(eye.x,bounds.min[0],bounds.max[0]),
      backdropOffset(eye.y,bounds.min[1],bounds.max[1]),backdropOffset(eye.z,bounds.min[2],bounds.max[2]));
  }
  public release() {
    this.districtBounds = undefined;
    this.controller?.abort();
    this.controller = undefined;
    this.scope?.removeFromParent(); this.scope = undefined;
    this.mesh?.removeFromParent(); this.mesh?.dispose(); this.mesh = undefined;
    this.spark?.removeFromParent(); this.spark?.dispose(); this.spark = undefined;
    this.status = 'off'; this.count = 0; this.decodeMs = 0;
  }
}
