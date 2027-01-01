import {createServer} from 'vite';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {cosmosKey,cosmosPath,cosmosThemes} from '#v2w-cosmo/cosmos';
import {atlasIdentity,atlasKey,atlasPath} from '#v2w-mnemosyne/memory';
import pins from '../vendor/pins.json' with {type:'json'};

// Real client controllers, unaltered worker-equivalent geometry, no renderer
// or companions. Loading waits are allowed, but no uncovered step can count.
const target=process.argv[2];
const living=process.argv[3]==='--continuum';
const {createFlightState,NEUTRAL_INPUT,DEFAULT_CONTROLS}=living ?
  await import('#jielliuq-dynamis') : await import('#jielliuq-geodesia');
assert(target,'Provide a new JSON output path');
const server=await createServer({server:{middlewareMode:true,watch:null,hmr:false},optimizeDeps:{noDiscovery:true}});
try {
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts');
  const {WorldStreamer}=await load('world/worldStreamer');
  const {worldSettingsFromSearch}=await load('world/worldConfig');
  const {ContinuumRun}=await load('game/continuumRun');
  const {HorizonRun}=await load('game/horizonRun');
  const {resolveShield}=await load('game/shield');
  const {advancePackagedStream,geodesiaEngine,dynamisEngine}=await load('flight/packagedMotion');
  const {freeGlide}=await load('flight/surfaceGlide');

  async function fly(theme,seed,mode,ticks) {
    const key=living ? atlasKey(theme) : cosmosKey(theme);
    const settings=worldSettingsFromSearch('?seed='+seed+'&theme='+key);
    const {atlas}=settings;
    assert.equal(!!atlas,living);
    const world=new WorldStreamer(settings,{collisionRadius:2,maxLoadedChunks:41});
    const run=new HorizonRun(theme,seed,true,atlas),path=atlas ? atlasPath(atlas) : cosmosPath(theme,seed);
    const director=atlas&&new ContinuumRun(atlas,true),off=atlas&&new ContinuumRun(atlas,true);
    let last,landmarks=0,sightings=0;
    const scenes={},range={};
    const measure=(k,x)=>{
      const [lo,hi]=range[k]??[Infinity,-Infinity];
      range[k]=[Math.min(lo,x),Math.max(hi,x)];
    };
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
        const proposal=advancePackagedStream(living?dynamisEngine:geodesiaEngine,previous,glide,command,context);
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
        if(director){
          // Compare both strengths on one accepted path. Use the pilot's
          // boost input, as in the game, and keep the controller separate.
          const args=[previous.position,state,input,near?.distance??null,contact.impact,run.snapshot().passed,!!plan,false];
          director.observe(...args,1,false,world);
          off.observe(...args,0,false,world);
          if((i+1)%15===0){
            const {focus,recent,sustained,openness,load,reveal}=director.snapshot();
            if(focus){
              if(last!==focus)landmarks++;
              sightings++;
              scenes[focus.scene]=1+(scenes[focus.scene]??0);
            }
            last=focus;
            for(const [key,x] of Object.entries({recent,sustained,openness,reveal,...load}))measure(key,x);
          }
        }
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
      let experience;
      if(director){
        const history=director.export();
        assert.deepEqual(history,off.export());
        assert.equal(atlasIdentity(history),atlasIdentity(atlas));
        assert.equal(off.direction().focus,null);
        assert(landmarks>1&&history.tick===ticks);
        for(const k in range)range[k]=range[k].map(round);
        experience={landmarks,sightings,scenes,range,visits:history.visits.length};
      }
      return {theme,seed,mode,ticks,passed,total,impacts,experience,peakOffset:round(peak),peakTurnLoad:round(highestLoad),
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
  const deps=(living ? ['jielliuq-dynamis','v2w-mnemosyne'] : ['jielliuq-geodesia','v2w-cosmo']).map(key=>pins[key]);
  await writeFile(target,JSON.stringify({hz:120,boost:true,renderer:false,companions:0,deps,rows},null,2)+'\n',{flag:'wx'});
}finally{await server.close()}
