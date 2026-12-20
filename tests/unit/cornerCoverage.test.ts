import { expect, it } from 'vitest';
import { chunkKey } from '../../src/world/chunkSource';
import { resolveWorldSettings } from '../../src/world/worldConfig';
import { WorldStreamer } from '../../src/world/worldStreamer';

it('keeps both crossing orders ahead of scenery when forecasts skip a corner', () => {
  for (const radius of [2,1]) {
    const world = new WorldStreamer(resolveWorldSettings({ seed: 'corners', preset: 'sakura' }),
      { source: { generate: async () => { throw Error('Unexpected job'); }, dispose() {} }, collisionRadius: radius, maxLoadedChunks: 41 });
    try {
      for (const speed of [34,66,102]) for (const x of [-1,0,5]) for (const z of [-6,-1,0])
        for (const dx of [-1,0,1]) for (const dz of [-1,0,1]) {
          const p = { x: (x + .5) * 220 + dx * 104, z: (z + .5) * 220 + dz * 105, y: z * 50 };
          const plan = world['buildDesiredChunks'](p, { x: dx * speed, z: dz * speed, y: 0 },
            undefined, 0, x, z, true);
          expect(plan.size).toBeLessThanOrEqual(41);
          for (const cx of [x,x+dx]) for (const cz of [z,z+dz])
            for (let i=-radius;i<=radius;i++) for (let j=-radius;j<=radius;j++)
              expect(plan.get(chunkKey(cx+i,cz+j)) ?? Infinity).toBeLessThan(10);
        }
    } finally { world.dispose(); }
  }
});
