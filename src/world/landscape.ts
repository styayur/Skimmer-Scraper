import { Color } from 'three';
import { karstHeights } from 'v2w-stream';
import { dragonspineFloor } from './dragonspineTerrain';
import { forgeFloor, forgeLanes } from './procedural/forgeAirspace';
import { terrainHeightAt, valueNoise } from './terrain';
import { CHUNK_SIZE as size, type WorldSettings } from './worldConfig';

export type Height = (x:number,z:number)=>number;
export interface Stratum { height:Height; low:Color; high:Color; datum:number; relief:number }
export function landscape(settings:WorldSettings):Stratum[] {
  const {seed,theme}=settings;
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
    const bed=(x:number,z:number)=>{
      const fold=valueNoise(seed,x/580,z/540), ripple=valueNoise(seed+73,x/175,z/157);
      const axis=silk ? x+160*Math.sin(z/390) : z+112*Math.sin(x/270);
      // Exposed reefs alternate with low tidal channels. Even the deepest
      // helical return and the longest island keel clear the highest saddle.
      const ridge=Math.sin(axis/144+fold*3)**2;
      return (silk?-505:-403)+36*ripple+ridge*(39+80*fold);
    };
    return [silk?layer(bed,0x393557,0xa97776,-480,102):layer(bed,0x265374,0x8dc8aa,-390,110)];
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
