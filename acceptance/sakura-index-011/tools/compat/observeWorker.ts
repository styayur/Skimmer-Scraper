// Installed after importing the production handler and before its first request.
import './world/cityChunk.worker';
const send = self.postMessage.bind(self);
self.postMessage = (message, options) => {
  if (!message?.packet) return send(message, options);
  const {packet, collisionTree} = message;
  const meshes = [packet.collision, packet.shadow, ...packet.surfaces.map(([, p]) => p)].filter(Boolean);
  const indices = meshes.flatMap(p => p.index ? [p.index.buffer] : []);
  const buffers = new Set([...collisionTree.roots, ...(collisionTree.index ? [collisionTree.index.buffer] : []),
    ...indices, ...meshes.flatMap(p => p.attributes.map(a => a.array.buffer))]);
  const transfer = new Set(options.transfer);
  const before = [...buffers].map(b => b.byteLength);
  const report = {key:packet.key, expected:buffers.size, listed:transfer.size,
    renderIndices:indices.length, renderIndexBytes:indices.reduce((n,b) => n+b.byteLength,0),
    bvhRoots:collisionTree.roots.length, bvhIndexBytes:collisionTree.index?.byteLength??0,
    listedEveryBuffer:[...buffers].every(b => transfer.has(b)), nonempty:before.every(n=>n>0)};
  send(message, options);
  send({transferReport:{...report, detached:[...buffers].filter(b=>b.byteLength===0).length}});
};
self.postMessage('observer-installed');
