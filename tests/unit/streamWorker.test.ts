import { afterEach, expect, it, vi } from 'vitest';
import { MeshBVH } from 'three-mesh-bvh';
import type { CityWorkerResult } from '../../src/world/cityChunk.worker';
import { CityWorkerSource } from '../../src/world/chunkSource';
import { collisionBvhOptions } from '../../src/world/chunkedWorldAdapter';
import { MorphChunkGenerator } from '../../src/world/morphChunk';
import { unpackGeometry } from '../../src/world/packedGeometry';
import { worldSettingsFromSearch } from '../../src/world/worldConfig';

const request = { chunkX: 0, chunkZ: -1, revision: 4 };
const start = (theme = 'estuary') => {
  const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: (_: { data: 'ready' | CityWorkerResult }) => {} };
  vi.stubGlobal('Worker', class { constructor() { return worker; } });
  const settings = worldSettingsFromSearch('?theme=v2w091-' + theme + '&seed=8131');
  const source = new CityWorkerSource(settings);
  worker.onmessage({ data: 'ready' });
  const generator = new MorphChunkGenerator(settings);
  const result = (r = request) => {
    const packet = generator.prepare(r.chunkX, r.chunkZ, r.revision);
    const tree = new MeshBVH(unpackGeometry(packet.collision), collisionBvhOptions);
    return { packet, collisionTree: MeshBVH.serialize(tree), workerBuildMs: 8 };
  };
  return { source, worker, result, dispose() { source.dispose(); generator.dispose(); } };
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each(['estuary', 'snowmelt', 'luminous-subterra', 'celestial-archipelago', 'silk-expanse'])(
  'keeps the worker acceleration structure for an intact %s tile', async theme => {
    const { source, worker, result, dispose } = start(theme);
    try {
      const pending = source.generate(request);
      worker.onmessage({ data: result() });
      const chunk = await pending;
      expect(chunk.collisionTree?.geometry).toBe(chunk.collisionGeometry);
      expect(chunk.collisionGeometry.index?.count).toBe(3 * chunk.stats.collisionTriangles);
      expect(worker.terminate).not.toHaveBeenCalled();
    } finally { dispose(); }
  });

it.each(['coordinates', 'revision', 'origin', 'key', 'layout', 'counts', 'index', 'duplicate', 'root', 'bounds', 'wrong tree'])(
  'regenerates the requested tile on invalid worker %s', async fault => {
    const { source, worker, result, dispose } = start();
    try {
      const pending = source.generate(request);
      const data = result({ ...request, ...(fault === 'coordinates' && { chunkX: 1 }),
        ...(fault === 'revision' && { revision: 3 }) });
      const { packet, collisionTree: tree } = data;
      if (fault === 'origin') packet.origin.z += 220;
      if (fault === 'key') packet.key = 'chunk:3:4:r1';
      if (fault === 'layout') packet.collision.attributes[0].itemSize = 2;
      if (fault === 'counts') packet.stats.collisionTriangles -= 1;
      if (fault === 'index') tree.index![0] += 1;
      if (fault === 'duplicate') tree.index!.copyWithin(0, 3, 6);
      if (fault === 'root') tree.roots = [];
      if (fault === 'bounds') new Float32Array(tree.roots[0])[0] = Infinity;
      if (fault === 'wrong tree') data.collisionTree = result({ ...request, chunkZ: 3 }).collisionTree;
      worker.onmessage({ data });
      const chunk = await pending;
      expect(chunk).toMatchObject({ ...request, key: 'chunk:0:-1:r4', origin: { x: 0, y: 0, z: -220 } });
      expect(worker.terminate).toHaveBeenCalledOnce();
      expect(chunk.collisionTree).toBeUndefined();
      expect(chunk.fingerprint).toEqual(result().packet.fingerprint);
    } finally { dispose(); }
  });

it('rejects a cancelled request even if a delayed result arrives', async () => {
  const { source, worker, result, dispose } = start();
  const pending = source.generate(request);
  const data = result();
  dispose();
  worker.onmessage({ data });
  await expect(pending).rejects.toThrow(/disposed/);
  expect(worker.terminate).toHaveBeenCalledOnce();
});

it('recovers from a silent worker and ignores the late reply', async () => {
  vi.useFakeTimers();
  const { source, worker, result, dispose } = start();
  try {
    const pending = source.generate(request);
    await vi.advanceTimersByTimeAsync(10_000);
    worker.onmessage({ data: result({ ...request, revision: 1 }) });
    const chunk = await pending;
    expect(worker.terminate).toHaveBeenCalledOnce();
    expect(chunk).toMatchObject(request);
    expect(chunk.collisionTree).toBeUndefined();
  } finally { dispose(); }
});
