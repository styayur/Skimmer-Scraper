// node scripts/qualification/skyline-materials.mjs --url http://localhost:4173 --output materials.json
// REQUIRE_PLATEAU=false records a diagnostic baseline. REQUIRE_ZERO=true requires
// disposal notifications for every submitted accumulator and zero survivors at each retirement.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {appendFileSync} from 'node:fs';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {observeSplatDraws} from '../desktop-district-check.mjs';

// Installed only by the evidence client. Observe the bundled class at an actual render.
// The lightweight probe restores the method after finding the class. Only the
// dedicated regression also tracks integer IDs of actual submitted/disposed materials.
export function observeRawPrototype(trackDraws = false) {
  const key = Symbol.for('skimmer.qa.rawShaderPrototype');
  const events = globalThis.__THREE_DEVTOOLS__ ??= new EventTarget();
  const history = trackDraws === true ? {drawn:new Set(),disposed:[]} : undefined;
  if (history) globalThis[Symbol.for('skimmer.qa.accumulatorHistory')] = history;
  const disposed = event => history.disposed.push(event.target.id);
  function observe({detail: renderer}) {
    if (!renderer?.isWebGLRenderer || renderer.domElement?.id !== 'game-canvas') return;
    events.removeEventListener('observe', observe);
    const original = renderer.renderBufferDirect;
    renderer.renderBufferDirect = function (...args) {
      const material = args[3];
      if (!material?.isRawShaderMaterial || material.type !== 'RawShaderMaterial' || material.glslVersion !== '300 es' ||
          !material.fragmentShader?.includes('void produceSplat(int _index)') || !material.fragmentShader.includes('out vec4 target3;') ||
          !['targetLayer','targetBase','targetCount'].every(k => Object.hasOwn(material.uniforms,k))) return original.apply(this,args);
      globalThis[key] ??= Object.getPrototypeOf(material);
      if (!history) this.renderBufferDirect = original;
      else if (!history.drawn.has(material.id)) material.addEventListener('dispose',disposed);
      const value = original.apply(this,args);
      history?.drawn.add(material.id);
      return value;
    };
  }
  events.addEventListener('observe', observe);
}

// Executed by CDP on a transient array. Return only primitive identities and counts.
function listMaterials() {
  const raw = this.filter(material => material.isRawShaderMaterial === true && material.type === 'RawShaderMaterial');
  const accumulator = raw.filter(material => {
    const shader = material.fragmentShader;
    return material.glslVersion === '300 es' &&
      shader.includes('void produceSplat(int _index)') && shader.includes('out vec4 target3;') &&
      ['targetLayer','targetBase','targetCount'].every(key => Object.hasOwn(material.uniforms, key));
  });
  return {rawCount:raw.length, accumulatorCount:accumulator.length,
    accumulatorMaterialIds:accumulator.map(material => material.id).sort((a,b) => a-b)};
}

export async function sampleMaterials(page, {recoverPrototype} = {}) {
  const cdp = await page.context().newCDPSession(page);
  const objectGroup = 'material-sample-' + randomUUID();
  try {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await cdp.send('HeapProfiler.collectGarbage');
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 0)));
    await cdp.send('HeapProfiler.collectGarbage');
    let {result:proto} = await cdp.send('Runtime.evaluate', {
      expression:"globalThis[Symbol.for('skimmer.qa.rawShaderPrototype')]", objectGroup,
    });
    let source = 'observed-bundled-prototype';
    if (!proto.objectId && recoverPrototype) {
      proto = await recoverPrototype(cdp, objectGroup);
      source = 'heap-snapshot-bundled-prototype';
    }
    assert(proto?.objectId, 'No actual bundled RawShaderMaterial prototype observed');
    const {objects} = await cdp.send('Runtime.queryObjects',{prototypeObjectId:proto.objectId, objectGroup});
    const counted = await cdp.send('Runtime.callFunctionOn', {
      objectId:objects.objectId, functionDeclaration:listMaterials.toString(), returnByValue:true, objectGroup,
    });
    assert(!counted.exceptionDetails, counted.exceptionDetails?.exception?.description ?? 'material classification failed');
    return {sampledUtc:new Date().toISOString(), source, ...counted.result.value};
  } finally {
    try { await cdp.send('Runtime.releaseObjectGroup',{objectGroup}); }
    finally { await cdp.detach(); }
  }
}

// Index the captured graph from the real root (node 0). A WeakMap's synthetic
// key/value ephemeron cannot establish reachability on its own. Do not use its
// explanatory edge, or a weak edge, as a strong owning path.
function retentionGraph({snapshot:{meta},nodes,edges,strings}) {
  const nf = Object.fromEntries(meta.node_fields.map((k,i) => [k,i]));
  const ef = Object.fromEntries(meta.edge_fields.map((k,i) => [k,i]));
  const nodeTypes = meta.node_types[nf.type], edgeTypes = meta.edge_types[ef.type];
  const ns = meta.node_fields.length, es = meta.edge_fields.length, count = nodes.length / ns;
  const start = new Uint32Array(count + 1);
  const witnesses = [];
  const kind = n => nodeTypes[nodes[n*ns + nf.type]];
  const name = n => strings[nodes[n*ns + nf.name]];
  const edgeType = e => edgeTypes[edges[e + ef.type]];
  const edgeName = e => ['element','hidden'].includes(edgeType(e)) ? String(edges[e + ef.name_or_index]) : strings[edges[e + ef.name_or_index]];
  const target = e => edges[e + ef.to_node] / ns;
  const strong = e => edgeType(e) !== 'weak' &&
    !(edgeType(e) === 'internal' && edgeName(e).includes('pair in WeakMap (table @'));
  const heapOffsets = new Map(), weakEntries = new Map();
  for (const label of strings) {
    if (!label.includes('pair in WeakMap (table @')) continue;
    const m = label.match(/part of key \(.*? @(\d+)\) -> value \(.*? @(\d+)\) pair in WeakMap \(table @(\d+)\)$/);
    if (!m) continue;
    const [key,value,table] = m.slice(1).map(Number);
    weakEntries.set(key+'/'+value+'/'+table,{key,value,table});
    for (const heapId of [key,value,table]) heapOffsets.set(heapId,-1);
  }
  for (let n=0; n<count; n++) {
    const heapId = nodes[n*ns + nf.id];
    if (heapOffsets.has(heapId)) heapOffsets.set(heapId,n);
    start[n+1] = start[n] + es*nodes[n*ns + nf.edge_count];
    if (kind(n) !== 'object') continue;
    let rawFlag=false, rawType=false, shader=false;
    for (let e=start[n]; e<start[n+1]; e+=es) {
      if (edgeType(e) !== 'property') continue;
      const p = edgeName(e);
      if (p === 'isRawShaderMaterial') rawFlag=true;
      if (p === 'type' && name(target(e)) === 'RawShaderMaterial') rawType=true;
      if (p === 'fragmentShader') shader=true;
    }
    if (rawFlag && rawType && shader) witnesses.push({node:n,id:String(nodes[n*ns+nf.id])});
  }
  const parents = new Int32Array(count).fill(-1), via = new Uint32Array(count), queue = new Uint32Array(count);
  parents[0] = 0;
  let read=0, write=1;
  function walkStrong() { while (read < write) {
    const n = queue[read++];
    for (let e=start[n]; e<start[n+1]; e+=es) {
      const next = target(e);
      if (parents[next] >= 0 || !strong(e)) continue;
      parents[next] = n;
      via[next] = e;
      queue[write++] = next;
    }
  } }
  walkStrong();
  const unconditionalEnd = write;
  const conditionallyReached = new Map();
  // V8 supplies both table and key for a live ephemeron. Only admit the value
  // after both predecessors already have a path from roots; iterate to convergence.
  do {
    for (const {key,value,table} of weakEntries.values()) {
      const k=heapOffsets.get(key), v=heapOffsets.get(value), t=heapOffsets.get(table);
      if (Math.min(k,v,t)<0 || parents[v]>=0 || parents[k]<0 || parents[t]<0) continue;
      parents[v]=t;
      conditionallyReached.set(v,k);
      queue[write++]=v;
    }
    if (read === write) break;
    walkStrong();
  } while (true);
  function describe(n) {
    const properties = [];
    let threeType;
    for (let e=start[n]; e<start[n+1]; e+=es) {
      if (edgeType(e) !== 'property') continue;
      const p = edgeName(e);
      if (p === 'type' && kind(target(e)) === 'string') threeType = name(target(e));
      if (properties.length < 14) properties.push(p);
    }
    return {kind:kind(n),name:name(n).slice(0,100),heapId:nodes[n*ns+nf.id],threeType,properties};
  }
  function retainers(chosen) {
    const owners = new Map(chosen.map(w => [w.node,[]]));
    function pathFromRoot(end, forbidden, proofs) {
      let current=end;
      const route=[];
      while (current>0 && current!==forbidden && parents[current]>=0) {
        route.push(current);
        current=parents[current];
      }
      if (current!==0) return null;
      const hops=[];
      for (const n of route.reverse()) {
        if (!conditionallyReached.has(n)) {
          hops.push({edge:edgeName(via[n]),edgeType:edgeType(via[n]),...describe(n)});
          continue;
        }
        const key=conditionallyReached.get(n), keyId=nodes[key*ns+nf.id];
        if (!proofs.has(keyId)) {
          const keyPath=pathFromRoot(key,forbidden,proofs);
          if (!keyPath) return null;
          proofs.set(keyId,keyPath);
        }
        hops.push({edge:'WeakMap value',edgeType:'ephemeron',requiredLiveKey:keyId,...describe(n)});
      }
      return hops;
    }
    for (let n=0; n<count; n++) {
      for (let e=start[n]; e<start[n+1]; e+=es) {
        const id = target(e);
        if (!owners.has(id) || !strong(e)) continue;
        const supportingKeys = new Map();
        const hops = pathFromRoot(n,id,supportingKeys);
        owners.get(id).push({materialEdge:edgeName(e),materialEdgeType:edgeType(e),owner:describe(n),
          rootPath:hops,supportingKeyPaths:Object.fromEntries(supportingKeys)});
      }
    }
    for (const {key,value,table} of weakEntries.values()) {
      const v=heapOffsets.get(value);
      if (!owners.has(v)) continue;
      const t=heapOffsets.get(table), k=heapOffsets.get(key);
      if (Math.min(t,k)<0) continue;
      const supportingKeys=new Map();
      const tablePath=pathFromRoot(t,v,supportingKeys), keyPath=pathFromRoot(k,v,supportingKeys);
      if (!tablePath || !keyPath) continue;
      supportingKeys.set(key,keyPath);
      owners.get(v).push({materialEdge:'WeakMap value',materialEdgeType:'ephemeron',owner:describe(t),
        rootPath:tablePath,requiredLiveKey:key,supportingKeyPaths:Object.fromEntries(supportingKeys)});
    }
    return chosen.map(w => ({materialId:w.materialId,heapId:w.id,paths:owners.get(w.node)}));
  }
  return {witnesses,retainers,unconditionallyReachableNodes:unconditionalEnd,reachableNodes:write};
}

// Resolve material IDs after the snapshot. No CDP handle to an instance or array
// exists during collection or graph capture; resolving IDs cannot create graph edges retroactively.
export async function traceRetainers(page, ids) {
  const temp = await mkdtemp(path.join(os.tmpdir(),'district-retainers-'));
  const file = path.join(temp,'snapshot.json');
  const cdp = await page.context().newCDPSession(page);
  const writeChunk = ({chunk}) => appendFileSync(file,chunk);
  const group = 'retainers-' + randomUUID();
  try {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.collectGarbage');
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve,0)));
    await cdp.send('HeapProfiler.collectGarbage');
    cdp.on('HeapProfiler.addHeapSnapshotChunk',writeChunk);
    try { await cdp.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false}); }
    finally { cdp.off('HeapProfiler.addHeapSnapshotChunk',writeChunk); }
    const graph = retentionGraph(JSON.parse(await readFile(file,'utf8')));
    const selected = [];
    for (const candidate of graph.witnesses) {
      let handle;
      try {
        const {result} = await cdp.send('HeapProfiler.getObjectByHeapObjectId',{objectId:candidate.id,objectGroup:group});
        handle = result.objectId;
        const reply = await cdp.send('Runtime.callFunctionOn',{objectId:handle,returnByValue:true,
          functionDeclaration:'function(){return this.isRawShaderMaterial && this.id;}'});
        if (ids.includes(reply.result.value)) selected.push({...candidate,materialId:reply.result.value});
      } finally { if (handle) await cdp.send('Runtime.releaseObject',{objectId:handle}); }
    }
    const found = graph.retainers(selected);
    return {scope:'One rooted route per direct strong owner without passing through the material. WeakMap values require separate rooted paths to the key and backing table. A null rootPath is inconclusive.',
      unconditionalNodes:graph.unconditionallyReachableNodes, reachableIncludingGuardedWeakMaps:graph.reachableNodes,
      expiredBeforeSnapshot:ids.filter(id => !selected.some(w => w.materialId === id)),materials:found};
  } finally {
    try { await cdp.send('Runtime.releaseObjectGroup',{objectGroup:group}); }
    finally { try { await cdp.detach(); } finally { await rm(temp,{recursive:true,force:true}); } }
  }
}

async function exercise(page, options, report) {
  await page.addInitScript(observeRawPrototype,true);
  await page.addInitScript(observeSplatDraws);
  const url = new URL(options.url);
  url.searchParams.set('district','vertical-core');
  url.searchParams.set('visual','mesh');
  url.searchParams.set('autostart','1');
  await page.goto(url.href);
  const wait = (fn, arg) => page.waitForFunction(fn,arg,{timeout:90000});
  await wait(() => window.__SKIMMER_SCRAPER__?.snapshot().mode === 'running');
  const documentId = await page.evaluate(() => performance.timeOrigin);
  const manifest = await page.evaluate(() => window.__SKIMMER_SCRAPER__.snapshot().localWorld.manifest.id);
  report.build = await page.evaluate(async () => {
    const r = await fetch('build-info.json');
    return r.ok ? r.json() : null;
  });
  report.manifest = manifest;
  const faceSkyline = () => page.evaluate(async () => {
    const game = window.__SKIMMER_SCRAPER__;
    game.pause();
    await game.setPose({x:220,y:150,z:290},{yaw:.655,pitch:-.097});
  });
  await faceSkyline();
  await page.keyboard.press('g');
  const toggle = page.locator('#metropolis-skyline');
  const waitState = state => wait(s => window.__SKIMMER_SCRAPER__.snapshot().render.skyline?.state === s, state);
  async function setSkyline(enabled) {
    const calls = await page.evaluate(() => window.__districtDraws.calls);
    await toggle.setChecked(enabled);
    await waitState(enabled ? 'visible' : 'off');
    if (enabled) await wait(n => window.__districtDraws.samplesPassed && window.__districtDraws.calls > n, calls);
  }
  async function sample(phase, cycle) {
    const snapshot = await page.evaluate(() => {
      const s = window.__SKIMMER_SCRAPER__.snapshot();
      const history = globalThis[Symbol.for('skimmer.qa.accumulatorHistory')];
      return {documentId:performance.timeOrigin, world:s.localWorld?.manifest.id ?? null,
        drawnAccumulatorIds:[...history.drawn],disposedAccumulatorIds:[...history.disposed],
        skyline:s.render.skyline?.state, draws:{...window.__districtDraws}};
    });
    assert.equal(snapshot.documentId, documentId);
    if (phase !== 'destroyed') assert.equal(snapshot.world, manifest);
    const row = {phase,cycle,...snapshot,...await sampleMaterials(page)};
    report.samples.push(row);
    if (row.skyline === 'visible') assert(row.accumulatorMaterialIds.some(id => row.drawnAccumulatorIds.includes(id)),
      'Rendered skyline lacked a live, submitted accumulator compute material');
    return row;
  }
  for (let cycle=1; cycle<=options.cycles; cycle++) {
    await setSkyline(true);
    await sample('on',cycle);
    await setSkyline(false);
    await sample('off',cycle);
  }
  // Destroy the active skyline as part of a real world swap, in the same JS realm.
  await setSkyline(true);
  await sample('before-destroy',options.cycles + 1);
  await page.locator('#local-world-builtin').click();
  await wait(() => window.__SKIMMER_SCRAPER__.snapshot().localWorld === null);
  const destroyed = await sample('destroyed',options.cycles + 1);
  report.strongRetainersAtDestroy = await traceRetainers(page,destroyed.accumulatorMaterialIds);
  await page.keyboard.press('g');
  const previousDraws = await page.evaluate(() => window.__districtDraws.calls);
  await page.locator('#world-catalog-select').selectOption('district:vertical-core');
  await page.locator('#world-catalog-open').click();
  await wait(id => window.__SKIMMER_SCRAPER__.snapshot().localWorld?.manifest.id === id, manifest);
  await page.locator('#start-button').click();
  await wait(() => window.__SKIMMER_SCRAPER__.snapshot().mode === 'running');
  await faceSkyline();
  await page.keyboard.press('g');
  await waitState('visible');
  await wait(n => window.__districtDraws.calls > n, previousDraws);
  await sample('reentered',options.cycles + 2);
  await setSkyline(false);
  const reenteredOff = await sample('reentered-off',options.cycles + 2);
  const off = report.samples.filter(row => row.phase === 'off');
  const warm = off[0];
  const cooled = [...off.slice(1), reenteredOff, report.samples.find(row => row.phase === 'destroyed')];
  const retirements = report.samples.filter(row => ['off','destroyed','reentered-off'].includes(row.phase));
  report.retirement = {
    warmCount:warm.accumulatorCount,
    offCounts:off.map(row => row.accumulatorCount),
    lastOffGrowth:reenteredOff.accumulatorCount - warm.accumulatorCount,
    retainedFromFirstOn:report.samples[0].accumulatorMaterialIds.filter(id => reenteredOff.accumulatorMaterialIds.includes(id)),
    plateau:cooled.every(row => row.accumulatorCount <= warm.accumulatorCount),
    zeroAtEveryRetirement:retirements.every(row => row.accumulatorCount === 0),
    missingDisposals:retirements.map(row => ({phase:row.phase,cycle:row.cycle,
      ids:row.drawnAccumulatorIds.filter(id => !row.disposedAccumulatorIds.includes(id))})).filter(row => row.ids.length),
  };
  if (options.requireZero) {
    assert(report.retirement.zeroAtEveryRetirement,'A submitted district compute material survived retirement');
    assert.deepEqual(report.retirement.missingDisposals,[],'A submitted compute material lacked a dispose notification');
  }
  if (options.requirePlateau) assert(report.retirement.plateau,'Spark compute materials exceeded first retired-cycle count');
}

async function main() {
  const {values} = parseArgs({options:{
    url:{type:'string'}, output:{type:'string'}, cycles:{type:'string',default:'5'}, chrome:{type:'string'},
  }});
  assert(values.url && values.output, 'Supply --url and --output');
  const options = {...values, cycles:Number(values.cycles), requirePlateau:process.env.REQUIRE_PLATEAU !== 'false',
    requireZero:process.env.REQUIRE_ZERO === 'true'};
  assert(Number.isInteger(options.cycles) && options.cycles >= 3 && options.cycles <= 50);
  const {chromium} = await import('@playwright/test');
  const browser = await chromium.launch({executablePath:values.chrome, args:['--enable-unsafe-swiftshader']});
  const report = {options, browser:browser.version(), samples:[], errors:[],
    scope:'Live main-realm JavaScript objects of the bundled prototype at two explicit GCs. Counts omit native/GPU allocations; object retention alone does not identify a retaining owner.'};
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    page.on('pageerror', error => report.errors.push(error.message));
    await exercise(page, options, report);
    assert.deepEqual(report.errors,[]);
    report.status = 'completed';
  } catch (error) {
    report.status = 'failed';
    report.failure = String(error.stack ?? error);
    throw error;
  } finally {
    await browser.close();
    await mkdir(path.dirname(values.output),{recursive:true});
    await writeFile(values.output,JSON.stringify(report,null,2)+'\n');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
