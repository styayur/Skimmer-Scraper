import {expect,it} from 'vitest';
import {cosmosKey,cosmosPath,cosmosRoute,cosmosSpawn,cosmosThemes} from '#v2w-cosmo/cosmos';
import {stepFlight,freeGlide,requestSurface} from '#jielliuq-geodesia';
import {WorldStreamer} from '../../src/world/worldStreamer';
import {advancePackagedStream,geodesiaEngine} from '../../src/flight/packagedMotion';
import {HorizonRun} from '../../src/game/horizonRun';
import {DEFAULT_CONTROLS} from '../../src/flight/controlSettings';
import {createFlightState,NEUTRAL_INPUT} from '../../src/flight/flightModel';
import {DynamicColliderRegistry} from '../../src/world/dynamicColliderRegistry';
import {HarborTraffic} from '../../src/world/harborTraffic';
import {generateTile,integrated,isCosmos,streamSpawn,usesRigidStream} from '../../src/world/integration';
import {buildWorldShareUrl,worldSettingsFromSearch} from '../../src/world/worldConfig';
import {bestStorageKey,scoreContextFor} from '../../src/game/storage';

it('selects Cosmogenesis by exact key and isolates both old and legacy score lines',()=>{
  const ids=new Set<string>();
  for(const name of cosmosThemes) {
    const key=cosmosKey(name);
    const settings=worldSettingsFromSearch('?theme='+key+'&seed=8131');
    const url=new URL(buildWorldShareUrl('https://example.org',settings));
    expect(worldSettingsFromSearch(url.search)).toEqual(settings);
    expect(usesRigidStream(key,'production')).toBe(false);
    expect(streamSpawn(key,8131)).toEqual(cosmosSpawn(name,8131));
    const tile=generateTile(key,8131,0,0);
    expect(tile.spans.some(s=>s.id.includes('.deck.'))).toBe(true);
    for(const legacy of [false,true])ids.add(bestStorageKey(scoreContextFor(settings,undefined,legacy)));
  }
  expect(ids.size).toBe(6);
  for(const q of ['v2w014-estuary','v2w014-shipyard-o8','v2w013-strait','v2w014-highport/1',null]){
    expect(isCosmos(q)).toBe(false);
    expect(integrated(q)).toBe(false);
  }
});

it('keeps the three ferries inside the reserved lane and collides at the current world pose',()=>{
  const registry=new DynamicColliderRegistry(),traffic=new HarborTraffic('strait',8131,registry);
  const first=traffic.snapshot();
  expect(first).toHaveLength(3);
  for(let i=0;i<120;i++)traffic.step(1/120);
  traffic.shiftOrigin({x:10000,y:0,z:-10000});
  const boats=traffic.snapshot();
  expect(boats).not.toEqual(first);
  for(const {position:p,id} of boats) {
    const contact=registry.sweep({...p,y:14},{...p,y:0},.8);
    expect(contact?.hit.surfaceId).toBe(id);
    expect(Math.abs(contact!.velocity.z)).toBeLessThan(6.61);
    expect(registry.queryNearest({...p,x:64},2.5)).toBeNull();
  }
  traffic.reset();
  expect(traffic.snapshot()).toEqual(first);
  traffic.dispose();
  expect(registry.count).toBe(0);
  expect(traffic.group.children).toHaveLength(0);
});

it('retains manual control and scores each plane once without granting shield corrections',()=>{
  const manual=new HorizonRun('shipyard',8131,false);
  const assisting=new HorizonRun('shipyard',8131,true);
  const start=createFlightState(cosmosSpawn('shipyard',8131));
  expect(manual.toggle(start)).toBe(false);
  expect(assisting.toggle(start)).toBe(true);
  expect(assisting.guide.propose(start,{...NEUTRAL_INPUT,yaw:.01},DEFAULT_CONTROLS)).toBeUndefined();
  const [{position:p}]=cosmosRoute('shipyard',8131);
  const a={...p,z:p.z+1},b={...p,z:p.z-1};
  expect(assisting.step(a,b,true,80)).toMatchObject({passed:0,through:false,following:false});
  expect(assisting.step(b,a,false)).toBeUndefined();
  expect(assisting.step(a,b,false)).toBeUndefined();
  expect(assisting.snapshot().crossed).toBe(1);
  expect(assisting.toggle({...start,position:{...start.position,y:10}})).toBe(false);
});

for(const [index,theme] of cosmosThemes.entries()){
  const seed=[8131,0,4294967295][index];
  it('tracks all channel lights using only normal inputs on '+theme+' with seed '+seed,()=>{
    const route=new HorizonRun(theme,seed,true);
    const p=cosmosPath(theme,seed);
    const settings={...DEFAULT_CONTROLS,autoCoordinate:index!==2,profile:index===1?'classic' as const:'precision' as const};
    let state=createFlightState(cosmosSpawn(theme,seed));
    expect(route.toggle(state)).toBe(true);
    let peak=0,low=Infinity,high=0;
    for(let tick=0;tick<5400;tick++){
      const request=route.guide.propose(state,{...NEUTRAL_INPUT,boost:true},settings);
      if(!request)throw Error('Lost channel at '+state.position.z);
      const previous=state.position;
      state=stepFlight(state,request.input,1/120,request.settings);
      route.step(previous,state.position,false,request.cap);
      const [x,y]=p(state.position.z);
      peak=Math.max(peak,Math.hypot(state.position.x-x,state.position.y-y));
      low=Math.min(low,request.cap);
      high=Math.max(high,request.cap);
    }
    expect(peak).toBeLessThan(1);
    expect(high-low).toBeGreaterThan(5);
    expect(route.snapshot()).toMatchObject({crossed:16,passed:16,bestStreak:16,following:true});
  },15000);
}

it('waits for the streamed deck and captures its real triangle surface without clipping',async()=>{
  const settings=worldSettingsFromSearch('?theme=v2w014-shipyard&seed=8131');
  const world=new WorldStreamer(settings,{collisionRadius:2,maxLoadedChunks:41});
  let state=createFlightState(world.getDefaultSpawn());
  let glide=requestSurface(freeGlide(),'capture');
  const context={world,worldUp:world.root.up,bodyRadius:3.2,input:NEUTRAL_INPUT,settings:DEFAULT_CONTROLS,flow:true};
  const propose=()=>advancePackagedStream(geodesiaEngine,state,glide,NEUTRAL_INPUT,context);
  try{
    expect(propose().status).toBe('uncovered');
    await world.prime();
    if(!('sweepSphere' in world.adapter))throw Error('Missing Geodesia sweep');
    let touches=0;
    for(let tick=0;tick<180;tick++){
      const step=propose();
      if(step.status!=='ready') throw Error('Unexpected coverage loss');
      const {flight:next,state:nextGlide}=step.candidate;
      if(world.adapter.sweepSphere(state.position,next.position,3.2))throw Error('Clipped deck');
      if(nextGlide.phase==='GLIDING')touches++;
      glide=nextGlide;
      state=next;
      world.stepMotion(1/120);
    }
    expect(touches).toBeGreaterThan(12);
    expect(world.queryGlide(state.position,20)?.contact?.logicalSurfaceId).toContain('.deck.');
  } finally {world.dispose()}
},30000);
