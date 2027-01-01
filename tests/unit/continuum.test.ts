import wharf from '../fixtures/wharf-highport-66107.json';
import {expect,it} from 'vitest';
import {atlasIdentity,atlasSpawn,atlasSurvey,atlasTile,readAtlas,reviseAtlas} from '#v2w-mnemosyne/memory';
import {isContinuum,coastAtlas} from '../../src/world/continuum';
import {worldSettingsFromSearch} from '../../src/world/worldConfig';
import {MorphChunkGenerator} from '../../src/world/morphChunk';
import {ContinuumRun,motionLoad,remixCoast} from '../../src/game/continuumRun';
import {ContinuumLibrary,playableAtlas} from '../../src/platform/continuumLibrary';
import {createFlightState, NEUTRAL_INPUT} from '../../src/flight/flightModel';
import {sighting} from '../../src/flight/continuumProbe';
import {ContinuumLight} from '../../src/render/continuumLight';
import {tidalAir} from '../../src/render/tidalWeather';
import {HarborTraffic} from '../../src/world/harborTraffic';
import {DynamicColliderRegistry} from '../../src/world/dynamicColliderRegistry';
import {bestStorageKey,scoreContextFor} from '../../src/game/storage';

const map=coastAtlas('v2w015-shipyard',8131);
const clear={collisionRevision:1,glideChordClear:()=>true,isGlideVolumeCovered:()=>true};

it('recovers physical derivatives at a shared time from a cubic velocity window',()=>{
  const v=Array.from({length:7},(_,i)=>{
    const t=(i-3)/8;
    return {x:2*t+t*t+2*t**3,y:0,z:-60};
  });
  const sample=motionLoad(v);
  expect(sample.acceleration).toBeCloseTo(2,9);
  expect(sample.jerk).toBeCloseTo(2,9);
  expect(sample.snap).toBeCloseTo(12,9);
  expect(sample.curvature).toBeCloseTo(2/3600,10);
});

function playback(strength:number,events:number[],free=true){
  const run=new ContinuumRun(map,free);
  const state=createFlightState(atlasSpawn(map));
  for(let tick=1;tick<=600;tick++){
    const from=state.position;
    state.position={...from,z:from.z-.55};
    run.observe(from,state,NEUTRAL_INPUT,9,events.includes(tick),0,false,false,strength,false,clear);
  }
  return {view:run.snapshot(),atlas:run.export()};
}

it('uses contacts for recovery without changing the accepted path, rules or geometry',()=>{
  const base=playback(1,[]),hits=playback(1,[210,211,315]),disabled=playback(0,[210,211,315]);
  expect(hits.view).toEqual(playback(1,[210,211,315]).view);
  expect(hits.view.impacts).toBe(2);
  expect(hits.view.reveal).toBeGreaterThan(base.view.reveal);
  expect(hits.view.focus).not.toBeNull();
  expect(disabled.view).toMatchObject({focus:null,cue:null,reveal:0,emphasis:0});
  expect(playback(1,[],false).view.emphasis).toBe(0);
  expect(hits.atlas).toEqual(disabled.atlas);
  expect(atlasIdentity(hits.atlas)).toEqual(atlasIdentity(map));
  expect(hits.atlas.tick).toBe(600);
  expect(hits.atlas.archive[0]).toMatchObject({impacts:2,elapsed:5,strategy:'manual'});
  expect(hits.atlas.visits.length).toBe(2);
  const next=new ContinuumRun(readAtlas(JSON.parse(JSON.stringify(hits.atlas))),true);
  expect(next.snapshot().history).toBeGreaterThan(0);
},15000);

it('binds the active clip to the complete Atlas, even for a matching seed and chunk',()=>{
  const settings=worldSettingsFromSearch('?theme=v2w015-shipyard&seed=8131');
  expect(isContinuum('v2w014-shipyard')).toBe(false);
  expect(settings.atlas).toEqual(map);
  const revised=reviseAtlas(map,{kind:'style',x:1,z:0,industry:.05,radius:2});
  const original=new MorphChunkGenerator(settings),copy=new MorphChunkGenerator({...settings,atlas:revised});
  try{
    const packet=original.prepare(1,0,0),newPacket=copy.prepare(1,0,0);
    expect(packet.fingerprint).not.toBe(newPacket.fingerprint);
    expect(()=>copy.assemble(packet)).toThrow('Invalid stream binding');
    const tile=atlasTile(revised,1,0);
    const array=newPacket.collision.attributes.find(a=>a.name==='position')!.array;
    expect(array.length).toEqual(tile.positions.length);
    expect(array.every((v,i)=>v===tile.positions[i])).toBe(true);
    expect(scoreContextFor(settings).worldAsset).not.toBe(scoreContextFor({...settings,atlas:revised}).worldAsset);
    expect(bestStorageKey(scoreContextFor(settings)).length).toBeLessThan(1200);
    expect(()=>coastAtlas('v2w015-strait',8131,revised)).toThrow('Mismatched');
  }finally{original.dispose();copy.dispose()}
});

it('keeps edited maps separate and bounds the local shelf',()=>{
  let content='';
  const storage={getItem:()=>content,setItem:(_:string,value:string)=>{content=value}} as unknown as Storage;
  const library=new ContinuumLibrary(map,undefined,storage);
  const revised=reviseAtlas(map,{kind:'zone',x:1,z:0,intensity:.1});
  const secondTab=new ContinuumLibrary(map,undefined,storage);
  const {id}=library.add(revised);
  secondTab.save(map);
  expect(library.list()).toHaveLength(2);
  expect(new ContinuumLibrary(map,id,storage).current).toEqual(revised);
  expect(new ContinuumLibrary(map,null,storage).current).toEqual(map);
  expect(()=>library.save(revised)).toThrow();
  expect(()=>playableAtlas({...map,tick:Number.MAX_SAFE_INTEGER})).toThrow();
  for(let i=0;i<10;i++)library.add(reviseAtlas(map,{kind:'clock',traffic:.5,tick:i}));
  expect(library.list().length).toBe(8);
  expect(new ContinuumLibrary(map,id,storage).missing).toBe(true);
});

it('restores the correct moving freighter poses and tests the scaled hull after rebasing',()=>{
  const a=reviseAtlas(map,{kind:'clock',tick:400,traffic:1});
  const registry=new DynamicColliderRegistry(),fleet=new HarborTraffic(a.theme,a.seed,registry,a);
  try{
    const first=fleet.snapshot();
    expect(first[0].type).toBe('freighter');
    expect(first).toHaveLength(8);
    fleet.shiftOrigin({x:2000,y:0,z:-5000});
    fleet.step(1/120);
    for(const {position,id} of fleet.snapshot()){
      const touch=registry.sweep({...position,y:14},{...position,y:0},.8);
      expect(touch?.hit.surfaceId).toBe(id);
      expect(registry.queryNearest({...position,x:64},1)).toBeNull();
    }
    fleet.reset();
    expect(fleet.snapshot()).toEqual(first);
  }finally{fleet.dispose()}
  expect(registry.count).toBe(0);
});

it('withholds a wharf suggestion on uncertain sweeps or uncovered geometry',()=>{
  const state=createFlightState(atlasSpawn(map));
  const aim={...state.position,z:state.position.z-66};
  expect(sighting(clear,state,aim)?.z).toBeCloseTo(aim.z,6);
  expect(sighting({...clear,glideChordClear:()=>false},state,aim)).toBeNull();
  expect(sighting({...clear,isGlideVolumeCovered:()=>false},state,aim)).toBeNull();
});

it('remixes the visited shore on a separate, reversible branch after a low pass',()=>{
  const a=reviseAtlas(map,{kind:'style',x:0,z:-6,industry:.03,radius:4});
  const low=reviseAtlas(a,{kind:'flight',flight:{theme:a.theme,seed:a.seed,
    strategy:'manual',samples:1800,elapsed:15,distance:1000,meanSpeed:67,
    peakBank:.22,nearFraction:.91,impacts:1,passed:2,peakHeight:30}});
  let repeated=low;
  for(let i=0;i<8;i++)repeated=reviseAtlas(repeated,{kind:'visit',x:0,z:-12,tick:i*120});
  const choice=remixCoast(repeated);
  expect(choice.reason).toEqual('recovery');
  expect(remixCoast(repeated)).toEqual(choice);
  expect(choice.station).toEqual(-12);
  expect(choice.style.industry).toBeGreaterThanOrEqual(.02);
  expect(choice.style.industry).toBeLessThanOrEqual(.4);
  const before=[-174,174].reduce((sum,dx)=>{
    const q=atlasSurvey(choice.initial,110+dx,-11.5*220);
    return sum+.35*q.pressure+.15*Math.max(0,Math.min(1,q.height/110));
  },0);
  expect(Math.abs(choice.mean-.18)).toBeLessThan(Math.abs(before-.18)-.025);
  expect(choice.atlas.styles).toHaveLength(a.styles.length+1);
  for(const s of a.styles)expect(choice.atlas.styles).toContainEqual(s);
  expect(atlasIdentity(reviseAtlas(choice.atlas,{kind:'undo'}))).toEqual(atlasIdentity(a));
  expect(remixCoast(a).reason).toEqual('exploration');
});

it('keeps the failed wharf sample as evidence while selecting only compatible suggestions',()=>{
  const a=readAtlas(wharf);
  expect(new ContinuumRun(a,true).snapshot().wing).toBe(67);
  const crash=readAtlas({...a,archive:a.archive.filter(f=>f.impacts)});
  expect(new ContinuumRun(crash,true).snapshot().wing).toBeNull();
  const slow=readAtlas({...a,rules:{...a.rules,designSpeed:50}});
  expect(new ContinuumRun(slow,true).snapshot().wing).toBeNull();
});

it('keeps the light cycle, fog and a depth-tested sight continuous across a render-origin shift',()=>{
  const lights=new ContinuumLight();
  try{
    const eye={x:2300,y:90,z:-8650};
    const position={x:2400,y:120,z:-8900};
    const air=(t:number)=>tidalAir(map.seed,t,eye.x,eye.z);
    const origin={x:0,y:0,z:0};
    lights.view={emphasis:1,reveal:.4,cue:null,focus:{position,scene:'ridge',openness:.6,novelty:1,score:.8}};
    const start=lights.frame(map,eye,origin,air(0),1);
    const shifted=lights.frame(map,{x:300,y:90,z:-650},{x:2000,y:0,z:-8000},air(0),1);
    expect(shifted).toEqual(start);
    expect(lights.group.children[0].position.toArray()).toEqual([400,120,-900]);
    expect(lights.group.children[0].visible).toBe(true);
    const midnight=lights.frame(map,eye,origin,air(300),1);
    expect(midnight.day).toBe(0);
    expect(midnight.top).not.toEqual(start.top);
    expect(lights.frame(map,eye,origin,air(400),1).day).toBeCloseTo(start.day,12);
    lights.reset();
    expect(lights.group.children.every(m=>!m.visible)).toBe(true);
  }finally{lights.dispose()}
});

it('targets a repeatedly visited inland district well past the last gate and preserves its neighbours',()=>{
  const point={x:16,z:-72};
  let inland=reviseAtlas(map,{kind:'style',...point,radius:3,canopy:.82});
  for(let i=0;i<9;i++)inland=reviseAtlas(inland,{kind:'visit',...point,tick:i*360});
  inland=reviseAtlas(inland,{kind:'visit',x:0,z:0,tick:4000});
  const branch=remixCoast(inland);
  expect([branch.column,branch.station]).toEqual([point.x,point.z]);
  expect(branch.style.x).not.toBe(point.x);
  expect(branch.atlas.styles).toEqual(expect.arrayContaining(inland.styles));
  expect(atlasSurvey(branch.atlas,110,80)).toEqual(atlasSurvey(inland,110,80));
  expect(atlasIdentity(reviseAtlas(branch.atlas,{kind:'undo'}))).toEqual(atlasIdentity(inland));
});

it('retains a near-target watershed when industry saturates on the return to Shipyard',()=>{
  let prior=coastAtlas('v2w015-shipyard',8207);
  for(let i=0;i<8;i++)prior=reviseAtlas(prior,{kind:'visit',x:0,z:-16,tick:i*120});
  const trial=reviseAtlas(prior,{kind:'flight',flight:{
    theme:'shipyard',seed:8207,strategy:'manual',samples:1800,elapsed:15,distance:1000,
    meanSpeed:67,peakBank:.22,nearFraction:.91,impacts:0,passed:2,peakHeight:30}});
  const choice=remixCoast(trial);
  expect(choice.saturated).toBe(true);
  expect(choice.terrain).not.toBe(choice.atlas);
  expect(choice.style).toMatchObject({verticality:1.23,x:0,z:-16});
  for(const k of ['watershed','season','uplift','industry'])expect(choice.style).not.toHaveProperty(k);
  for(const dx of [-190,135])for(const z of [-15.78,-15.42]){
    expect(atlasSurvey(choice.atlas,110+dx,z*220)).toEqual(atlasSurvey(trial,110+dx,z*220));
  }
  expect(atlasIdentity(reviseAtlas(choice.atlas,{kind:'undo'}))).toEqual(atlasIdentity(prior));
});
