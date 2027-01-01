import type { TidalRepair } from '#v2w-mnemosyne/repair-tile';
import type {Vec3} from '../core/math';
import type { Atlas } from '#v2w-mnemosyne/memory';
import type {Tidal,Coast} from './integration';
import type {SurveyRequest} from './surveyPacket';
import {CHUNK_SIZE as size} from './worldConfig';
import type {PackedGeometry} from './packedGeometry';

export interface SurveyReply extends SurveyRequest {packet:PackedGeometry}

// Predict one edge on each axis. Include the intervening rows and the diagonal
// corner so crossing the axes in either order produces the same visible set.
export function predictRim(x:number,z:number,dx:number,dz:number,r:number){
  const cells=new Map<string,[number,number]>();
  const next=(i:number,j:number)=>cells.set(i+':'+j,[i,j]);
  for(let d=-r;d<=r;d++){
    if(dz)next(x+d,z+dz*(r+1));
    if(dx)next(x+dx*(r+1),z+d);
  }
  if(dx&&dz)next(x+dx*(r+1),z+dz*(r+1));
  return cells;
}

// Packets are CPU arrays only. One outstanding job, up to 23 prefetched
// packets at radius five, no collision ownership or change to visible tiles.
export class TidalSurvey {
  private worker?:Worker;
  private plan='';
  private needed=new Map<string,[number,number]>();
  private ready=new Map<string,PackedGeometry>();
  private pending?:string;
  private bytes=0;
  private static readonly budget=16*1024*1024;
  constructor(private readonly theme:Tidal|Coast,private readonly seed:number,private readonly radius:number,
    create:()=>Worker=()=>new Worker(new URL('./survey.worker.ts',import.meta.url),{type:'module'}),
    private readonly atlas?:Atlas,private readonly repair?:TidalRepair){
    try{
      this.worker=create();
      this.worker.onmessage=({data}:MessageEvent<SurveyReply>)=>{
        if(!this.worker)return;
        if(!data||JSON.stringify(data.repair)!==JSON.stringify(this.repair)||data.theme!==theme||data.seed!==seed||data.x+':'+data.z!==this.pending||!data.packet){
          this.dispose();
          return;
        }
        const key=this.pending;
        this.pending=undefined;
        if(this.needed.has(key)){
          const n=this.cost(data.packet);
          if(this.bytes+n<=TidalSurvey.budget){this.ready.set(key,data.packet);this.bytes+=n;}
          this.needed.delete(key);
        }
        this.pump();
      };
      this.worker.onerror=this.worker.onmessageerror=()=>this.dispose();
    }catch{this.dispose()}
  }
  private cost(p:PackedGeometry){
    return p.attributes.reduce((s,a)=>s+a.array.byteLength,p.index?.byteLength??0);
  }
  private pump(){
    if(!this.worker||this.pending)return;
    const job=this.needed.entries().next().value;
    if(!job)return;
    const [key,[x,z]]=job;
    this.pending=key;
    try{this.worker.postMessage({theme:this.theme,seed:this.seed,x,z,...(this.repair&&{repair:this.repair}),...(this.atlas&&{atlas:this.atlas})})}
    catch{this.dispose()}
  }
  anticipate(p:Vec3,v:Vec3){
    if(!this.worker)return;
    const x=Math.floor(p.x/size),z=Math.floor(p.z/size);
    const side=(at:number,c:number,speed:number)=>
      Math.sign(Math.floor((at+speed*1.65)/size)-c);
    const dx=side(p.x,x,v.x),dz=side(p.z,z,v.z);
    const plan=x+':'+z+':'+dx+':'+dz;
    if(this.plan===plan)return;
    this.plan=plan;
    this.needed=predictRim(x,z,dx,dz,this.radius);
    for(const key of this.ready.keys()){
      if(this.needed.has(key))this.needed.delete(key);
      else this.take(key);
    }
    this.pump();
  }
  take(key:string){
    const packet=this.ready.get(key);
    if(packet){
      this.bytes-=this.cost(packet);
      this.ready.delete(key);
    }
    return packet;
  }
  dispose(){
    this.worker?.terminate();
    this.worker=undefined;
    this.ready.clear();
    this.needed.clear();
    this.pending=undefined;
    this.bytes=0;
  }
}
