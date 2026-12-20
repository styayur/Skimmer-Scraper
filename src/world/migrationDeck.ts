import {Box3,DoubleSide,Group,Mesh,MeshStandardMaterial,Vector3} from 'three';
import {createRealtimeRuntime,readRigidExchange,VERSION,SOURCE} from '#jielliuq-rigid';
import {ImportedWorldAdapter} from './imports/importedWorldAdapter';
import {defaultWorldImportOptions} from './imports/worldManifest';
import type {AnalyzedWorldScene} from './imports/sceneAnalyzer';
import type {FlightState} from '../flight/flightModel';
import type {GlideState} from '../flight/surfaceGlide';
import type {Vec3} from '../core/math';
import type {SurfaceQuery} from './worldTypes';
import data from './migration.json?raw';

type Installed=Awaited<ReturnType<typeof readRigidExchange>>;
const digest='6b3e02cad4c75ad27aa2a83a0c1585df65f1bc04789d846d089696250a992a60';
const vec=(p:Vec3)=>new Vector3().copy(p);
export async function loadMigrationDeck(){
  const bytes=new TextEncoder().encode(data);
  const installed=await readRigidExchange(bytes);
  if(installed.identity.digest!==digest||VERSION!=='0.7.0-dev.2'||
    SOURCE!=='0036ec4be8277ef30a056a2832aea13af0c44670beab44bf4229931d7ca9532e')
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

export class MigrationDeck extends ImportedWorldAdapter {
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
  override getDynamicSnapshot(){
    return this.meshes.children.map(m=>({id:m.name,type:'rigid',position:{...m.position},yaw:m.rotation.y}));
  }
  private sample(x:Vec3,range:number,seconds=0,all=true):SurfaceQuery|null{
    if(!this.isCollisionCovered(x)||range<=0)return null;
    const c=this.installed.world.nearby(x,this.tick/120+seconds,range,all)[0];
    return c?{surfaceId:c.id,chunkId:c.id,distance:c.distance,point:c.point,
      contact:{velocity:c.velocity,normal:c.normal,localPoint:c.local,triangle:c.triangle,geometryId:c.id+'/'+c.revision}}:null;
  }
  override queryNearest(p:Vec3,r:number){return this.sample(p,r);}
  override queryProximity(p:Vec3,r:number){return this.sample(p,r);}
  override queryGlideAhead(p:Vec3,r:number,t:number,all=false){return this.sample(p,r,t,all);}
  override glideChordClear(a:Vec3,b:Vec3,r:number,t:number,u:number){
    return u>t&&!this.installed.world.sweep(a,b,r,this.tick/120+t,this.tick/120+u);
  }
  override sweepDynamic(a:Vec3,b:Vec3,r:number){
    if(!this.tick)return null;
    const h=this.installed.world.sweep(a,b,r,(this.tick-1)/120,this.tick/120);
    if(!h)return null;
    const fraction=Math.max(0,Math.min(1,h.estimate*120-this.tick+1));
    const hit=this.sample(vec(a).lerp(b,fraction),100,h.estimate-this.tick/120);
    return hit?{fraction,hit,velocity:hit.contact!.velocity}:null;
  }
  fly(prev:FlightState,free:FlightState,requested:boolean){
    if(this.tick>=this.installed.identity.validUntil-120)return null;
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
