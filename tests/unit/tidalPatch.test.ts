import {expect,it,vi} from 'vitest';
import {tidalSpawn,tidalTile} from '#v2w-tidal/tidal';
import {type TidalRepair} from '#v2w-mnemosyne/repair-tile';
import {ChunkedWorldAdapter} from '#jielliuq-frontier/three';
import {studyTidalFlight} from '#v2w-mnemosyne/study';
import {frontierEngine} from '../../src/flight/packagedMotion';
import {bestStorageKey,loadBest,scoreContextFor,submitBest} from '../../src/game/storage';
import {routedWorld} from '../../src/game/skyRoutes';
import {TidalRun} from '../../src/game/tidalRun';
import {MorphChunkGenerator} from '../../src/world/morphChunk';
import {checkedPatch,patchFromFile,patchUrl,readPatch} from '../../src/world/tidalPatch';
import {surveyPacket,type SurveyRequest} from '../../src/world/surveyPacket';
import {TidalSurvey,type SurveyReply} from '../../src/world/tidalSurvey';
import {worldSettingsFromSearch} from '../../src/world/worldConfig';

const name='snowmelt', key='v2w013-snowmelt', seed=8131;
const example:TidalRepair={format:'v2w-tidal-repair/1',theme:name,seed,opening:0,
  edits:[{cell:-1,side:1,rib:0,shift:2.1,lift:-.15},{cell:-1,side:-1,rib:1,shift:-.38,lift:.2}]};
const settings=worldSettingsFromSearch('?theme='+key+'&gen=4&seed='+seed);
const repair=patchFromFile(example);

it('binds an exact, size-limited patch to one theme, seed and initial opening',()=>{
  const base='https://local.invalid/game/?seed=42&autostart=1&debug=1&district=vertical-core#stale';
  for(const opening of [0,8,16,24] as const){
    const plan=patchFromFile({...example,opening});
    const next=new URL(patchUrl(base,plan));
    const world=worldSettingsFromSearch(next.search);
    expect([...next.searchParams.keys()]).toEqual(['theme','gen','seed']);
    expect(readPatch(next.hash,world.theme,world.seed)).toEqual(plan);
    expect(()=>readPatch(next.hash,world.theme,seed+1)).toThrow();
    expect(()=>readPatch(next.hash+'&repair=other',world.theme,seed)).toThrow();
    const original=new URL(patchUrl(next.href,plan,true));
    expect(original.search).toBe(next.search);
    expect(original.hash).toBe('');
    expect(readPatch(original.hash,world.theme,seed)).toBeUndefined();
  }
  for(const wrong of ['v2w013-snowmelt-o8','v2w013-estuary','v2w015-shipyard'])
    expect(()=>checkedPatch(example,wrong,seed)).toThrow();
  expect(()=>readPatch('#repair='+'0'.repeat(10000),key,seed)).toThrow();
  for(const bad of [null,{}, {...example,url:base}, {...example,seed:-1}, {...example,positions:[]},
    {...example,edits:[example.edits[0],example.edits[0]]}, {...example,edits:[{...example.edits[0],shift:4.01}]}])
    expect(()=>patchFromFile(bad)).toThrow();
});
it('isolates high scores, canonicalizes equivalent edits and drops them when leaving Tidal',()=>{
  const reordered=patchFromFile({...example,edits:example.edits.slice().reverse()});
  const changed=structuredClone(reordered);
  changed.edits[0].shift+=.01;
  expect(reordered).toEqual(repair);
  expect(repair.edits[0].side).toBe(-1);
  expect(example.edits[0].side).toBe(1);
  const base=scoreContextFor(settings),edited=scoreContextFor({...settings,repair});
  const item=new Map<string,string>();
  const storage={getItem:(k:string)=>item.get(k)??null,setItem:(k:string,v:string)=>item.set(k,v)} as unknown as Storage;
  submitBest(12,base,storage);
  expect(loadBest(edited,storage)).toBe(0);
  submitBest(24,edited,storage);
  expect(loadBest(scoreContextFor({...settings,repair:reordered}),storage)).toBe(24);
  expect(loadBest(scoreContextFor({...settings,repair:changed}),storage)).toBe(0);
  expect(loadBest(base,storage)).toBe(12);
  expect(bestStorageKey(edited).length).toBeLessThan(1200);
  expect(routedWorld({...settings,repair},'city').repair).toBeUndefined();
});
it('moves just the owned vertices in render, collision and far packets and rejects cross-world packets',()=>{
  const normal=new MorphChunkGenerator(settings);
  const edited=new MorphChunkGenerator({...settings,repair});
  try{
    const before=normal.prepare(0,-1,0),after=edited.prepare(0,-1,0);
    expect(()=>edited.assemble(before)).toThrow();
    expect(()=>normal.assemble(after)).toThrow();
    const live=edited.assemble(after);
    expect(live.fingerprint).not.toBe(before.fingerprint);
    expect(after.liquidFingerprint).toBe(before.liquidFingerprint);
    expect(after.surfaceSpans).toEqual(before.surfaceSpans);
    expect(edited.prepare(0,-2,0).fingerprint).toBe(normal.prepare(0,-2,0).fingerprint);
    expect(edited.prepare(1,-1,0).fingerprint).toBe(normal.prepare(1,-1,0).fingerprint);
    for(const far of [false,true]){
      const tile=tidalTile(name,seed,0,-1,far);
      for(const e of repair.edits){
        if(far&&e.rib!==0)continue;
        const id=[name,seed,'tidal',e.cell,e.side,e.rib].join('.');
        const span=tile.spans.find(s=>s.id===id)!;
        for(let i=span.first*3;i<span.end*3;i+=3){
          tile.positions[i]+=e.shift;
          tile.positions[i+1]+=e.lift;
        }
      }
      const packet=far?surveyPacket({theme:key,seed,x:0,z:-1,repair}):after.render;
      const visible=packet.attributes.find(a=>a.name==='position')!.array;
      expect(Buffer.compare(Buffer.from(visible.buffer),Buffer.from(tile.positions.buffer))).toBe(0);
      if(!far)expect(live.collisionGeometry.getAttribute('position').array).toBe(visible);
    }
  }finally{normal.dispose();edited.dispose()}
});
it('rejects stale horizon work from an unrepaired world with the same theme and seed',()=>{
  const jobs:SurveyRequest[]=[];
  const worker={postMessage:(job:SurveyRequest)=>jobs.push(job),terminate:vi.fn(),
    onmessage:undefined as undefined|((event:{data:SurveyReply})=>void)};
  const queue=new TidalSurvey(key,seed,5,()=>worker as unknown as Worker,undefined,repair);
  queue.anticipate({x:110,y:30,z:110},{x:0,y:0,z:-90});
  expect(jobs[0].repair).toEqual(repair);
  const stale={...jobs[0],repair:undefined};
  worker.onmessage!({data:{...stale,packet:surveyPacket(stale)}});
  expect(worker.terminate).toHaveBeenCalledTimes(1);
  expect(queue.take(stale.x+':'+stale.z)).toBeUndefined();
});
it('round trips the active repair through v2 diagnostics without offering a global revision',()=>{
  const spawn=tidalSpawn(name,seed).position;
  const run=new TidalRun(name,seed,frontierEngine,spawn,0,repair);
  run.step({...spawn,z:spawn.z-.54},false);
  const trace=run.diagnostic();
  expect(trace).toMatchObject({format:'v2w-tidal-flight/2',generator:'v2w-stream/0.15.0',repair});
  expect(studyTidalFlight(trace,ChunkedWorldAdapter,{revise:true})).toMatchObject({
    repair,trials:[{status:'NO_CONTACT',ticks:1,opening:0}],recommendation:null,revision:null});
  if(!('repair' in trace))throw Error('Missing revision');
  trace.repair.edits.length=0;
  expect(run.diagnostic()).toMatchObject({repair});
  expect(()=>studyTidalFlight(trace,ChunkedWorldAdapter)).toThrow();
  expect(new TidalRun(name,seed,frontierEngine,spawn).diagnostic()).not.toHaveProperty('repair');
});
