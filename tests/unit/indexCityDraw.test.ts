import { expect, it } from 'vitest';
import { indexCityDraw } from '../../src/world/indexCityDraw';
import type { PackedGeometry } from '../../src/world/packedGeometry';

it('retains the exact triangle stream, including attribute seams and signed zero', () => {
  const positions: number[] = [], uvs: number[] = [];
  for (let repeat = 0; repeat < 8; repeat++) {
    positions.push(0,0,0, 1,0,0, 1,1,0, 1,1,0, 0,1,0, -0,0,0);
    uvs.push(0,0, 1,0, 1,1, 0.99999994,1, 0,1, 0,0);
  }
  const packet: PackedGeometry = { sphere: [0,0,0,2], attributes: [
    { name: 'position', itemSize: 3, normalized: false, array: new Float32Array(positions) },
    { name: 'uv', itemSize: 2, normalized: false, array: new Float32Array(uvs) },
  ] };
  const indexed = indexCityDraw(packet);
  expect(indexed.index).toBeInstanceOf(Uint16Array);
  expect(indexed.attributes[0].array.length).toBe(6 * 3);
  expect(indexed.sphere).toEqual(packet.sphere);
  expect(packet.index).toBeUndefined();
  for (const [i, { array, itemSize }] of indexed.attributes.entries()) {
    const sourceBits = new Uint32Array(packet.attributes[i].array.buffer as ArrayBuffer);
    const compactBits = new Uint32Array(array.buffer as ArrayBuffer);
    const restored = Array.from(indexed.index!).flatMap(id =>
      Array.from(compactBits.subarray(id * itemSize, (id + 1) * itemSize)));
    expect(restored).toEqual(Array.from(sourceBits));
  }
  expect(indexCityDraw(indexed)).toBe(indexed);
});
