import type { Group, WebGLRenderer } from 'three';
import type { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import { loadAsset, type Asset } from '../world/hybrid/package';

const maximumSplats = 65536;
export class DistrictSkyline {
  private controller?: AbortController;
  private mesh?: SplatMesh;
  private spark?: SparkRenderer;
  public status: 'off'|'loading'|'visible'|'unavailable' = 'off';
  public count = 0;
  public decodeMs = 0;
  public constructor(private readonly renderer: WebGLRenderer) {}
  public async load(root: Group, base: URL, asset: Asset) {
    this.release();
    this.status = 'loading';
    const controller = this.controller = new AbortController();
    let mesh: SplatMesh | undefined;
    let spark: SparkRenderer | undefined;
    try {
      if (asset.byteLength > maximumSplats * 32 || asset.byteLength % 32) throw Error('Skyline page outside budget');
      const bytes = await loadAsset(base, asset, controller.signal);
      const data = new DataView(bytes);
      for (let offset = 0; offset < bytes.byteLength; offset += 32) {
        for (let j = 0; j < 6; j++) {
          const value = data.getFloat32(offset + j*4, true);
          if (!Number.isFinite(value) || (j >= 3 && value <= 0)) throw Error('Invalid skyline Gaussian');
        }
      }
      const api = await import('@sparkjsdev/spark');
      controller.signal.throwIfAborted();
      const start = performance.now();
      mesh = new api.SplatMesh({fileBytes: bytes, fileType: api.SplatFileType.SPLAT, raycastable: false,
        maxSplats: bytes.byteLength / 32, editable: false, enableLod: false});
      await mesh.initialized;
      controller.signal.throwIfAborted();
      spark = new api.SparkRenderer({renderer: this.renderer, enableLod: false, maxPagedSplats: maximumSplats});
      root.add(spark, mesh);
      this.spark = spark; this.mesh = mesh;
      this.count = bytes.byteLength / 32;
      this.decodeMs = performance.now() - start;
      this.status = 'visible';
    } catch {
      mesh?.dispose(); spark?.dispose();
      if (!controller.signal.aborted) this.status = 'unavailable';
    }
  }
  public release() {
    this.controller?.abort();
    this.controller = undefined;
    this.mesh?.removeFromParent(); this.mesh?.dispose(); this.mesh = undefined;
    this.spark?.removeFromParent(); this.spark?.dispose(); this.spark = undefined;
    this.status = 'off'; this.count = 0; this.decodeMs = 0;
  }
}
