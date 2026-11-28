import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve('candidate');
const {createServer}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')));
const vite=await createServer({root,configFile:false,appType:'custom',server:{middlewareMode:true,hmr:false},logLevel:'error'});
const load=name=>vite.ssrLoadModule('/src/world/'+name+'.ts');
const {indexCityDraw}=await load('indexCityDraw');
const {CityGeometryGenerator:Original}=await load('trialOriginalChunk');
const {CityGeometryGenerator:Candidate}=await load('chunkGenerator');
const {worldSettingsFromSearch}=await load('worldConfig');
const {journeyWorld}=await load('journeyWorlds');
const cells=[[0,0],[0,1],[1,-1],[-1,2],[2,0],[-2,-1],[4,4],[-5,2],[3,-6]];
const base=worldSettingsFromSearch('?seed=334458&preset=city&world=stable&gen=4');
const fixtures=[];
const parts=p=>[...p.surfaces.map(([,s])=>s),...(p.shadow?[p.shadow]:[])];
const bytes=packets=>packets.reduce((s,p)=>s+(p.index?.byteLength??0)+p.attributes.reduce((n,a)=>n+a.array.byteLength,0),0);
const samples={original:[],index:[]};
const operations={original:p=>p,index:indexCityDraw};
try {
  for(let i=0;i<3;i++) {
    const settings=journeyWorld(base,i),a=new Original(settings),b=new Candidate(settings);
    try {
      for(const [x,z] of cells) {
        const source=parts(a.prepare(x,z,0));
        const original=bytes(source),index=bytes(parts(b.prepare(x,z,0)));
        assert(original>index);
        assert.equal(bytes(source.map(indexCityDraw)),index);
        fixtures.push({seed:settings.seed,x,z,source,expected:{original,index}});
      }
    }finally{a.dispose();b.dispose();}
  }
  const order=['original','index','index','original','index','original','original','index'];
  for(let block=0;block<order.length;block++){
    const arm=order[block],fn=operations[arm];
    for(let j=0;j<fixtures.length;j++){
      const at=(block%2===0?j:fixtures.length-j-1)+7*block;
      const {seed,x,z,source,expected}=fixtures[at%fixtures.length];
      const start=performance.now();
      const converted=source.map(fn);
      const ms=performance.now()-start;
      assert.equal(bytes(converted),expected[arm]);
      samples[arm].push({block,seed,x,z,ms,packets:source.length});
    }
  }
  const stats=Object.fromEntries(Object.entries(samples).map(([arm,rows])=>{
    const v=rows.map(r=>r.ms).toSorted((a,b)=>a-b),n=v.length;
    return [arm,{n,median:(v[n/2-1]+v[n/2])/2,p95:v[Math.ceil(n*.95)-1],mean:v.reduce((a,b)=>a+b)/n}];
  }));
  const result={source:execFileSync('git',['-C','candidate','rev-parse','HEAD'],{encoding:'utf8'}).trim(),
    base:'67a568705cd0cabe18d467f465ae745e784aa245',run:process.env.GITHUB_RUN_ID,node:process.version,
    note:'Warm, saved production packets; times cover only mapping the production indexer (or pass-through) across all draw and shadow packets of a single chunk. Source prepare, collision, result verification and hashing are outside this interval.',
    order,stats,samples};
  writeFileSync('out/index-time.json',JSON.stringify(result,null,2));console.log(stats);
}finally{await vite.close();}
