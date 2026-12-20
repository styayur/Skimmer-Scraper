import {it,expect} from 'vitest';
import {BoxGeometry,Matrix4,Vector3} from 'three';
import {createRigidWorld,createRealtimeRuntime} from '#jielliuq-rigid';
import {DEFAULT_CONTROLS} from '../../src/flight/controlSettings';
import {createFlightState,NEUTRAL_INPUT,stepFlight} from '../../src/flight/flightModel';
import {resolveShield,flightWouldCollide} from '../../src/game/shield';
import {UnifiedSurfaceQuery} from '../../src/world/unifiedSurfaceQuery';
import {ChunkedWorldAdapter} from '../../src/world/chunkedWorldAdapter';

it('executes an alternative to the occupied neutral exit with real shield checks',async()=>{
  const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
  const dt=1/120;
  const parts=[
    {id:'carrier',revision:1,origin:v(0,-.5,-40),linear:v(8),geometry:new BoxGeometry(26,1,200)},
    {id:'crossing',revision:1,origin:v(-18,6,-52),linear:v(32),geometry:new BoxGeometry(10,22,12),obstacle:true}
  ];
  const world=await createRigidWorld(parts);
  const host=new UnifiedSurfaceQuery(new ChunkedWorldAdapter());
  const matrix=(b:typeof parts[number],t:number)=>new Matrix4().makeTranslation(b.origin.clone().addScaledVector(b.linear,t));
  for(const b of parts){
    host.dynamic.add(b.id,'lease',b.geometry,matrix(b,-dt),true);
    host.dynamic.setTransform(b.id,matrix(b,0),dt);
  }
  let flight=createFlightState({position:v(0,6),yaw:0,speed:68});
  flight.velocity.x=8;
  const pilot=createRealtimeRuntime(world,flight,{radius:3.2});
  let avoided=0,peak=0,gap=Infinity,shields=0,collisions=0;
  for(let tick=0;tick<192;tick++){
    const free=stepFlight(flight,NEUTRAL_INPUT,dt,{...DEFAULT_CONTROLS,profile:'precision'});
    const accel=v().subVectors(free.velocity,flight.velocity).multiplyScalar(120).clampLength(0,159.9);
    const out=pilot.step({tick,acceleration:{x:accel.x,y:accel.y,z:accel.z},...(!tick?{capture:'carrier'}:{})});
    expect(out.ok).toBe(true);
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
  console.log(JSON.stringify({avoided,peak,gap,collisions,shields,end:flight.position}));
  expect(avoided).toBeGreaterThan(0);
  expect(flight.position.z).toBeLessThan(-65);
  expect(shields+collisions).toBe(0);
  expect(gap).toBeGreaterThan(0);
  expect(peak).toBeLessThanOrEqual(160.00001);
});
