import {Box3,DoubleSide,Group,Mesh,MeshStandardMaterial,Vector3} from 'three';
import {createRealtimeRuntime,readRigidExchange,VERSION,SOURCE} from '#jielliuq-rigid';
import {ImportedWorldAdapter} from './imports/importedWorldAdapter';
import {defaultWorldImportOptions} from './imports/worldManifest';
import type {AnalyzedWorldScene} from './imports/sceneAnalyzer';
import type {FlightInput,FlightState} from '../flight/flightModel';
import type {GlideState} from '../flight/surfaceGlide';
import type {Vec3} from '../core/math';
import type {SurfaceQuery} from './worldTypes';
import data from './migration.json?raw';

type Installed=Awaited<ReturnType<typeof readRigidExchange>>;
const digest='705b2cf52ab2dfc0c37f551abbe9aaa63c7262496ddbc106fec0682c6c9a22c9';
const vec=(p:Vec3)=>new Vector3().copy(p);
export async function loadMigrationDeck(){
  const bytes=new TextEncoder().encode(data);
  const installed=await readRigidExchange(bytes);
  if(installed.identity.digest!==digest||VERSION!=='0.7.0'||
    SOURCE!=='b115482756a571bd9aba412c862fcc5686e96726690babcaec1f1cd702f1f715')
    throw Error('Migration Deck identity mismatch');
  const root=new Group();
  for(const visual of installed.visuals){
    const mesh=new Mesh(visual.geometry,new MeshStandardMaterial({
      color:visual.obstacle?0xff7954:visual.id==='study-deck'?0x58b8ad:0xe7ad94,side:DoubleSide}));
    mesh.name=visual.id;
    root.add(mesh);
  }
  const doc=JSON.parse(data);
  const triangles=installed.visuals.reduce((n,m)=>n+m.geometry.index!.count/3,0);
  const collisionTriangles=installed.visuals.reduce((n,m)=>n+doc.resources[m.id+'/hull'].indices.length/3,0);
  const stats={nodes:root.children.length,triangles,collisionTriangles,materials:root.children.length,textures:0,meshRoles:[]};
  const scene:AnalyzedWorldScene={...stats,root,surfaces:null,obstacles:null,dynamic:[],bounds:new Box3().setFromObject(root)};
  const deck=new MigrationDeck(installed,scene,bytes.length);
  deck.resetMotion();
  return deck;
}

type Frame={input:FlightInput;requested:boolean;result:string};
const slot='skimmer-scraper.migration-deck.flight.v1';
const maxTicks=60*120;

// Save only shaped inputs and comparison data. Restoring never assigns stored
// positions, shield counters, or scores to the live game.
export class DeckFlight {
  private log:Frame[]=[];
  private replay?:Frame[];
  private identity='';
  reset(configuration:unknown){
    this.log=[];this.replay=undefined;
    this.identity=JSON.stringify([1,digest,VERSION,SOURCE,120,3.26,116,configuration]);
  }
  invalidate(){
    this.log=[];this.replay=undefined;this.identity='';
  }
  save(storage:Storage){
    if(!this.log.length||this.replay||this.log.length>maxTicks)throw Error('No flight');
    storage.setItem(slot,JSON.stringify({identity:this.identity,frames:this.log}));
  }
  read(storage:Storage){
    const text=storage.getItem(slot);
    if(!text||text.length>4_000_000)throw Error('No recording');
    const {identity,frames}=JSON.parse(text);
    if(!this.identity||identity!==this.identity||!Array.isArray(frames)||!frames.length||frames.length>maxTicks)
      throw Error('Incompatible flight');
    for(const {input,requested,result} of frames){
      if(![input.yaw,input.roll,input.pitch].every(x=>Number.isFinite(x)&&Math.abs(x)<=1)||
        typeof input.boost!=='boolean'||typeof requested!=='boolean'||typeof result!=='string')
        throw Error('Invalid input');
    }
    return {identity,frames:frames as Frame[]};
  }
  play(record:ReturnType<DeckFlight['read']>){
    if(record.identity!==this.identity||this.log.length)throw Error('Start from spawn');
    this.replay=record.frames;
  }
  get command(){return this.replay?.[this.log.length]}
  commit(input:FlightInput,requested:boolean,flight:FlightState,glide:GlideState,impacts:number){
    if(!this.identity)return 'unavailable';
    const {position:p,velocity:v}=flight;
    const result=JSON.stringify([p.x,p.y,p.z,v.x,v.y,v.z,glide.phase,glide.surfaceId,impacts]);
    if(this.command&&this.command.result!==result){this.replay=undefined;return 'mismatch'}
    const {yaw,pitch,roll,boost}=input;
    this.log.push({input:{yaw,pitch,roll,boost},requested,result});
    if(this.log.length===this.replay?.length){this.replay=undefined;return 'verified'}
    return this.replay?'playing':'recording';
  }
}

export class MigrationDeck extends ImportedWorldAdapter {
  readonly tape=new DeckFlight();
  private tick=0;
  private pilot!:ReturnType<typeof createRealtimeRuntime>;
  private armed=false;
  private requested=false;
  private meshes:Group;
  constructor(private installed:Installed,scene:AnalyzedWorldScene,bytes:number){
    const {nodes,triangles,collisionTriangles,materials,textures,meshRoles}=scene;
    super({id:digest,name:'Migration Deck · 迁移平台',bytes,options:defaultWorldImportOptions,
      nodes,triangles,collisionTriangles,materials,textures,meshRoles,texturePixels:0,animations:[],
      bounds:scene.bounds.getSize(new Vector3())},scene,[scene.root],undefined,true);
    this.meshes=scene.root;
  }
  override getDefaultSpawn(){
    return {position:{...this.installed.spawn.position},yaw:Math.PI,pitch:0,speed:68};
  }
  private start(spawn:Pick<FlightState,'position'|'velocity'>){
    // Reserve the shield's extra 6 cm on top of the stock 3.2 m hull.
    this.pilot=createRealtimeRuntime(this.installed.world,spawn,{radius:3.26,maxSpeed:116},this.tick);
  }
  override resetMotion(){
    this.tick=0;this.requested=false;this.armed=false;
    this.start(this.installed.spawn);this.draw();
  }
  private draw(){
    for(const mesh of this.meshes.children){
      const pose=this.installed.world.pose(mesh.name,this.tick/120);
      mesh.visible=!!pose;
      if(pose){mesh.position.copy(pose.origin);mesh.quaternion.copy(pose.quaternion);}
    }
    this.meshes.updateMatrixWorld(true);
  }
  override stepMotion(dt:number){
    if(dt!==1/120)throw Error('Migration Deck clock');
    this.tick++;this.draw();
  }
  override dispose(){
    super.dispose();
    // The group is also retained outside the scene root for pose updates.
    this.meshes.clear();
    this.tape.invalidate();
  }
  override isCollisionCovered(p:Vec3){
    return this.tick<this.installed.identity.validUntil&&super.isCollisionCovered(p);
  }
  override getDynamicSnapshot(){
    return this.meshes.children.map(m=>({id:m.name,type:'rigid',position:{...m.position},yaw:m.rotation.y}));
  }
  private sample(x:Vec3,range:number,seconds=0,all=true):SurfaceQuery|null{
    const time=this.tick/120+seconds;
    if(!this.isGlideVolumeCovered(x,range)||range<=0||!(time>=0&&time<this.installed.identity.validUntil/120))return null;
    const c=this.installed.world.nearby(x,time,range,all)[0];
    return c?{surfaceId:c.id,chunkId:c.id,distance:c.distance,point:c.point,
      contact:{velocity:c.velocity,normal:c.normal,localPoint:c.local,triangle:c.triangle,geometryId:c.id+'/'+c.revision}}:null;
  }
  override queryNearest(p:Vec3,r:number){return this.sample(p,r);}
  override queryProximity(p:Vec3,r:number){return this.sample(p,r);}
  override queryGlideAhead(p:Vec3,r:number,t:number,all=false){return this.sample(p,r,t,all);}
  override glideChordClear(a:Vec3,b:Vec3,r:number,t:number,u:number){
    const start=this.tick/120+t,end=this.tick/120+u;
    return this.isGlideVolumeCovered(a,r)&&this.isGlideVolumeCovered(b,r)&&r>0&&r<=100&&
      start>=0&&end<this.installed.identity.validUntil/120&&end-start>=1e-9&&end-start<=1&&
      !this.installed.world.sweep(a,b,r,start,end);
  }
  override sweepDynamic(a:Vec3,b:Vec3,r:number){
    if(!this.tick||!this.isCollisionCovered(a)||!this.isCollisionCovered(b))return null;
    const h=this.installed.world.sweep(a,b,r,(this.tick-1)/120,this.tick/120);
    if(!h)return null;
    const fraction=Math.max(0,Math.min(1,h.estimate*120-this.tick+1));
    const hit=this.sample(vec(a).lerp(b,fraction),100,h.estimate-this.tick/120);
    return hit?{fraction,hit,velocity:hit.contact!.velocity}:null;
  }
  fly(prev:FlightState,free:FlightState,requested:boolean){
    if(!this.isCollisionCovered(prev.position)||this.tick>=this.installed.identity.validUntil-120)return null;
    const before=this.pilot.observe().state;
    if(vec(prev.position).distanceTo(before.position)>1e-6||vec(prev.velocity).distanceTo(before.velocity)>1e-6)
      this.start(prev);
    if(requested!==this.requested)this.armed=requested;
    const release=this.requested&&!requested;
    this.requested=requested;
    const capture=this.armed?this.queryGlide(prev.position,9)?.surfaceId:undefined;
    const a=vec(free.velocity).sub(prev.velocity).multiplyScalar(120).clampLength(0,159.99);
    const out=this.pilot.step({tick:this.tick,autoTransfer:requested,capture,release,acceleration:{x:a.x,y:a.y,z:a.z}});
    if(!out.ok)return null;
    if(out.state.contact)this.armed=false;
    const {contact:c,position,velocity,phase}=out.state;
    const speed=vec(velocity).length();
    const flight={...free,position,velocity,speed,attitude:{...free.attitude,
      yaw:Math.atan2(-velocity.x,-velocity.z),pitch:Math.atan2(velocity.y,Math.hypot(velocity.x,velocity.z))}};
    const state:GlideState={phase:phase==='CAPTURING'?'ATTACHING':phase,time:free.elapsed,
      surfaceId:c?.id,normal:c?.normal,surfaceVelocity:c?.velocity,contactPoint:c?.point};
    return {state,flight,decision:out.reason};
  }
}
