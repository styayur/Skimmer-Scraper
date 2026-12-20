import { karstHeights } from '#v2w-stream';
import type { Vec3 } from '../core/math';
import { valleyAxis, VALLEY_SPACING } from './dragonspineTerrain';
import { forgeLaneOffset, forgeLanes } from './procedural/forgeAirspace';
import type { WorldSettings } from './worldConfig';
import type { District } from './hybrid/districts';

export type RouteWorld = Exclude<NonNullable<WorldSettings['theme']>,import('../world/integration').Integrated> | District['key'] | 'city';
type Profile = { routes:[RouteWorld,RouteWorld]; layers:[string,string,string] };

export const geography = {
  city:{routes:['kinetic-city','worldforge'],layers:['avenue','canopy','inversion']},
  'kinetic-city':{routes:['silk-expanse','dragonspine'],layers:['viaduct','interchange','spire']},
  worldforge:{routes:['dragonspine','city'],layers:['bore','saddle','mesa']},
  dragonspine:{routes:['worldforge','celestial-archipelago'],layers:['gorge','watershed','summit']},
  'celestial-archipelago':{routes:['vertical-core','silk-expanse'],layers:['keel','causeway','orchard']},
  'silk-expanse':{routes:['luminous-subterra','kinetic-city'],layers:['return','warp','weft']},
  'luminous-subterra':{routes:['verdant-abyss','dragonspine'],layers:['gallery','well','karst']},
  'vertical-core':{routes:['city','verdant-abyss'],layers:['tideway','arcade','crown']},
  'verdant-abyss':{routes:['worldforge','celestial-archipelago'],layers:['river','rift','uplands']},
} as const satisfies Record<RouteWorld,Profile>;

export type FlightLayer = typeof geography[RouteWorld]['layers'][number];

/** Evaluate in absolute metres, also after a floating-origin rebase. A field
 * describes the space occupied by a pilot. It never moves the aircraft. */
export function topology(world:RouteWorld,seed:number){
  const karst=karstHeights(seed),plan=forgeLanes(seed);
  function limits(x:number,z:number):[number,number]{
    switch(world){
      case 'city':return [85,395];
      case 'kinetic-city':return [70,126];
      case 'luminous-subterra':{
        const p=karst(x,z);
        return [p.vault-14,p.surface+8];
      }
      case 'dragonspine':{
        const offset=Math.abs(x-valleyAxis(z,seed,Math.round(x/VALLEY_SPACING)));
        return [-60-Math.min(150,offset*.52),410];
      }
      case 'worldforge':{
        const offset=forgeLaneOffset(x,z,plan);
        return [70-Math.min(65,offset*.36),168+Math.min(120,offset*.39)];
      }
      case 'celestial-archipelago':return [49,212];
      case 'silk-expanse':return [28,169];
      case 'vertical-core':return [-30,135];
      case 'verdant-abyss':return [65,246+Math.min(78,Math.abs(x)*.4)];
    }
  }
  return (p:Vec3)=>{
    const [low,high]=limits(p.x,p.z);
    const t=Math.max(0,Math.min(1,(p.y-low)/(high-low)));
    const layer=geography[world].layers[p.y<low?0:p.y<high?1:2];
    return {layer,exposure:t*t*(3-2*t),low,high};
  };
}

/** Intersect a segment with a directed, elliptical aperture, even if one
 * fixed step crosses the entire opening. Return signed lateral displacement. */
export function crossAperture(from:Vec3,to:Vec3,center:Vec3,rx:number,ry:number){
  if(from.z<=center.z || to.z>center.z)return;
  const fraction=(from.z-center.z)/(from.z-to.z);
  const dx=from.x+(to.x-from.x)*fraction-center.x;
  const dy=from.y+(to.y-from.y)*fraction-center.y;
  if((dx/rx)**2+(dy/ry)**2<=1)return dx;
}
