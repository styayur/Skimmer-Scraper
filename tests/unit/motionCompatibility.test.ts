import { describe, expect, it } from 'vitest';
import { motionCompatibility } from '../../src/world/imports/motionCompatibility';
import { defaultWorldImportOptions, type WorldManifest } from '../../src/world/imports/worldManifest';

const manifest: WorldManifest = {
  id: 'fae558777456ce914e1fb0a74cec3eb2f7cc7aa26b5ef3a2b19784ddf7a7e445',
  name: 'gallery', bytes: 100, nodes: 1, triangles: 12, materials: 1, textures: 0,
  texturePixels: 0, bounds: { x: 100, y: 30, z: 300 }, animations: [],
  meshRoles: [{ id: 'wall', name: 'wall', role: 'SURFACE', inferred: 'SURFACE' }],
  collisionTriangles: 12, options: { ...defaultWorldImportOptions },
};

describe('finite motion compatibility', () => {
  it('selects the verified asset and provides an explicit legacy comparison', () => {
    expect(motionCompatibility(manifest).engine).toBe('jielliuq/0.4.0');
    expect(motionCompatibility(manifest, true)).toEqual({ engine: 'legacy', reason: 'requested' });
  });

  it('does not extend the measured scope through names, transforms, animation or layouts', () => {
    for (const change of [
      { id: 'unverified', name: 'gallery' },
      { id: '74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075' },
      { options: { ...manifest.options, scale: 2 } },
      { options: { ...manifest.options, yaw: 90 } },
      { options: { ...manifest.options, motion: { clip: -1, loop: true } } },
      { animations: [{ name: 'move', seconds: 1 }] },
      { variant: { seed: 1, layout: 'grouped' as const, movedGroups: 1 } },
      { meshRoles: [{ ...manifest.meshRoles[0], role: 'DECORATION' as const }] },
    ]) expect(motionCompatibility({ ...manifest, ...change }).engine).toBe('legacy');
  });
});
