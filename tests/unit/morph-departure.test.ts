import { expect,it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Vector3 } from 'three';
import { analyzeWorldScene } from '../../src/world/imports/sceneAnalyzer';
import { defaultWorldImportOptions as options } from '../../src/world/imports/worldManifest';
import { ImportedWorldAdapter } from '../../src/world/imports/importedWorldAdapter';
import { DEFAULT_CONTROLS as settings, shapeInput } from '../../src/flight/controlSettings';
import { createFlightState, stepFlight, FLIGHT, NEUTRAL_INPUT } from '../../src/flight/flightModel';
import { freeGlide,glideRange,needsGlideContact,stepGlide,toggleGlide } from '../../src/flight/surfaceGlide';

// Keep this imported geometry on the actual fallback engine. Two LB edges,
// including the late toggle after support loss, match the historic input.
it('returns player control by tick 276 on the original #96 oblique approach',async()=>{
  const bytes=readFileSync('tests/fixtures/morph-96.glb');
  const id=createHash('sha256').update(bytes).digest('hex');
  expect(id).toBe('74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075');
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  const world=new ImportedWorldAdapter({id,options} as ConstructorParameters<typeof ImportedWorldAdapter>[0],analyzeWorldScene(scene,options),[scene]);
  const ctx={world,settings,bodyRadius:3.2,worldUp:new Vector3(0,1,0)};
  try {
    const dt=FLIGHT.fixedDt;
    let flight=createFlightState({position:{x:8.754900932312012,y:28,z:-217.75},yaw:Math.PI,speed:66});
    let glide=freeGlide(),firstFlight=0,min=Infinity,captured=false;
    for(let i=0;i<399;i++) {
      const input=shapeInput({...NEUTRAL_INPUT,yaw:i<30?-.45:0},settings,true);
      if(i===30 || i===276) glide=toggleGlide(glide);
      const hit=!glide.trajectory && needsGlideContact(glide) ? world.queryGlide(flight.position,glideRange) : null;
      const free=stepFlight(flight,input,dt,settings);
      const step=stepGlide(glide,flight,free,hit,dt,{...ctx,input});
      const p=new Vector3().copy(flight.position).lerp(step.flight.position,.5);
      min=Math.min(min,(world.queryNearest(p,100)?.distance??100)-3.2-p.distanceTo(step.flight.position));
      expect(world.glideChordClear(flight.position,step.flight.position,3.2,0,dt)).toBe(true);
      flight=step.flight; glide=step.state;
      if(glide.phase==='GLIDING')captured=true;
      if(captured&&!firstFlight&&glide.phase==='FLIGHT')firstFlight=i+1;
    }
    console.log({firstFlight,min,phase:glide.phase});
    expect(min).toBeGreaterThan(0);
    expect(firstFlight).toBeGreaterThan(0);
    expect(firstFlight).toBeLessThanOrEqual(276);
  } finally {world.dispose();}
});
