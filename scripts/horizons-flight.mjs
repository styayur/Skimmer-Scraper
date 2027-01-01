import {createServer} from 'vite';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {cosmosKey,cosmosPath,cosmosThemes} from '#v2w-cosmo/cosmos';
import {createFlightState,NEUTRAL_INPUT,DEFAULT_CONTROLS} from '#jielliuq-geodesia';
import pins from '../vendor/pins.json' with {type:'json'};

// Real client controllers, unaltered worker-equivalent geometry, no renderer
// or companions. Loading waits are allowed, but no uncovered step can count.
const target=process.argv[2];
assert(target,'Provide a new JSON output path');
const server=await createServer({server:{middlewareMode:true,watch:null,hmr:false},optimizeDeps:{noDiscovery:true}});
try {
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts');
  const {WorldStreamer}=await load('world/worldStreamer');
  const {worldSettingsFromSearch}=await load('world/worldConfig');
  const {HorizonRun}=await load('game/horizonRun');
  const {resolveShield}=await load('game/shield');
  const {advancePackagedStream,geodesiaEngine}=await load('flight/packagedMotion');
  const {freeGlide}=await load('flight/surfaceGlide');

  async function fly(theme,seed,mode,ticks) {
    const settings=worldSettingsFromSearch('?seed='+seed+'&theme='+cosmosKey(theme));
    const world=new WorldStreamer(settings,{collisionRadius:2,maxLoadedChunks:41});
    const run=new HorizonRun(theme,seed,true),path=cosmosPath(theme,seed);
    const input={...NEUTRAL_INPUT,boost:true},dt=1/120;
    let state=createFlightState(world.getDefaultSpawn()),glide=freeGlide();
    let peak=0,highestLoad=0,minimum=Infinity,active=0,impacts=0;
    const events=[];
    if(mode!=='straight')assert(run.toggle(state));
    try{
      await world.prime();
      const first=world.getChunkStates().find(r=>r.key==='0:0').fingerprint;
      for(let i=0;i<ticks;i++){
        const previous=state;
        const plan=run.following?run.guide.propose(previous,input,DEFAULT_CONTROLS):undefined;
        const command=plan?.input??input;
        const context={world,worldUp:world.root.up,bodyRadius:3.2,input:command,
          settings:mode==='guided'?plan?.settings??DEFAULT_CONTROLS:DEFAULT_CONTROLS,flow:true};
        if(i%60===0)world.updateCoverage(previous.position,previous.velocity);
        if(!world.isCollisionCovered(previous.position))await world.prime(previous.position);
        const proposal=advancePackagedStream(geodesiaEngine,previous,glide,command,context);
        assert.equal(proposal.status,'ready');
        const candidate=proposal.candidate.flight;
        if(!world.isCollisionCovered(candidate.position))await world.prime(candidate.position);
        world.stepMotion(dt);
        const contact=resolveShield(previous,candidate,world);
        state=contact.flight;
        glide=contact.impact?freeGlide():proposal.candidate.state;
        if(contact.impact)impacts++;
        if(mode!=='straight'){
          assert(plan && !contact.impact,'channel lost at tick '+i);
          assert(!world.adapter.sweepSphere(previous.position,state.position,3.2),'static sweep');
          assert(!world.sweepDynamic(previous.position,state.position,3.2),'moving sweep');
        }
        const event=run.step(previous.position,state.position,contact.impact,plan?.cap);
        if(event)events.push([i+1,Math.round(event.offset*1000)/1000,Number(event.through)]);
        const [x,y]=path(state.position.z);
        peak=Math.max(peak,Math.hypot(state.position.x-x,state.position.y-y));
        const a=previous.velocity,b=state.velocity;
        const dv=Math.hypot(a.x/previous.speed-b.x/state.speed,a.y/previous.speed-b.y/state.speed,a.z/previous.speed-b.z/state.speed);
        highestLoad=Math.max(highestLoad,dv*(previous.speed+state.speed)/2/dt);
        const near=world.queryNearest(state.position,90);
        if(near)minimum=Math.min(minimum,near.distance);
        if(i%120===0){
          const stream=world.getStreamerStats();
          active=Math.max(active,stream.activeChunks);
          assert(stream.activeChunks===stream.bvhCount&&active<=41);
          if(mode!=='straight')assert(run.following);
        }
      }
      const {generatedTotal,retiredTotal,rebaseCount}=world.getStreamerStats();
      const {passed,total}=run.snapshot();
      if(mode!=='straight')assert.equal(passed,total);
      await world.prime();
      const back=world.getChunkStates().find(r=>r.key==='0:0').fingerprint;
      assert(first===back && Number.isFinite(back),'changed origin tile');
      const round=x=>Math.round(x*1000)/1000;
      return {theme,seed,mode,ticks,passed,total,impacts,peakOffset:round(peak),peakTurnLoad:round(highestLoad),
        minCentreDistance:round(minimum),advanceZ:round(180-state.position.z),active,generatedTotal,retiredTotal,
        rebaseCount,originFingerprint:back,events};
    }finally{world.dispose()}
  }
  const rows=[];
  for(const [i,name] of cosmosThemes.entries()){
    const seed=[8131,8207,334458][i];
    for(const mode of ['straight','unpaced','guided']){
      const row=await fly(name,seed,mode,i===0&&mode==='guided'?17400:5400);
      console.log(name,mode,row.passed,row.peakOffset,row.peakTurnLoad,row.advanceZ,row.rebaseCount);
      rows.push(row);
    }
  }
  const deps=['jielliuq-geodesia','v2w-cosmo'].map(key=>pins[key]);
  await writeFile(target,JSON.stringify({hz:120,boost:true,renderer:false,companions:0,deps,rows},null,2)+'\n',{flag:'wx'});
}finally{await server.close()}
