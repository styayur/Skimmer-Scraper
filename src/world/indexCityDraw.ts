import type { PackedGeometry } from './packedGeometry';

/** Reuse exact Float32 attribute tuples in static city draw packets. Keep the original triangle stream order. */
export function indexCityDraw(packet: PackedGeometry): PackedGeometry {
  if (packet.index || !packet.attributes.length) return packet;
  const position = packet.attributes.find(attribute => attribute.name === 'position');
  if (!position || position.itemSize !== 3 || !(position.array instanceof Float32Array)) return packet;
  const count = position.array.length / 3;
  if (count < 12 || packet.attributes.some(attribute =>
    !(attribute.array instanceof Float32Array) || attribute.array.length !== count * attribute.itemSize)) return packet;

  const words = packet.attributes.map(({ array }) => new Uint32Array(array.buffer, array.byteOffset, array.length));
  const xyz = new Uint32Array(position.array.buffer, position.array.byteOffset, position.array.length);
  const originals = new Uint32Array(count);
  const slots = new Uint32Array(2 ** Math.ceil(Math.log2(count * 2)));
  const mask = slots.length - 1;
  const index = count < 65536 ? new Uint16Array(count) : new Uint32Array(count);
  let unique = 0;
  function identical(a: number, b: number): boolean {
    for (let i = 0; i < words.length; i++) {
      const size = packet.attributes[i].itemSize, values = words[i];
      for (let k = 0; k < size; k++) if (values[a * size + k] !== values[b * size + k]) return false;
    }
    return true;
  }
  for (let v = 0; v < count; v++) {
    const pos = v * 3;
    let hash = Math.imul(xyz[pos], 0x85ebca6b) ^ Math.imul(xyz[pos + 1], 0xc2b2ae35) ^ xyz[pos + 2];
    hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
    let slot = (hash ^ (hash >>> 15)) & mask;
    while (slots[slot] && !identical(v, originals[slots[slot] - 1])) slot = (slot + 1) & mask;
    if (!slots[slot]) {
      originals[unique] = v;
      slots[slot] = ++unique;
    }
    index[v] = slots[slot] - 1;
  }

  const stride = packet.attributes.reduce((bytes, attribute) => bytes + attribute.itemSize * 4, 0);
  if (unique * stride + index.byteLength >= count * stride) return packet;
  const attributes = packet.attributes.map((attribute, i) => {
    const size = attribute.itemSize, source = words[i];
    const compact = new Uint32Array(unique * size);
    for (let v = 0; v < unique; v++) {
      const start = originals[v] * size;
      for (let k = 0; k < size; k++) compact[v * size + k] = source[start + k];
    }
    return { ...attribute, array: new Float32Array(compact.buffer) };
  });
  return { ...packet, attributes, index };
}
