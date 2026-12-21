import type { BufferGeometry } from 'three';
import { MeshBVH, type SerializedBVH } from 'three-mesh-bvh';
import { collisionBvhOptions } from './chunkedWorldAdapter';

/** A stream tile has one non-indexed triangle soup. The worker may reorder
 * triangles for the BVH, but cannot drop, duplicate or move any of them. */
export function restoreStreamTree(data: SerializedBVH, geometry: BufferGeometry): MeshBVH {
  const { index, roots } = data;
  const position = geometry.getAttribute('position');
  if (!('version' in data) || data.version !== 1 || data.indirectBuffer || roots.length !== 1 ||
      !(roots[0] instanceof ArrayBuffer) || !(index instanceof Uint16Array || index instanceof Uint32Array) ||
      index.length !== position.count || geometry.index) throw Error('Invalid stream BVH format');

  const seen = new Uint8Array(index.length / 3);
  for (let i = 0; i < index.length; i += 3) {
    const first = index[i];
    if (first % 3 || first >= index.length || seen[first / 3] ||
        index[i + 1] !== first + 1 || index[i + 2] !== first + 2)
      throw Error('Invalid stream BVH triangle');
    seen[first / 3] = 1;
  }

  const tree = MeshBVH.deserialize(data, geometry);
  const parents: Float32Array[] = [];
  let nextFace = 0;
  tree.traverse((depth, leaf, box, offset, count) => {
    if (depth > collisionBvhOptions.maxDepth || (!leaf && offset > 2)) throw Error('Invalid stream BVH node');
    const parent = parents[depth - 1];
    for (let axis = 0; axis < 3; axis++) {
      const low = box[axis], high = box[axis + 3];
      if (!Number.isFinite(low) || !Number.isFinite(high) || low > high ||
          (parent && (low < parent[axis] || high > parent[axis + 3]))) throw Error('Invalid stream BVH bounds');
    }
    parents[depth] = box;
    if (!leaf) return;
    if (!count || offset !== nextFace || offset + count > seen.length) throw Error('Invalid stream BVH range');
    nextFace += count;
    for (let i = 3 * offset; i < 3 * nextFace; i++) {
      for (let axis = 0; axis < 3; axis++) {
        const value = position.array[3 * index[i] + axis];
        if (!(value >= box[axis] && value <= box[axis + 3])) throw Error('Mismatched stream BVH');
      }
    }
  });
  if (nextFace !== seen.length) throw Error('Incomplete stream BVH');
  return tree;
}
