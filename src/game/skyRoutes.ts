import { integrated } from '../world/integration';
import { crossAperture, geography } from '../world/spatialTopology';
import type { Vec3 } from '../core/math';
import { resolveWorldSettings, GENERATOR_VERSION, type WorldSettings } from '../world/worldConfig';
import { valleyAxis } from '../world/dragonspineTerrain';

export type Destination = Crossing | 'vertical-core' | 'verdant-abyss';
export type Crossing = 'city'|Exclude<NonNullable<WorldSettings['theme']>,import('../world/integration').Integrated>;

/** The sails stand above the outbound canyon. Two sides lead to different skies. */
export function skyFork(spawn:Vec3,settings:WorldSettings,district?:'vertical-core'|'verdant-abyss') {
  const z=spawn.z-420;
  if (integrated(settings.theme)) throw Error('No scheduled migration for an external stream');
  const theme=district??settings.theme??'city';
  const x=theme==='dragonspine'?valleyAxis(z,settings.seed,0):spawn.x;
  const cave=theme==='luminous-subterra';
  const y=district ? spawn.y+154 : cave ? 145
    : theme==='silk-expanse'||theme==='celestial-archipelago' ? spawn.y+105
    : theme==='dragonspine'?126:theme==='worldforge'?218:theme==='kinetic-city'?292:367;
  return {x,y,z,rx:cave?59:109,ry:cave?26:80,destinations:geography[theme].routes};
}

export function enterFork(from:Vec3,to:Vec3,fork:ReturnType<typeof skyFork>):Destination|undefined {
  const dx=crossAperture(from,to,fork,fork.rx,fork.ry);
  return dx===undefined?undefined:fork.destinations[dx<0?0:1];
}

export function routedWorld(settings:WorldSettings,route:Crossing):WorldSettings {
  const next=settings.generatorVersion===GENERATOR_VERSION ? {...settings}
    : resolveWorldSettings({seed:settings.seedText, mode:settings.mode});
  delete next.theme;
  delete next.repair;
  delete next.atlas;
  delete next.generatedPassages;
  delete next.dragonSpans;
  if(route!=='city')next.theme=route;
  if(route==='dragonspine')next.dragonSpans=true;
  return next;
}
