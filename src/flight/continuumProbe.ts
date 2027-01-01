import { createAdaptiveSearch, type MotionGeometry } from '#jielliuq-dynamis';
import type { FlightState } from './flightModel';
import type { Vec3 } from '../core/math';
import type { WorldStreamer } from '../world/worldStreamer';

type LocalWorld = Pick<WorldStreamer,'collisionRevision'|'isGlideVolumeCovered'|'glideChordClear'>;

/** A bounded, local point-mass prediction for an optional sighting. The
 * controller never receives these accelerations. Keep coordinates relative
 * to the pilot so a long flight cannot exhaust the SDK's absolute bounds. */
export function sighting(world:LocalWorld, state:FlightState, aim:Vec3) {
  const p=state.position;
  const absolute=(q:Vec3)=>({x:p.x+q.x,y:p.y+q.y,z:p.z+q.z});
  const probe: MotionGeometry={
    get revision() {return String(world.collisionRevision)},
    distance:()=>null,
    sweep(a,b,r,first,last) {
      const center=absolute({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2});
      const reach=r+Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/2;
      if(!world.isGlideVolumeCovered(center,reach))return 'UNKNOWN';
      // An enclosing ball may overlap a near miss. Reject this suggestion
      // without reporting a collision to either scoring or the director.
      return world.glideChordClear(absolute(a),absolute(b),r,first/120,last/120)?'CLEAR':'UNKNOWN';
    }
  };
  // The ships translate at angular rate <= .065 rad/s with a 127 m throw
  // and heave .105 sin(1.28 t). Their acceleration is bounded by .564 m/s².
  // Extrapolating the previous 120 Hz chord costs at most .564/240 m/s.
  const plan=createAdaptiveSearch(probe,{
    tick:0,ticks:120,position:{x:0,y:0,z:0},velocity:state.velocity,
    target:{x:aim.x-p.x,y:aim.y-p.y,z:aim.z-p.z},budget:4,allowBrake:false,
    maxAcceleration:24,radius:3.26,positionError:.18,velocityError:.01,accelerationError:.6,
  }).step(48);
  return plan.reason==='CLEAR' ? absolute(plan.trajectory.at(-1)!) : null;
}
