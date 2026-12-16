import type { Vec3 } from '../core/math';
import { resolveWorldSettings, GENERATOR_VERSION, type WorldSettings } from '../world/worldConfig';
import { valleyAxis } from '../world/dragonspineTerrain';

export type Destination = Crossing | 'vertical-core' | 'verdant-abyss';
export type Crossing = 'city'|NonNullable<WorldSettings['theme']>;

/** The sails stand above the outbound canyon. Two sides lead to different skies. */
export function skyFork(spawn:Vec3,settings:WorldSettings,district?:'vertical-core'|'verdant-abyss') {
  const z=spawn.z-420;
  const theme=district??settings.theme??'city';
  const x=theme==='dragonspine'?valleyAxis(z,settings.seed,0):spawn.x;
  const cave=theme==='luminous-subterra';
  const y=district ? spawn.y+154 : cave ? 145
    : theme==='silk-expanse'||theme==='celestial-archipelago' ? spawn.y+105
    : theme==='dragonspine'?126:theme==='worldforge'?218:theme==='kinetic-city'?292:367;
  const routes:Record<Destination,[Destination,Destination]>={
    city:['kinetic-city','worldforge'],
    'kinetic-city':['silk-expanse','dragonspine'],
    worldforge:['dragonspine','city'],
    dragonspine:['worldforge','celestial-archipelago'],
    'celestial-archipelago':['vertical-core','silk-expanse'],
    'silk-expanse':['luminous-subterra','kinetic-city'],
    'luminous-subterra':['verdant-abyss','dragonspine'],
    'vertical-core':['city','verdant-abyss'],
    'verdant-abyss':['worldforge','celestial-archipelago'],
  };
  return {x,y,z,rx:cave?59:109,ry:cave?26:80,destinations:routes[theme]};
}

export function enterFork(from:Vec3,to:Vec3,fork:ReturnType<typeof skyFork>):Destination|undefined {
  if(from.z<=fork.z||to.z>fork.z)return;
  const f=(from.z-fork.z)/(from.z-to.z);
  const dx=from.x+(to.x-from.x)*f-fork.x;
  const dy=from.y+(to.y-from.y)*f-fork.y;
  if((dx/fork.rx)**2+(dy/fork.ry)**2>1)return;
  return fork.destinations[dx<0?0:1];
}

export function routedWorld(settings:WorldSettings,route:Crossing):WorldSettings {
  const next=settings.generatorVersion===GENERATOR_VERSION ? {...settings}
    : resolveWorldSettings({seed:settings.seedText, mode:settings.mode});
  delete next.theme;
  delete next.generatedPassages;
  delete next.dragonSpans;
  if(route!=='city')next.theme=route;
  if(route==='dragonspine')next.dragonSpans=true;
  return next;
}
