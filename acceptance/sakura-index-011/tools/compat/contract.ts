import { MeshBVH } from 'three-mesh-bvh';
import { Vector3 } from 'three';
import { CityWorkerSource, InlineChunkSource } from './world/chunkSource';
import { WorldStreamer } from './world/worldStreamer';
import { collisionBvhOptions } from './world/chunkedWorldAdapter';
import { worldSettingsFromSearch, buildWorldShareUrl } from './world/worldConfig';
import { journeyWorld } from './world/journeyWorlds';
import { scoreContextFor, bestStorageKey, loadBest, submitBest } from './game/storage';
import { exportPilot, importPilot } from './game/pilotSave';
import { JourneyMemory, JOURNEY_KEY } from './ai/journeyMemory';

function check(ok, message) { if (!ok) throw Error(message); }
function wait(ms) { return new Promise(resolve => setTimeout(resolve,ms)); }
async function hash(bytes) {
  if(typeof bytes==='string') bytes=new TextEncoder().encode(bytes);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
}
const jsonHash = value => hash(JSON.stringify(value));

async function expand(attribute,index) {
  const words=new Uint32Array(attribute.array.buffer,attribute.array.byteOffset,attribute.array.length);
  if(!index) return hash(words);
  const n=attribute.itemSize, out=new Uint32Array(index.length*n);
  for(let i=0;i<index.length;i++) for(let k=0;k<n;k++) out[i*n+k]=words[index[i]*n+k];
  return hash(out);
}
async function packetIdentity(chunk) {
  const geom=chunk.collisionGeometry;
  const raw=await hash(geom.attributes.position.array);
  const tree=chunk.collisionTree??new MeshBVH(geom,collisionBvhOptions);
  const serial=MeshBVH.serialize(tree,{cloneBuffers:false});
  const roots=await Promise.all(serial.roots.map(root=>hash(root)));
  const collision={raw,roots,index:await hash(serial.index),probes:[]};
  for (const xyz of [[0,0,0],[23,109,77],[217,26,145],[90,385,88]]) {
    const hit=tree.closestPointToPoint(new Vector3(...xyz));
    check(hit && Number.isFinite(hit.distance),'Missing BVH hit');
    collision.probes.push([hit.faceIndex,hit.distance,hit.point.toArray()]);
  }
  const meshes=[];
  const indexed=[];
  for(const mesh of chunk.group.children.filter(o=>o.name.startsWith('chunk:') && o.isMesh)) {
    const g=mesh.geometry,idx=g.index?.array;
    if(idx) indexed.push([mesh.name,idx.constructor.name,idx.byteLength]);
    const attributes=await Promise.all(Object.entries(g.attributes).map(async ([name,a])=>
      [name,a.itemSize,a.normalized,await expand(a,idx)]));
    g.computeBoundingBox();
    meshes.push({name:mesh.name,attributes,sphere:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius],
      box:[g.boundingBox.min.toArray(),g.boundingBox.max.toArray()],transparent:mesh.material.transparent,
      depthWrite:mesh.material.depthWrite,side:mesh.material.side,order:mesh.renderOrder,cast:mesh.castShadow,receive:mesh.receiveShadow});
  }
  check(meshes.length>3,'Empty visual packet');
  const identity={key:chunk.key,origin:chunk.origin,fingerprint:chunk.fingerprint,stats:chunk.stats,
    bounds:[chunk.bounds.min.toArray(),chunk.bounds.max.toArray()],collision,orderedMeshes:await jsonHash(meshes)};
  chunk.group.traverse(o=>o.geometry?.dispose());geom.dispose();
  return {identity,indexed};
}
function instrumented(settings) {
  const worker=new Worker(new URL('./observeWorker.ts',import.meta.url),{type:'module'});
  const queue=[],waiting=[];
  worker.onmessage=e=>waiting.length?waiting.shift()(e.data):queue.push(e.data);
  const next=()=>queue.length?Promise.resolve(queue.shift()):new Promise(resolve=>waiting.push(resolve));
  return {worker,next,async init(){check(await next()==='observer-installed','Worker boot');worker.postMessage(settings);check(await next()==='ready','Worker init');}};
}
async function saveWorld(settings, original, ordinal) {
  const context=scoreContextFor(settings);
  const free=scoreContextFor(settings,{mode:'free',graceSeconds:5,shield:true,assisted:false});
  const world=new WorldStreamer(settings,{source:new InlineChunkSource(settings)});
  const fingerprint=world.getFingerprint();world.dispose();
  const historical={realm:'city',seed:settings.seed,fingerprint};
  // A new browser origin is used per build. This storage is only the hosted fixture's.
  localStorage.clear();
  const memory=new JourneyMemory(()=>localStorage,()=>1700000000000);
  if(original){
    importPilot(localStorage,original.pilot);
    localStorage.setItem(JOURNEY_KEY,original.journal);
  }else{
    check(submitBest(123.25+ordinal,context).isNewBest,'Create score');
    await memory.configure({enabled:true});
    check(await memory.remember(historical,'visit','visit',0),'Create historical visit');
  }
  const pilot=exportPilot(localStorage),journal=localStorage.getItem(JOURNEY_KEY);
  const visit=memory.snapshot().entries[0]?.world;
  check(JSON.stringify(visit)===JSON.stringify(historical),'Historical world mismatch');
  check(loadBest(context)===123.25+ordinal,'Restored best mismatch');
  check(submitBest(999,free).best===0,'Free flight score behavior');
  return {pilot,journal,pilotSha256:await hash(pilot),journalSha256:await hash(journal),
    fingerprint,scoreKey:bestStorageKey(context),freeScoreKey:bestStorageKey(free),
    share:buildWorldShareUrl('https://example.invalid/',settings),visit};
}
window.runContracts=async originals=>{
  const results=[];
  for(const [ordinal,[index,mode]] of [[0,'stable'],[1,'stable'],[2,'stable'],[0,'ephemeral']].entries()){
    const settings=journeyWorld(worldSettingsFromSearch('?seed=334458&preset=city&world='+mode+'&gen=4'),index);
    const save=await saveWorld(settings,originals?.[ordinal]?.save,ordinal);
    const raw=instrumented(settings);
    const healthy=new CityWorkerSource(settings);
    const inline=new InlineChunkSource(settings);
    const originalWorker=window.Worker;
    let unavailable;
    try{
      window.Worker=class {constructor(){throw Error('Hosted unavailable Worker fixture');}};
      unavailable=new CityWorkerSource(settings);
    }finally{window.Worker=originalWorker;}
    const first={chunkX:0,chunkZ:0,revision:0};
    // Before yielding to the first worker message, this must take the shipped startup fallback.
    const prePromise=healthy.generate(first);
    let pre;
    try{
      const startup=await prePromise;
      check(!startup.collisionTree && startup.workerBuildMs===undefined,'Startup fallback did not execute');
      pre=await packetIdentity(startup);
      await raw.init();
      const deadline=performance.now()+12000;
      while(!healthy.workerReady && performance.now()<deadline)await wait(10);
      check(healthy.workerReady,'Actual production source worker never became ready');
      const cases=[];
      for(const [x,z,r] of [[0,0,0],[2,-1,0],[-1,2,1]]){
        const req={chunkX:x,chunkZ:z,revision:r};
        raw.worker.postMessage(req);
        const result=await raw.next(),receipt=(await raw.next()).transferReport;
        check(result.packet?.key && receipt?.key===result.packet.key,'Worker packet mismatch');
        check(receipt.expected===receipt.listed && receipt.listedEveryBuffer && receipt.nonempty &&
          receipt.detached===receipt.expected,'Transfer list or detachment mismatch');
        check(receipt.bvhRoots>0 && receipt.bvhIndexBytes>0,'Missing transferred collision BVH');
        const generated=await healthy.generate(req);
        check(generated.collisionTree && Number.isFinite(generated.workerBuildMs),'Healthy source fell back unexpectedly');
        const worker=await packetIdentity(generated);
        const disabled=await unavailable.generate(req),explicit=await inline.generate(req);
        check(!disabled.collisionTree&&!explicit.collisionTree,'Fallback did not generate inline');
        for(const [label,alternative] of [['unavailable',await packetIdentity(disabled)],['inline',await packetIdentity(explicit)],
          ...(!x&&!z&&!r?[['startup',pre]]:[])]){
          check(JSON.stringify(worker)===JSON.stringify(alternative),'Packet/BVH disagreement in '+label+' '+receipt.key);
        }
        check(worker.indexed.length===receipt.renderIndices,'Missing assembled draw indices');
        check(worker.indexed.reduce((n,p)=>n+p[2],0)===receipt.renderIndexBytes,'Assembled index byte mismatch');
        const transported={roots:await Promise.all(result.collisionTree.roots.map(hash)),index:await hash(result.collisionTree.index),
          raw:await hash(result.packet.collision.attributes.find(a=>a.name==='position').array)};
        const c=worker.identity.collision;
        check(JSON.stringify(transported.roots)===JSON.stringify(c.roots)&&transported.index===c.index&&transported.raw===c.raw,'Transported BVH mismatch');
        cases.push({request:req,identity:worker.identity,indexed:worker.indexed,transfer:receipt,
          sourceChecks:(!x&&!z&&!r)?['worker','unavailable','inline','startup']:['worker','unavailable','inline']});
      }
      results.push({world:{index,mode,seed:settings.seed},save,cases});
    }finally{healthy.dispose();inline.dispose();unavailable.dispose();raw.worker.terminate();}
  }
  return results;
};
