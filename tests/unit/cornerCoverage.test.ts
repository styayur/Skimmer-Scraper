import { expect, it } from 'vitest';
import { chunkKey } from '../../src/world/chunkSource';
import { CHUNK_SIZE, resolveWorldSettings } from '../../src/world/worldConfig';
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

it('reserves imminent seam crossings during sharp turns even when the sampled path reverses', () => {
  const world = new WorldStreamer(resolveWorldSettings({ seed: 'reversal' }),
    { source: { generate: async () => { throw Error('Unexpected job'); }, dispose() {} },
      collisionRadius: 2, maxLoadedChunks: 41 });
  try {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]) {
      const half = CHUNK_SIZE / 2;
      const p = { x: half + dx * (half - 1), y: 50, z: half + dz * (half - 1) };
      const v = { x: dx * 80, y: 0, z: dz * 80 };
      const forecast = { heading: { x: -dx, y: 0, z: -dz }, samples: [0.5, 1, 1.5, 2, 3, 4.5].map(seconds =>
        ({ seconds, position: { x: p.x - v.x * seconds, y: 50, z: p.z - v.z * seconds } })) };
      const plan = world['buildDesiredChunks'](p, v, forecast, 0, 0, 0, true);
      expect(plan.size).toBeLessThanOrEqual(41);
      for (let x = dx - 2; x <= dx + 2; ++x) for (let z = dz - 2; z <= dz + 2; ++z)
        expect(plan.get(chunkKey(x, z)) ?? Infinity).toBeLessThan(10);
    }
  } finally { world.dispose(); }
});

it('covers sequential high-speed crossings in all quadrants under the 41-slot limit', () => {
  const world = new WorldStreamer(resolveWorldSettings({ seed: 'diagonals' }),
    { source: { generate: async () => { throw Error('Unexpected job'); }, dispose() {} },
      collisionRadius: 2, maxLoadedChunks: 41 });
  try {
    world.setCompanionPositions([1, 2, 3].map(i => ({ x: 11 * i * CHUNK_SIZE, y: 55, z: -8 * CHUNK_SIZE })));
    let cx = -4, cz = 1;
    for (const [dx, dz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) for (let step = 0; step < 9; ++step) {
      const p = { x: (cx + .5) * CHUNK_SIZE + dx * 106, y: 55, z: (cz + .5) * CHUNK_SIZE + dz * 108 };
      const v = { x: dx * 82, y: 0, z: dz * 82 };
      const plan = world['buildDesiredChunks'](p, v, undefined, 0, cx, cz, true);
      expect(plan.size).toBeLessThanOrEqual(41);
      for (const x of [cx, cx + dx]) for (const z of [cz, cz + dz])
        for (let i = -2; i <= 2; ++i) for (let j = -2; j <= 2; ++j)
          expect(plan.get(chunkKey(x + i, z + j)) ?? Infinity).toBeLessThan(5);
      cx += dx;
      cz += dz;
    }
  } finally { world.dispose(); }
});
