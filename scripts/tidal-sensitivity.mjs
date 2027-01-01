// Controlled variants of the browser's excursion. Use actual Skimmer motion,
// coverage, deck clock and shields in Node. No renderer or companions here.
import {createServer} from 'vite';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {BufferGeometry,BufferAttribute,Matrix4} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {crossingPath} from '#v2w-tidal/flight';
import {tidalKey,tidalTile} from '#v2w-tidal/tidal';
import {repairTidalFlights,repairedTidalTile} from '#v2w-mnemosyne/repair';
import {ChunkedWorldAdapter} from '#jielliuq-frontier/three';

const [dir,target,option]=process.argv.slice(2);
const controls=option==='--controls';
const calibrate=option==='--calibrate'||controls,archive=calibrate?undefined:option;
const out=calibrate?join(target,'report.json'):target;
assert(dir&&out,'Provide the browser reflight directory and a new report path');
if(calibrate)await mkdir(target);
const server=await createServer({server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
const round=x=>Number(x.toFixed(5));

// Existing ribs touch one another and the terrain. Compare the set of
// intersecting owners on the actual regenerated full-detail cell.
function inspectBank(plan){
  const {theme,seed,opening,edits}=plan;
  const cell=edits[0].cell;
  assert(edits.every(e=>e.cell===cell));
  const original=tidalTile(theme,seed,0,cell,false,opening);
  const revised=repairedTidalTile(theme,seed,0,cell,false,plan);
  assert.deepEqual(original.spans,revised.spans);
  const changed=edits.map(e=>[theme,seed,'tidal',cell,e.side,e.rib].join('.'));
  function inspect(tile){
    const parts=tile.spans.map(s=>new BufferGeometry().setAttribute('position',new BufferAttribute(
      tile.positions.slice(3*s.first,3*s.end),3)));
    const contacts=new Set(),winding=[];
    for(const id of changed){
      const i=tile.spans.findIndex(s=>s.id===id);
      const vertices=parts[i].getAttribute('position').array;
      const edges=new Map();
      for(let j=0;j<vertices.length;j+=9)for(const start of [0,3,6]){
        const key=k=>vertices.slice(j+k,j+k+3).join(',');
        const a=key(start),b=key((start+3)%9);
        assert.notEqual(a,b);
        const k=a<b?a+'|'+b:b+'|'+a;
        const record=edges.get(k)??{uses:0,balance:0};
        record.uses++;
        record.balance+=a<b?1:-1;
        edges.set(k,record);
      }
      assert([...edges.values()].every(e=>e.uses===2));
      winding.push([...edges.values()].filter(e=>e.balance).length);
      const bvh=new MeshBVH(parts[i]);
      for(const [j,other] of parts.entries())if(j!==i&&bvh.intersectsGeometry(other,new Matrix4()))
        contacts.add([id,tile.spans[j].id].sort().join(' ~ '));
    }
    for(const part of parts)part.dispose();
    return {intersections:[...contacts].sort(),sameDirectionEdgePairs:winding};
  }
  const before=inspect(original),after=inspect(revised);
  if(calibrate){
    // A larger movement can change local contacts. Retain each difference
    // in the calibration report, even when all flying approaches clear.
    assert.deepEqual(after.sameDirectionEdgePairs,before.sameDirectionEdgePairs);
    const removed=before.intersections.filter(p=>!after.intersections.includes(p));
    const added=after.intersections.filter(p=>!before.intersections.includes(p));
    return {...after,unchanged:!removed.length&&!added.length,removed,added};
  }
  assert.deepEqual(after,before);
  return after;
}
let maximumReferenceErrorM=0;
function compare(a,b){
  // Browser and Node implementations of trigonometric functions can differ
  // at the last bit. Reject any departure larger than 10 nanometres.
  const distance=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  assert(distance<1e-8,'Changed flight by '+distance+' m');
  maximumReferenceErrorM=Math.max(maximumReferenceErrorM,distance);
}
try{
  const load=path=>server.ssrLoadModule('/src/'+path+'.ts');
  const {WorldStreamer}=await load('world/worldStreamer');
  const {worldSettingsFromSearch}=await load('world/worldConfig');
  const {resolveShield}=await load('game/shield');
  const {advancePackagedStream,frontierEngine}=await load('flight/packagedMotion');
  const {createFlightState,NEUTRAL_INPUT}=await load('flight/flightModel');
  const {DEFAULT_CONTROLS}=await load('flight/controlSettings');
  const {freeGlide}=await load('flight/surfaceGlide');

  async function trial(world,path,offset,interval,reference,recorder,boost=false){
    world.resetMotion();
    let state=createFlightState(world.getDefaultSpawn()),glide=freeGlide();
    const input={...NEUTRAL_INPUT};
    let minimum=Infinity,closest=0,swept=null,peak=state.speed;
    await world.prime();
    for(let tick=0;tick<1080;tick++){
      if(reference)compare(state.position,reference.positions[tick]);
      if(tick>=68&&(tick-68)%interval===0){
        input.boost=boost;
        const look=Math.max(36,state.speed*.6);
        const z=200-Math.round(200-state.position.z+look);
        const [a,b]=path(z),u=Math.min(1,Math.max(0,(39-z)/119));
        const x=a+offset*u*u*(3-2*u)-state.position.x,y=b+10-state.position.y;
        const steer=(e,c,k)=>{
          const residual=e-c*Math.abs(c)*k/10.4;
          return residual>.008?1:residual<-.008?-1:0;
        };
        input.pitch=steer(Math.atan2(y,Math.hypot(look,x))-state.attitude.pitch,state.control.pitch,1.18);
        input.yaw=steer(-Math.atan2(x,look)-state.attitude.yaw,state.control.yaw,.56);
      }
      if(tick%60===0)world.updateCoverage(state.position,state.velocity);
      if(!world.isCollisionCovered(state.position))await world.prime(state.position);
      const step=advancePackagedStream(frontierEngine,state,glide,input,{
        world,worldUp:world.root.up,bodyRadius:3.2,input,settings:DEFAULT_CONTROLS,flow:true,
      });
      assert.equal(step.status,'ready');
      const candidate=step.candidate.flight;
      peak=Math.max(peak,candidate.speed);
      if(!world.isCollisionCovered(candidate.position))await world.prime(candidate.position);
      assert(world.isCollisionCovered(candidate.position));
      world.stepMotion(1/120);
      const contact=resolveShield(state,candidate,world);
      if(!swept&&(world.adapter.sweepSphere(state.position,candidate.position,3.26)||
          world.sweepDynamic(state.position,candidate.position,3.26)))swept=tick+1;
      const nearest=world.queryNearest(candidate.position,90);
      if(nearest&&nearest.distance<minimum){minimum=nearest.distance;closest=tick+1}
      state=contact.flight;
      recorder?.step(state.position,contact.impact,state.attitude,
        contact.impact?{target:candidate.position,envelope:'shield'}:undefined);
      glide=step.candidate.state;
      if(contact.impact||state.position.z<=-232){
        if(reference){
          compare(state.position,reference.positions[tick+1]);
          assert.equal(contact.impact,reference.impacts.includes(tick+1));
          if(contact.impact)compare(candidate.position,reference.attempts[0].target);
        }
        return [offset,interval,tick+1,round(state.position.z),round(minimum),closest,
          contact.impact?tick+1:null,swept,...(controls?[round(peak)]:[])];
      }
    }
    throw Error('Incomplete approach');
  }

  const rows=[];
  for(const theme of ['snowmelt','estuary']){
    const bytes=await readFile(join(dir,theme+'-original-flight.json'));
    const input=createHash('sha256').update(bytes).digest('hex');
    const original=JSON.parse(bytes);
    const history=archive?await readFile(join(archive,theme+'-original-flight.json')):null;
    const previous=history&&createHash('sha256').update(history).digest('hex');
    assert.notEqual(input,previous);
    const records=history?[original,JSON.parse(history)]:[original];
    const {seed}=original;
    const settings=worldSettingsFromSearch('?theme='+tidalKey(theme)+'&gen=4&seed='+seed);
    const path=crossingPath(theme,seed);
    const calibration=[];
    const variants=[[42,4],[42,2],[42,6],[41.5,4],[41.75,4],[42.25,4],[42.5,4],[42.75,4]];
    if(calibrate){
      // Scale the *target* perturbation by distance flown in one physics
      // step. Derive it from the attempted motion before reading any test
      // outcomes. This scale does not estimate a real pilot's lateral error.
      const {TidalRun}=await load('game/tidalRun');
      const {tick,target:to}=original.attempts[0],from=original.positions[tick-1];
      const stepM=Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z);
      const world=new WorldStreamer(settings,{collisionRadius:2,maxLoadedChunks:41});
      try{
        await trial(world,path,42,4,original);
        for(const sign of [-1,1]){
          const recorder=new TidalRun(theme,seed,frontierEngine,world.getDefaultSpawn().position,original.opening);
          const offset=42+sign*stepM;
          const flight=await trial(world,path,offset,4,undefined,recorder);
          const log=recorder.diagnostic();
          const file=theme+(sign<0?'-left':'-right')+'-simulated-flight.json';
          const bytes=JSON.stringify(log);
          await writeFile(join(target,file),bytes,{flag:'wx'});
          records.push(log);
          calibration.push({file,sha256:createHash('sha256').update(bytes).digest('hex'),flight});
          variants.push([42+sign*2*stepM,4]);
        }
        for(const delta of [.5,.75])for(const interval of [2,6])variants.push([42+delta,interval]);
      }finally{world.dispose()}
    }
    const casesToCheck=calibrate?[[48,.35,1],[48,.50,1],[48,.12,3],[48,.35,3],[48,.50,3]]
      :history?[[0,0],[48,.35]]:[[0,0],[0,.12],[0,.35],[48,.12],[48,.35],[48,.5]];
    let preserved;
    if(controls){
      const {fitTidalSamples}=await load('world/tidalSamples');
      preserved=fitTidalSamples(records,'preserve');
      console.log('selected by surface contacts',theme,preserved);
      assert.equal(typeof preserved,'object');
      casesToCheck.unshift([0,0,1]);
      for(const row of casesToCheck)row.push(true);
      casesToCheck.push([48,preserved.margin,3,false,true],[48,preserved.margin,3,true,true]);
    }
    for(const [runout,margin,n=records.length,boost=false,preserve=false] of casesToCheck){
      const training=records.slice(0,n);
      const design=margin&&repairTidalFlights(training,ChunkedWorldAdapter,{runout,margin});
      if(design){
        assert.equal(design.status,'REPAIRED');
        assert.equal(design.checked,training.reduce((n,t)=>n+t.positions.length-1+t.attempts.length,0));
        assert.equal(design.forecast?.checked??0,training.reduce((n,t)=>n+runout*t.attempts.length,0));
      }
      const repair=design?design.repair:undefined;
      if(preserve)assert.deepEqual(repair,preserved.repair);
      const world=new WorldStreamer({...settings,repair},{collisionRadius:2,maxLoadedChunks:41});
      const flights=[];
      try{
        const cases=boost?[[42,4],[42.5,4],[42.75,4]]:runout?variants:[[42,4]];
        for(const [offset,interval] of cases){
          const result=await trial(world,path,offset,interval,!repair&&!boost?original:undefined,undefined,boost);
          flights.push(result);
        }
      }finally{world.dispose()}
      console.log(theme,runout,margin,flights[0]);
      const supports=runout?inspectBank(repair):undefined;
      if(calibrate&&design)console.log('fit',n,repair.edits,'clear',flights.filter(f=>!f[6]&&!f[7]).length,'of',flights.length,
        'same contacts',supports.unchanged);
      if(preserve)assert(supports.unchanged);
      rows.push({theme,seed,input,runout,margin,edits:repair?.edits??[],
        ...(controls?{boostStartTick:boost?68:null,preserve}:{}),
        ...(calibrate&&design?{calibration:n===1?[]:calibration,observed:design.checked,
          projected:design.forecast.checked,costM2:design.objective}:{}),
        ...(design&&history?{previous,observed:design.checked,projected:design.forecast.checked}:{}),
        ...(runout?{supports}:{}),flights});
    }
  }
  await writeFile(out,JSON.stringify({hz:120,renderer:false,companions:0,maximumReferenceErrorM,
    columns:['targetOffsetM','controlTicks','ticks','endZ','leastAttemptedEndpointM','closestTick','shieldTick','continuousShieldTick',
      ...(controls?['peakSpeedMps']:[])],
    rows},null,2).replace(/\[\n\s+(-?[\d.]+(?:,\n\s+(?:-?[\d.]+|null)){7,8})\n\s*\]/g,
      (_,values)=>'['+values.replaceAll(/\n\s*/g,' ')+']')+'\n',{flag:'wx'});
}finally{await server.close()}
