import {readFile} from 'node:fs/promises';
import {expect, it, vi} from 'vitest';
import {importDistrict} from '../../src/world/hybrid/importDistrict';
import pin from '../../src/world/hybrid/pin.json';
import canyon from '../../src/world/hybrid/verdant-pin.json';

it.each([
  ['metropolis', pin.manifestSha256, 'arrival-deck'],
  ['verdant-abyss', canyon.manifestSha256, 'rift-shelf'],
])('pins %s support before acceptance and holds it through retirement until the swept handoff', async (folder, digest, expected) => {
  const url = new URL('https://localhost/worlds/' + folder + '/manifest.json');
  const fetchBlob = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: string | URL) => {
    const resource = new URL(input);
    if (resource.protocol === 'blob:') return fetchBlob(resource);
    if (resource.origin !== url.origin) throw Error('Unexpected external district resource');
    return new Response(await readFile('public' + resource.pathname));
  });
  // Node has Blob URLs but no browser image decoder. Only the texture bitmap is
  // represented by dimensions here; both GLBs and their digests are the shipped data.
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('createImageBitmap', async (blob: Blob) => {
    const bytes = Buffer.from(await blob.arrayBuffer());
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    return {width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), close() {}};
  });
  try {
    const world = await importDistrict(url, digest, 5, new AbortController().signal, () => {}, false);
    const district = world.district!;
    expect(district.motion.engine).toBe('jielliuq/0.6.0-alpha.1');
    const {position} = world.getSpawn();
    const hit = world.queryGlide(position, 30)!;
    const surface = hit.surfaceId;
    expect(surface).toBe(expected);
    expect(hit.contact!.logicalSurfaceId).toBe(surface);
    expect(world.retainMotion({phase:'ATTACHING',time:0,surfaceId:'unknown-surface'})).toBe(false);
    const acquire = vi.spyOn(district.leases, 'acquire');
    expect(world.retainMotion({phase:'ATTACHING',time:0,logicalSurfaceId:surface})).toBe(true);
    expect(acquire.mock.results[0]?.value?.identity.surfaceId).toBe(surface);
    const chunk = district.manifest.chunks[0]!.id;
    const reader = district.leases.acquire(chunk, surface!)!;
    expect(district.leases.retire(chunk, reader.identity.generation)).toBe(true);
    reader.release();
    expect(world.isCollisionCovered(position)).toBe(true);
    expect(world.retainMotion({phase:'GLIDING',time:0.5,logicalSurfaceId:surface})).toBe(true);
    expect(world.retainMotion({phase:'TRANSFER',time:0,logicalSurfaceId:'another-patch'})).toBe(false);
    expect(world.retainMotion({phase:'DETACHING',time:0.1})).toBe(true);
    world.releaseTrajectory();
    expect(world.isCollisionCovered(position)).toBe(false);
    expect(world.getAdapterStats().bvhCount).toBe(0);
    expect(world.retainMotion({phase:'ATTACHING',time:0,logicalSurfaceId:surface})).toBe(false);
    world.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});
