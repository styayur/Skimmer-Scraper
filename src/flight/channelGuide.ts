import { planSurfaceRoute } from '#jielliuq-geodesia';
import { clamp, distance } from '../core/math';
import type { ControlSettings } from './controlSettings';
import { FLIGHT, type FlightInput, type FlightState } from './flightModel';

type Path = (z:number)=>[number,number,number];
const spacing=10;
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));

function prepare(path:Path,block:number,planner:typeof planSurfaceRoute,speed:number) {
  // The producer lofts the deck at 10 m stations. Include a full approach
  // and braking interval on both sides of the block being flown.
  const start=block*110+550;
  const knots=Array.from({length:120},(_,i)=>{
    const [x,y,z]=path(start-i*spacing);
    return {position:{x,y,z},normal:{x:0,y:1,z:0}};
  });
  const metres=new Float64Array(knots.length);
  for(let i=1;i<knots.length;i++)
    metres[i]=metres[i-1]+distance(knots[i-1].position,knots[i].position);
  const plan=planner(knots,{
    cruiseSpeed:Math.max(FLIGHT.minSpeed,Math.min(FLIGHT.boostSpeed,speed)),maxNormalAcceleration:5.8,maxAngularSpeed:.16,
    acceleration:9,braking:12,jerk:82,snap:720,maxNormalJerk:10,
  });
  return {block,plan,station(z:number){
    const f=(start-z)/spacing, i=Math.floor(f);
    return metres[i]+(metres[i+1]-metres[i])*(f-i);
  }};
}

// Guidance is an optional input source. It has no access to motion state
// mutation, time, object lifetimes or the collision gate.
export class ChannelGuide {
  private cache?:ReturnType<typeof prepare>;
  constructor(private readonly path:Path,private readonly planner=planSurfaceRoute,
    private readonly speed:number=FLIGHT.boostSpeed){}

  canJoin({position,velocity,attitude,speed}:FlightState) {
    const [x,y]=this.path(position.z);
    return velocity.z < -.96*speed && Math.abs(attitude.pitch)<.12 && Math.abs(attitude.roll)<.25 &&
      Math.hypot(position.x-x,position.y-y)<10 && position.y>y-3;
  }

  propose(flight:FlightState, manual:FlightInput, controls:ControlSettings) {
    if (manual.pitch || manual.roll || manual.yaw || !this.canJoin(flight)) return;
    const {speed,attitude,position}=flight;
    const block=Math.floor(position.z/110);
    if(this.cache?.block!==block)this.cache=prepare(this.path,block,this.planner,this.speed);
    const {plan,station}=this.cache;
    const s=station(position.z);
    const here=plan.at(s);
    const lookahead=clamp(.59*speed/(1+2.5*speed*here.curvature),19,58);
    const next=plan.at(s+lookahead);
    const dx=next.position.x-position.x,dy=next.position.y-position.y,dz=next.position.z-position.z;
    // A circular arc through the target needs angular speed 2v sin(error)/L.
    // Turn in the horizontal and vertical planes. Use horizontal speed in
    // the first plane, so climbing doesn't inadvertently tighten the turn.
    const horizontal=Math.hypot(dx,dz);
    const yawRate=2*speed*Math.cos(attitude.pitch)*Math.sin(Math.atan2(-dx,-dz)-attitude.yaw)/horizontal;
    const pitchRate=2*speed*Math.sin(Math.atan2(dy,horizontal)-attitude.pitch)/Math.hypot(horizontal,dy);
    const precision=controls.profile==='precision';
    const coordinate=!precision||controls.autoCoordinate;
    const cruiseSpeed=Math.min(FLIGHT.cruiseSpeed,here.speed);
    const gain=precision?clamp(cruiseSpeed/speed,.72,1.05):1;
    const bankGain=FLIGHT.bankTurnRate*clamp(speed/cruiseSpeed,.45,1.35);
    // Bank into the planned bend, not the momentary lateral correction.
    // Subtract the bank contribution before commanding the rudder. This is
    // important when the user chooses uncoordinated precision controls.
    const tangentTurn=wrap(Math.atan2(-next.forward.x,-next.forward.z)-
      Math.atan2(-here.forward.x,-here.forward.z))*speed/lookahead;
    const roll=coordinate?Math.asin(clamp(.8*tangentTurn/bankGain,-.27,.27)):0;
    const bank=coordinate?Math.sin(attitude.roll)*bankGain:0;
    const input={
      boost:manual.boost,
      yaw:clamp((yawRate-bank)/(gain*FLIGHT.yawRate),-1,1),
      pitch:clamp(pitchRate/(gain*FLIGHT.pitchRate),-1,1),
      roll:clamp(4*wrap(roll-attitude.roll)/(gain*FLIGHT.rollRate),-1,1),
    };
    // Solve dv/dt = response * (command - g * forward.y - v) for the
    // target throttle. Lead the braking envelope by one response time, but
    // do not accelerate through a lower limit immediately beyond the bend.
    const feedforward=here.speed+here.acceleration/FLIGHT.speedResponse+FLIGHT.gravityAlongNose*here.forward.y;
    const cap=clamp(Math.min(here.speed,feedforward,plan.at(s+speed/FLIGHT.speedResponse).speed),
      FLIGHT.minSpeed,FLIGHT.boostSpeed);
    return {input,settings:{...controls,boostSpeed:cap,cruiseSpeed:Math.min(cruiseSpeed,cap)},cap};
  }
}
