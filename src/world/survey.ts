import { generateOutlook, karstHeights, tideway } from '#v2w-stream';
import type { Vec3 } from '../core/math';
import { visitCityLots } from './cityLots';
import { dragonspineFloor, valleyAxis, VALLEY_SPACING } from './dragonspineTerrain';
import { basinHeight } from './hybrid/basin';
import { boundarySocket, junctionRow } from './kinetic/recipe';
import { forgeFloor, forgeLanes } from './procedural/forgeAirspace';
import { CHUNK_SIZE as size, type WorldSettings } from './worldConfig';
import type { RouteWorld } from './spatialTopology';

export type Survey={height:(x:number,z:number)=>number;mark:Vec3;lots?:number[][]};
export type PilotChart={world:RouteWorld;settings:WorldSettings;position:Vec3;yaw:number;revision:(x:number,z:number)=>number};

// On-demand, north up. Reuse the terrain, lot, socket and packet functions
// without activating a tile, consuming an ephemeral revision or touching a BVH.
export function survey({world,settings,position:p,revision}:PilotChart):Survey {
  const {seed}=settings;
  const cx=Math.floor(p.x/size),cz=Math.floor(p.z/size);
  switch(world){
    case 'city':{
      const lots:number[][]=[];
      let mark={x:cx*size,y:24,z:cz*size};
      for(let j=cz-5;j<=cz+5;j++)for(let i=cx-8;i<=cx+8;i++){
        visitCityLots(settings,i,j,revision(i,j),(x,z,w,d,y)=>{
          lots.push([x,z,w,d,y]);
          if(y>mark.y && Math.abs(x-p.x)<1050 && Math.abs(z-p.z)<610)mark={x,y,z};
        });
      }
      return {height:()=>0,lots,mark};
    }
    case 'kinetic-city':{
      const band=Math.floor(cz/4);
      const row=[band,band-1,band+1].map(b=>junctionRow(seed,b))
        .sort((a,b)=>Math.abs(a-cz)-Math.abs(b-cz))[0];
      const mark=boundarySocket(seed,'W',cx+1,row);
      const height=(x:number,z:number)=>{
        const col=Math.floor(x/size),r=Math.floor(z/size);
        const a=boundarySocket(seed,'N',col,r),b=boundarySocket(seed,'N',col,r+1);
        const across=junctionRow(seed,Math.floor(r/4))===r;
        const lane=Math.abs(x-(a.x+(b.x-a.x)*(z/size-r)));
        return lane<21 || (across&&Math.abs(z-(r+.5)*size)<23)?88:0;
      };
      return {height,mark};
    }
    case 'worldforge':{
      const plan=forgeLanes(seed);
      let x=Math.round(p.x/plan.spacing)*plan.spacing,z=0;
      const row=Math.round(p.z/plan.crossings);
      for(let i=0;i<4;i++){
        z=row*plan.crossings-90*Math.sin(x/570+plan.phase);
        x=Math.round(p.x/plan.spacing)*plan.spacing+plan.bend*(Math.sin((z-120)/480+plan.phase)-Math.sin(plan.phase));
      }
      const height=(u:number,v:number)=>forgeFloor(u,v,plan);
      return {height,mark:{x,z,y:height(x,z)+18}};
    }
    case 'dragonspine':{
      const z=Math.round((p.z+230)/880)*880-230;
      const x=valleyAxis(z,seed,Math.round(p.x/VALLEY_SPACING));
      const height=(u:number,v:number)=>dragonspineFloor(u,v,seed);
      return {height,mark:{x,z,y:height(x,z)+55}};
    }
    case 'vertical-core':
    case 'verdant-abyss':{
      const height=(x:number,z:number)=>basinHeight(world,seed,x,z);
      const z=world==='vertical-core'?0:-820;
      const x=world==='vertical-core'?0:142*Math.sin(z/265);
      return {height,mark:{x,z,y:height(x,z)+55}};
    }
    case 'luminous-subterra':{
      const karst=karstHeights(seed);
      const height=(x:number,z:number)=>karst(x,z).surface;
      for(const [a,b] of offsets){
        const tile=generateOutlook(world,seed,cx+a,cz+b);
        const mouth=tile.hints.find(h=>h.position.y>290);
        if(mouth)return {height,mark:mouth.position};
      }
      return {height,mark:{x:110,y:height(110,-330),z:-330}};
    }
    case 'silk-expanse':
    case 'celestial-archipelago':{
      const {height}=tideway(world,seed);
      const silk=world==='silk-expanse';
      for(const [a,b] of offsets){
        if((silk?cz+b:cx+a)%4)continue;
        const tile=generateOutlook(world,seed,cx+a,cz+b);
        const mouth=tile.hints.find(h=>h.position.y<-325);
        if(mouth)return {height,mark:mouth.position};
      }
      const first=generateOutlook(world,seed,silk?-3:0,silk?0:-3);
      return {height,mark:first.hints.find(h=>h.position.y<-325)!.position};
    }
  }
}

const offsets=Array.from({length:81},(_,i)=>[i%9-4,Math.floor(i/9)-4])
  .sort(([a,b],[c,d])=>a*a+b*b-c*c-d*d);
