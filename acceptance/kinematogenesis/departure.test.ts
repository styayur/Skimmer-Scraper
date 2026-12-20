// Copy into tests/unit in the frozen host, alongside the package being measured.
// The historical Lab comparator continues to target the unmodified alpha.
import { it, expect } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Vector3 } from 'three';
import { analyzeWorldScene } from '../../src/world/imports/sceneAnalyzer';
import { defaultWorldImportOptions as options } from '../../src/world/imports/worldManifest';
import { ImportedWorldAdapter } from '../../src/world/imports/importedWorldAdapter';
import { DEFAULT_CONTROLS as settings, shapeInput } from '../../src/flight/controlSettings';
import { createFlightState, FLIGHT, NEUTRAL_INPUT } from '../../src/flight/flightModel';
import {resolveShield,flightWouldCollide} from '../../src/game/shield';
import * as kernel from '#jielliuq-rigid';

it('checks the original 2.300 s safe exit and adjacent oblique approaches on the installed package',async()=>{
  const file=(name:string)=>join(process.env.JIELLIUQ_96!,name);
  const bytes=readFileSync(file('issue96.glb'));
  const id=createHash('sha256').update(bytes).digest('hex');
  expect(id).toBe('74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075');
  const expected=JSON.parse(readFileSync(file('issue96-schedule-2-candidate-samples.json'),'utf8'));
  const report=[];
  const runs=[66,62,70].flatMap(speed=>[-.45,-.4,-.425,-.475,-.5].map(yaw=>({speed,yaw,release:276})));
  // Preserve the original fifteen runs before the independent interventions.
  for(const {speed,yaw,release} of [...runs,{speed:66,yaw:-.45,release:160},{speed:66,yaw:-.45,release:null}]) {
    const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
    const world=new ImportedWorldAdapter({id,options} as ConstructorParameters<typeof ImportedWorldAdapter>[0],analyzeWorldScene(scene,options),[scene]);
    try {
      const ctx={world,settings,bodyRadius:3.2,worldUp:new Vector3(0,1,0)};
      const dt=FLIGHT.fixedDt;
      let flight=createFlightState({position:expected.trace[0].position,yaw:Math.PI,speed});
      let collisions=0,shields=0,lastSupported=0,releasePhase='';
      let glide=kernel.freeGlide(),firstFlight=0,minClearance=Infinity;
      const changes=[],stations=[];
      let captured=false,lost=false,atRelease='',blocked=0,phaseDeltas=0,maxError=0;
      for(let i=0;i<399;i++) {
        const input=shapeInput({...NEUTRAL_INPUT,yaw:i<30?yaw:0},settings,true);
        const before=glide.phase;
        if(i===release)releasePhase=before;
        if(i===30 || i===release) glide=kernel.requestSurface(glide,i===30?'capture':'release');
        const next=kernel.advanceMotion(flight,glide,input,ctx).candidate;
        if(!world.glideChordClear(flight.position,next.flight.position,3.2,0,dt)) blocked++;
        if(flightWouldCollide(flight,next.flight,world))collisions++;
        if(resolveShield(flight,next.flight,world).impact)shields++;
        const mid=new Vector3().copy(flight.position).lerp(next.flight.position,.5);
        const d=world.queryNearest(mid,100)?.distance??100;
        minClearance=Math.min(minClearance,d-3.2-mid.distanceTo(next.flight.position));
        glide=next.state;flight=next.flight;
        if(glide.phase==='GLIDING'){captured=true;lastSupported=i+1;}
        if(captured && (glide.phase==='REACQUIRE'||glide.phase==='RECOVERY')) lost=true;
        if(glide.phase!==before) changes.push([i+1,glide.phase]);
        if(i+1===276) atRelease=glide.phase;
        if(!firstFlight && captured && glide.phase==='FLIGHT') firstFlight=i+1;
        if(i%6===0) stations.push({tick:i+1,phase:glide.phase,depth:glide.planningDepth,turn:glide.turnRate,
          p:flight.position,point:glide.contactPoint,speed:flight.speed,distance:d});
        const sample=expected.trace.find((s:{tick:number})=>s.tick===i+1);
        if(sample) {
          maxError=Math.max(maxError,new Vector3().copy(flight.position).distanceTo(sample.position));
          if(sample.phase!==glide.phase) phaseDeltas++;
        }
      }
      report.push({id,speed,yaw,source:kernel.SOURCE,requestedCapture:30,requestedRelease:release,releasePhase,lastSupported,atRelease,firstFlight,changes,
        blocked,minClearance,collisions,shields,captured,lost,phaseDeltas,maxError,stations});
    } finally {world.dispose();}
  }
  writeFileSync(process.env.JIELLIUQ_96_OUT!,JSON.stringify(report,null,2));
  for(const row of report) {
    expect(row.shields).toBe(0);
    expect(row.collisions).toBe(0);
    expect(row.blocked).toBe(0);
    expect(row.minClearance).toBeGreaterThan(0);
    expect(row.captured).toBe(true);
    expect(row.atRelease).toBe('FLIGHT');
    expect(row.firstFlight).toBeGreaterThan(0);
    expect(row.firstFlight).toBeLessThanOrEqual(276);
  }
  expect(report[0].releasePhase).toBe('FLIGHT');
  expect(report[15].releasePhase).toBe('GLIDING');
  expect(report[15].firstFlight).toBeGreaterThan(160);
  expect(report[16].lost).toBe(true);
  expect(report[16].lastSupported).toBeLessThan(276);
  expect(report[0].atRelease).toBe('FLIGHT');
  expect(report[0].firstFlight).toBeGreaterThan(0);
  expect(report[0].firstFlight).toBeLessThanOrEqual(276);
});
