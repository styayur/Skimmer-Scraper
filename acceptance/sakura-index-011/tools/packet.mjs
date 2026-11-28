import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const seeds=[334458,479568308,501763084];
const cells=[[0,0],[0,1],[1,-1],[-1,2],[2,0],[-2,-1],[4,4],[-5,2],[3,-6]];
const save=(name,o)=>fs.writeFileSync('out/'+name+'.json',JSON.stringify(o,null,2));
const hash=b=>createHash('sha256').update(b).digest('hex');
const digest=(a)=>hash(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
const pdigest=p=>p&&[p.sphere,p.index?digest(p.index):null,p.attributes.map(a=>[a.name,a.itemSize,a.normalized,digest(a.array)])];
const source=ref=>execFileSync('git',['-C',ref,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const candidates={};
const fixtures=[];
const bySide={base:[],candidate:[]};
const median=values=>{const s=values.toSorted((a,b)=>a-b),i=s.length>>1;return s.length%2?s[i]:(s[i-1]+s[i])/2;};
const stats=values=>({n:values.length,median:median(values),p95:values.toSorted((a,b)=>a-b)[Math.ceil(values.length*.95)-1],sum:values.reduce((a,b)=>a+b,0)});
async function environment(ref) {
  const root=path.resolve(ref);
  const {createServer}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')));
  const server=await createServer({root,configFile:false,appType:'custom',server:{middlewareMode:true,hmr:false},logLevel:'error'});
  const load=f=>server.ssrLoadModule('/src/world/'+f+'.ts');
  const {CityGeometryGenerator}=await load('chunkGenerator');
  const {worldSettingsFromSearch}=await load('worldConfig');
  const {journeyWorld}=await load('journeyWorlds');
  const base=worldSettingsFromSearch('?seed=334458&preset=city&world=stable&gen=4');
  const gens=seeds.map((seed,i)=>{const world=journeyWorld(base,i);assert.equal(world.seed,seed);return new CityGeometryGenerator(world);});
  return {gens,server};
}
function expanded(attr,index) {
  if (!index) return digest(attr.array);
  const {itemSize:n,array}=attr, input=new Uint32Array(array.buffer,array.byteOffset,array.length);
  const out=new Uint32Array(index.length*n);
  for(let i=0;i<index.length;i++)for(let c=0;c<n;c++)out[i*n+c]=input[index[i]*n+c];
  return digest(out);
}
function lruMisses(index,count,size) {
  if(!index)return count;
  const recent=[];let misses=0;
  for(const id of index){const i=recent.indexOf(id); if(i<0)misses++;else recent.splice(i,1);
    recent.unshift(id);if(recent.length>size)recent.pop();}
  return misses;
}
function compare(a,b) {
  assert.deepEqual(a.sphere,b.sphere);
  assert.deepEqual(a.attributes.map(x=>[x.name,x.itemSize,x.normalized]),b.attributes.map(x=>[x.name,x.itemSize,x.normalized]));
  const count=a.attributes[0].array.length/a.attributes[0].itemSize;
  const unique=b.attributes[0].array.length/b.attributes[0].itemSize;
  assert.equal(b.index?.length??unique,count);
  const hashes=a.attributes.map((attr,i)=>{const sha=expanded(attr,a.index);assert.equal(expanded(b.attributes[i],b.index),sha);return sha;});
  const bytes=p=>p.attributes.reduce((n,a)=>n+a.array.byteLength,p.index?.byteLength??0);
  return {vertices:count,stored:unique,bytes:bytes(a),compactBytes:bytes(b),cache16:lruMisses(b.index,count,16),cache32:lruMisses(b.index,count,32),indexBits:(b.index?.BYTES_PER_ELEMENT??0)*8,hashes};
}
try {
  for (const ref of ['base','candidate']) candidates[ref]=await environment(ref);
  for(const ref of ['base','candidate'])for(const g of candidates[ref].gens) g.prepare(3,1,0);
  for(const [i,seed] of seeds.entries())for(const [x,z] of cells) {
    const a=candidates.base.gens[i].prepare(x,z,0),b=candidates.candidate.gens[i].prepare(x,z,0);
    for(const k of ['stats','fingerprint','key','revision','origin','bounds','billboards'])assert.deepEqual(b[k],a[k],k);
    assert.deepEqual(pdigest(b.collision),pdigest(a.collision));
    assert.deepEqual(a.surfaces.map(s=>s[0]),b.surfaces.map(s=>s[0]));
    const surfaces=a.surfaces.map(([name,g],j)=>({name,...compare(g,b.surfaces[j][1])}));
    const shadow=a.shadow&&compare(a.shadow,b.shadow);
    fixtures.push({seed,x,z,fingerprint:a.fingerprint,stats:a.stats,collision:pdigest(a.collision),surfaces,shadow});
  }
  // Run timed generation separately, holding both lazy prototype libraries warm. No expansion/hashing inside these intervals.
  for(const ref of ['base','candidate','candidate','base','candidate','base','base','candidate']) {
    for(const [i,seed] of seeds.entries())for(const [x,z] of cells) {
      const start=performance.now();candidates[ref].gens[i].prepare(x,z,0);
      bySide[ref].push({seed,x,z,ms:performance.now()-start});
    }
  }
  const reduced={};
  for(const bucket of ['surfaces','shadow']) {
    const parts=fixtures.flatMap(f=>bucket==='shadow'?[f.shadow].filter(Boolean):f.surfaces);
    reduced[bucket]=Object.fromEntries(['vertices','stored','bytes','compactBytes','cache16','cache32'].map(k=>[k,parts.reduce((n,p)=>n+p[k],0)]));
  }
  const result={base:source('base'),candidate:source('candidate'),seeds,cells,fixtures,timings:bySide,
    host:{node:process.version,arch:process.arch,run:process.env.GITHUB_RUN_ID},totals:reduced,
    times:Object.fromEntries(Object.entries(bySide).map(([k,v])=>[k,stats(v.map(p=>p.ms))]))};
  save('packets',result);
  console.log(JSON.stringify({totals:reduced,times:result.times}));
} finally {for(const c of Object.values(candidates)){for(const g of c.gens)g.dispose();await c.server.close();}}
