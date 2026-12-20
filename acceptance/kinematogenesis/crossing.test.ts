import {it,expect} from 'vitest';
import {BoxGeometry,Matrix4,Vector3} from 'three';
import {createRigidWorld,createRealtimeRuntime} from '#jielliuq-rigid';
import {DEFAULT_CONTROLS} from '../../src/flight/controlSettings';
import {createFlightState,NEUTRAL_INPUT,stepFlight} from '../../src/flight/flightModel';
import {resolveShield,flightWouldCollide} from '../../src/game/shield';
import {UnifiedSurfaceQuery} from '../../src/world/unifiedSurfaceQuery';
import {ChunkedWorldAdapter} from '../../src/world/chunkedWorldAdapter';

// Vary one factor at a time. The neutral route keeps its original integral
// ticks, aircraft, carrier drift, precision profile and shield checks.
const cases=[
  ['original',68,0,0,32,0],
  ['slower',64,0,0,32,0],['faster',72,0,0,32,0],
  ['left',68,-1,0,32,0],['right',68,1,0,32,0],
  ['oblique-left',68,0,.04,32,0],['oblique-right',68,0,-.04,32,0],
  ['crossing-slow',68,0,0,30,0],['crossing-fast',68,0,0,34,0],
  ['pulse-left',68,0,0,32,.15],['pulse-right',68,0,0,32,-.15],
] as const;

it.each(cases)('executes the occupied crossing with shield checks (%s)',async(name,speed,x,yaw,drift,pulse)=>{
  // 3.20 m is the original hull. The game reserves 0.06 m more for
  // the shield. Keep the hull-only result visible alongside the host case.
  for(const radius of [3.2,3.26]){
    await crossing(name,speed,x,yaw,drift,pulse,radius);
  }
});

async function crossing(name:string,speed:number,x:number,yaw:number,drift:number,pulse:number,radius:number){
  const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
  const dt=1/120;
  const parts=[
    {id:'carrier',revision:1,origin:v(0,-.5,-40),linear:v(8),geometry:new BoxGeometry(26,1,200)},
    {id:'crossing',revision:1,origin:v(-18,6,-52),linear:v(drift),geometry:new BoxGeometry(10,22,12),obstacle:true}
  ];
  const world=await createRigidWorld(parts);
  const host=new UnifiedSurfaceQuery(new ChunkedWorldAdapter());
  const matrix=(b:typeof parts[number],t:number)=>new Matrix4().makeTranslation(b.origin.clone().addScaledVector(b.linear,t));
  for(const b of parts){
    host.dynamic.add(b.id,'lease',b.geometry,matrix(b,-dt),true);
    host.dynamic.setTransform(b.id,matrix(b,0),dt);
  }
  let flight=createFlightState({position:v(x,6),yaw,speed});
  flight.velocity.x+=8;
  const pilot=createRealtimeRuntime(world,flight,{radius});
  let avoided=0,peak=0,gap=Infinity,shields=0,collisions=0;
  for(let tick=0;tick<192;tick++){
    const input=pulse&&tick>=20&&tick<44?{...NEUTRAL_INPUT,yaw:pulse}:NEUTRAL_INPUT;
    const free=stepFlight(flight,input,dt,{...DEFAULT_CONTROLS,profile:'precision'});
    const accel=v().subVectors(free.velocity,flight.velocity).multiplyScalar(120).clampLength(0,159.9);
    const out=pilot.step({tick,acceleration:{x:accel.x,y:accel.y,z:accel.z},...(!tick?{capture:'carrier'}:{})});
    expect(out.ok, JSON.stringify({name,tick,reason:out.reason,avoided,gap,shields,collisions})).toBe(true);
    if(out.risk)avoided++;
    const {position,velocity}=out.state;
    const next={...free,position,velocity,speed:v().copy(velocity).length(),
      attitude:{...free.attitude,yaw:Math.atan2(-velocity.x,-velocity.z),pitch:Math.atan2(velocity.y,Math.hypot(velocity.x,velocity.z))}};
    peak=Math.max(peak,v().copy(velocity).distanceTo(flight.velocity)*120);
    for(const b of parts)host.dynamic.setTransform(b.id,matrix(b,(tick+1)*dt),dt);
    if(flightWouldCollide(flight,next,host))collisions++;
    if(resolveShield(flight,next,host).impact)shields++;
    let lo=0,hi=10;
    for(let j=0;j<16;j++){
      const r=(lo+hi)/2;
      if(world.sweep(flight.position,position,r,tick/120,(tick+1)/120))hi=r;else lo=r;
    }
    gap=Math.min(gap,lo-3.2);
    flight=next;
  }
  host.dynamic.dispose();
  console.log(JSON.stringify({name,radius,speed,x,yaw,drift,pulse,ticks:192,avoided,peak,gap,collisions,shields,end:flight.position}));
  if(name==='original'&&radius===3.2){
    expect(avoided).toBe(11);
    expect(gap).toBeGreaterThanOrEqual(.073315);
  }
  expect(avoided).toBeGreaterThan(0);
  expect(flight.position.z).toBeLessThan(-65);
  expect(collisions).toBe(0);
  if(name==='left'&&radius===3.2){
    expect(shields).toBe(2);
    expect(gap).toBeLessThan(.06);
  }else expect(shields).toBe(0);
  if(radius===3.26)expect(gap).toBeGreaterThan(.06);
  expect(gap).toBeGreaterThan(0);
  expect(peak).toBeLessThanOrEqual(160.00001);
}
