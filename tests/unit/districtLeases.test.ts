import {readFile} from 'node:fs/promises';
import {expect, it, vi} from 'vitest';
import {importDistrict} from '../../src/world/hybrid/importDistrict';
import pin from '../../src/world/hybrid/pin.json';

it('pins actual district support before acceptance and holds it through retirement until the swept handoff', async () => {
  const url = new URL('https://localhost/worlds/metropolis/manifest.json');
  vi.stubGlobal('fetch', async (resource: URL) => new Response(await readFile('public' + resource.pathname)));
  try {
    const world = await importDistrict(url, pin.manifestSha256, 5, new AbortController().signal, () => {}, false);
    const district = world.district!;
    const {position} = world.getSpawn();
    const hit = world.queryGlide(position, 30)!;
    const surface = hit.surfaceId;
    expect(surface).toBe('arrival-deck');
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
