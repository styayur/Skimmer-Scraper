import { Vector3 } from 'three';
import type { Vec3 } from '../core/math';
import type { FlightInput, FlightState } from './flightModel';
import type { SurfaceProvider } from '../world/worldTypes';

export type FlowWorld = SurfaceProvider & {routeHint?(position:Vec3,forward:Vec3):Vec3|undefined};
export interface FlowChoice {
  turn: number;
  score: number;
  clearSeconds: number;
  support: number;
  exit: Vec3;
}

const vec=(p:Vec3)=>new Vector3().copy(p);

/** Compare curved continuations in the local tangent plane. Scores are advisory.
 * The contact solver still sweeps each committed step against live geometry. */
export function chooseFlow(world:FlowWorld,flight:FlightState,normal:Vec3,heading:Vec3,
  input:FlightInput,radius:number,lastTurn=0,begin=0):FlowChoice|null {
  const n=vec(normal).normalize(), forward=vec(heading).projectOnPlane(n).normalize();
  if(forward.lengthSq()<.99 || flight.speed<1)return null;
  const hint=world.routeHint?.(flight.position,forward);
  const preferred=hint?vec(hint).sub(flight.position).normalize():forward;
  const intent=Math.max(-1,Math.min(1,input.roll+input.yaw));
  const limit=Math.min(1.18,96/flight.speed);
  const step=Math.min(.15,10/flight.speed);
  let winner:FlowChoice|null=null,straight:FlowChoice|null=null;
  for(const turn of [0,.46*limit,-.46*limit,limit,-limit]){
    const point=vec(flight.position);
    const dir=forward.clone(), up=n.clone();
    let coverage=0, safety=0, depth=0, curvature=0, prior=0;
    for(let i=0;i<8;i++){
      const a=begin+i*step,b=a+step;
      const rate=turn*(i<4?1:.28);
      const next=point.clone().addScaledVector(dir.clone().applyAxisAngle(up,rate*step*.5),flight.speed*step);
      const margin=radius+.25+Math.abs(rate)*flight.speed*step*step/8;
      // A conservative swept sphere also encloses half the chord length.
      // Subdivide the long look-ahead or a clear 6 m standoff rejects itself.
      const slices=Math.ceil(next.distanceTo(point)/3);
      let clear=true, from=point;
      for(let k=1;k<=slices;k++){
        const to=point.clone().lerp(next,k/slices);
        if(!world.isGlideVolumeCovered?.(from.clone().lerp(to,.5),margin+from.distanceTo(to)*.5) ||
          !world.glideChordClear?.(from,to,margin,a+step*(k-1)/slices,a+step*k/slices)){
          clear=false;break;
        }
        from=to;
      }
      if(!clear)break;
      const hit=world.queryGlideAhead?.(next,13,b);
      const solid=world.queryNearest(next,9);
      safety+=Math.min(1,Math.max(0,((solid?.distance??9)-radius)/2.5));
      dir.applyAxisAngle(up,rate*step);
      if(hit?.contact){
        const frame=vec(hit.contact.normal);
        const alignment=up.dot(frame);
        if(alignment>.72){
          const quality=Math.max(0,1-Math.abs(hit.distance-6)*.16);
          coverage+=quality*(prior>.35?1.16:1);
          prior=quality;
          curvature+=1-alignment;
          // Advance the probe with the curved surface instead of extrapolating
          // the first tangent through the bank on the next few samples.
          next.addScaledVector(frame,Math.max(-1.25,Math.min(1.25,6-hit.distance)));
          up.lerp(frame,.85).normalize();
          dir.projectOnPlane(up).normalize();
        }else prior=0;
      }else prior=0;
      depth++;
      point.copy(next);
    }
    if(depth<2)continue;
    const bearing=point.clone().sub(flight.position).normalize();
    const retention=Math.max(0,1-Math.abs(turn)*flight.speed/170);
    const score=depth*2.1+safety*.68+coverage*1.32+retention*.62-curvature*2
      +bearing.dot(preferred)*(hint?6:1.4)+intent*turn*4-Math.abs(lastTurn-turn)*.85-Math.abs(turn)*1.3
      +(depth===8?2:0);
    const choice={turn,score,clearSeconds:depth*step,support:coverage,exit:point};
    if(turn===0)straight=choice;
    if(!winner||score>winner.score+1e-6)winner=choice;
  }
  // Preserve a connected deck when the longer branch only gains open air.
  // Stick input overrides this bias and the pilot retains direct yaw control.
  if(straight && winner && Math.abs(intent)<.2 && straight.support>=4 &&
    (straight.score+2.4>=winner.score || straight.support>=winner.support-.5))return straight;
  return winner;
}
