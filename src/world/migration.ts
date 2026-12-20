import { karstHeights } from '#v2w-stream';
import type { Vec3 } from '../core/math';
import { hashNumbers, hashString } from './deterministic';
import { geography, type RouteWorld } from './spatialTopology';
import { forgeLaneOffset, forgeLanes } from './procedural/forgeAirspace';
import { dragonspineFloor } from './dragonspineTerrain';
import { valueNoise } from './terrain';
import { cityDistrictAt } from './cityDistricts';
import { junctionRow } from './kinetic/recipe';
import { CHUNK_SIZE } from './worldConfig';

export const skies = Object.keys(geography) as RouteWorld[];
export type Habitat = 0 | 1 | 2;
export type Branch = 'climb' | 'turn';
export interface Roost {
  world: RouteWorld;
  seed: number;
  habitat: Habitat;
  east: number;
  south: number;
  climb: RouteWorld;
  turn: RouteWorld;
}

// Classify the surface the pilot skimmed, not the camera or the centre of a
// render tile. A low passage and its roof can be different habitats.
export function habitatAt(world: RouteWorld, seed: number, p: Vec3): Habitat {
  const {x,y,z}=p;
  switch(world){
    case 'city': {
      const d=cityDistrictAt(seed,x,z);
      return y<55 ? 0 : y>175 || d.gardens>d.towers+.27 ? 2 : 1;
    }
    case 'kinetic-city': {
      const row=Math.floor(z/CHUNK_SIZE);
      return y<50 ? 0 : row===junctionRow(seed,Math.floor(row/4)) ? 1 : 2;
    }
    case 'worldforge':
      return y>164 ? 2 : forgeLaneOffset(x,z,forgeLanes(seed))<54 ? 0 : 1;
    case 'dragonspine':
      return y>355 ? 2 : dragonspineFloor(x,z,seed)<-100 && y<-82 ? 0 : 1;
    case 'luminous-subterra': {
      const {surface,vault}=karstHeights(seed)(x,z);
      return y<vault-30 ? 0 : y<surface-5 ? 1 : 2;
    }
    case 'celestial-archipelago': return y<-218 ? 0 : y<55 ? 1 : 2;
    case 'silk-expanse': return y<-310 ? 0 : y<82 ? 1 : 2;
    case 'vertical-core': return y<-30 ? 0 : y<112 ? 1 : 2;
    case 'verdant-abyss': return Math.abs(z+40)>610 || Math.abs(x)>325 ? 2 : y<65 ? 0 : 1;
  }
}

// Each region distributes the six destinations outside its two departure
// sails across three habitats. Keep this permutation fixed during a flight
// figure, even if the aircraft crosses a watershed partway through it.
export function roostAt(world: RouteWorld, seed: number, point: Vec3): Roost {
  const habitat=habitatAt(world,seed,point);
  const {x,z}=point;
  const cell=(v:number,offset:number)=>Math.floor(v/1320+.5+.34*(offset-.5));
  const east=cell(x,valueNoise(seed,x/920,z/735));
  const south=cell(z,valueNoise(seed^0x9141,x/760,z/890));
  const [a,b]=geography[world].routes;
  const routes=skies.filter(other=>other!==world && other!==a && other!==b);
  const key=hashNumbers(seed,hashString(world),east,south);
  for(let i=routes.length-1;i>0;i--){
    const j=hashNumbers(key,i)%(i+1);
    [routes[i],routes[j]]=[routes[j],routes[i]];
  }
  return {world,seed,habitat,east,south,climb:routes[habitat*2],turn:routes[habitat*2+1]};
}
