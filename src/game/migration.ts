import { distance, type Vec3 } from '../core/math';
import type { FlightState } from '../flight/flightModel';
import { roostAt, type Roost, type Branch } from '../world/migration';
import type { RouteWorld } from '../world/spatialTopology';
import type { SurfaceQuery } from '../world/worldTypes';
import { SURFACE_RANGE } from './runRules';

export const skimLength=150, climbHeight=60, turnAngle=55, figureLength=760;
export type Discovery = Roost & { branch:Branch; point:Vec3 };
export const trailKey = (entry:Discovery)=>[entry.world,entry.habitat,entry.branch].join('.');

/** Read only accepted, collision-covered steps. Distances are measured in
 * world metres. Neither a render-origin shift nor a buffered step earns credit. */
export class Migration {
  private skim=0;
  private rest=0;
  private remaining=0;
  private startY=0;
  private heading=0;
  private height=0;
  private turn=0;
  private origin?:Vec3;
  private flock?:Roost;
  private found?:Discovery;
  private requested=false;

  reset(rest=0) {
    this.rest=rest;
    this.skim=this.height=this.turn=this.remaining=0;
    this.requested=false;
    this.flock=this.found=this.origin=undefined;
  }
  snapshot(){
    return {skim:this.skim, remaining:this.remaining, height:this.height, turn:this.turn,
      flock:this.flock && {...this.flock}, branch:this.found?.branch,
      destination:this.found?.[this.found.branch]};
  }
  request(){
    if(!this.found)return false;
    this.requested=true;
    return true;
  }
  step(world:RouteWorld,seed:number,from:Vec3,next:FlightState,hit:SurfaceQuery|null,impact:boolean) {
    const p=next.position;
    const ds=distance(from,p);
    if(impact){this.reset(85);return;}
    if(!ds)return;
    if(this.rest>0){this.rest-=ds;return;}
    if(this.requested && this.found){
      const destination=this.found[this.found.branch];
      this.reset();
      return {destination};
    }
    const close=hit && hit.distance<=SURFACE_RANGE;
    const {x,z}=next.velocity;
    if(!this.flock){
      this.skim=Math.max(0,this.skim+ds*(close?1:-2));
      if(this.skim<skimLength || !close)return;
      this.skim=skimLength;
      this.flock=roostAt(world,seed,hit.point);
      this.origin={...p};
      this.startY=p.y;
      this.heading=Math.atan2(x,z);
      this.remaining=figureLength;
      return {gathered:true};
    }
    this.remaining-=ds;
    if(this.remaining<=0){this.reset(185);return;}
    if(this.found)return;
    this.height=Math.max(0,p.y-this.startY);
    const delta=Math.atan2(x,z)-this.heading;
    this.turn=Math.hypot(x,z)>18 ? Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))*180/Math.PI : 0;
    const branch=this.height>=climbHeight ? 'climb' : close && this.turn>=turnAngle ? 'turn' : undefined;
    if(branch){
      this.found={...this.flock,branch,point:this.origin!};
      this.remaining=850;
      return {discovery:this.found};
    }
  }
}
