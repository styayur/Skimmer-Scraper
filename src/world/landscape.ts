import { isCosmos, integrated, nameOf } from './integration';
import * as current from '#v2w-integration';
import { Color } from 'three';
import { karstHeights, tideway } from '#v2w-stream';
import { dragonspineFloor } from './dragonspineTerrain';
import { forgeFloor, forgeLanes } from './procedural/forgeAirspace';
import { terrainHeightAt } from './terrain';
import { CHUNK_SIZE as size, type WorldSettings } from './worldConfig';

export type Height = (x:number,z:number)=>number;
export interface Stratum { height:Height; low:Color; high:Color; datum:number; relief:number }
export function landscape(settings:WorldSettings):Stratum[] {
  if (isCosmos(settings.theme)) return [];
  const {seed}=settings;
  const modern=integrated(settings.theme);
  const theme=integrated(settings.theme)?nameOf(settings.theme):settings.theme;
  if (modern && (current.isGeo(theme) || theme==='luminous-subterra')) return [];
  const layer=(height:Height,low:number,high:number,datum:number,relief:number)=>
    ({height,low:new Color(low),high:new Color(high),datum,relief});
  if(theme==='luminous-subterra'){
    const sample=karstHeights(seed);
    return [
      layer((x,z)=>sample(x,z).bed,0x20374d,0x427272,-46,72),
      layer((x,z)=>sample(x,z).vault,0x302e49,0x49566b,248,68),
      layer((x,z)=>sample(x,z).surface,0x4b7970,0xb9a577,305,120),
    ];
  }
  if(theme==='celestial-archipelago'||theme==='silk-expanse'){
    const silk=theme==='silk-expanse';
    const {height,level}=(modern ? current.tideway : tideway)(theme,seed);
    return [silk?layer(height,0x38305e,0xc98273,level,223):layer(height,0x1f516d,0x91d1a7,level,225)];
  }
  if(theme==='dragonspine')return [layer((x,z)=>dragonspineFloor(x,z,seed),0x466367,0xabc3a5,-100,770)];
  if(theme==='worldforge'){
    const plan=forgeLanes(seed);
    return [layer((x,z)=>forgeFloor(x,z,plan),0x73999a,0xb4967a,0,295)];
  }
  return [layer((x,z)=>terrainHeightAt(x,z,settings),0x495562,0x4e6269,-5,10)];
}

// The same mesh is appended to collision and render packets in open-sky worlds.
// At distance retain every boundary sample even when the interior is simplified.
export function terrainGrid(layers:Stratum[],cx:number,cz:number,divisions:number) {
  const positions:number[]=[], colors:number[]=[];
  const tint=new Color(),step=size/divisions;
  for(const {height,low,high,datum,relief} of layers){
    const grid:number[]=[];
    for(let j=0;j<=divisions;j++)for(let i=0;i<=divisions;i++)
      grid.push(height(cx*size+i*step,cz*size+j*step));
    const emit=(k:number)=>{
      const y=grid[k];
      positions.push((k%(divisions+1))*step,y,Math.floor(k/(divisions+1))*step);
      tint.lerpColors(low,high,Math.min(1,Math.max(0,(y-datum)/relief)));
      colors.push(tint.r,tint.g,tint.b);
    };
    for(let j=0;j<divisions;j++)for(let i=0;i<divisions;i++){
      const a=j*(divisions+1)+i,b=a+divisions+1;
      emit(a);emit(b);emit(a+1);emit(b);emit(b+1);emit(a+1);
    }
  }
  return {positions,colors};
}
