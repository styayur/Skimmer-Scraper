import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from 'three';
import { valueNoise } from '../terrain';
import type { District } from './districts';

function step(x:number){
  const t=Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
}

/** Continue each finite scene in its own coordinate frame. The city sits on
 * two outcrops with an open tidal race between them. Beyond the river mouth
 * the two canyon walls descend into the same drainage basin as the falls. */
export function basinHeight(key:District['key'],seed:number,x:number,z:number){
  const fold=valueNoise(seed,x/480,z/420);
  const detail=valueNoise(seed+67,x/108,z/130);
  const stone=fold*214+detail*41;
  if(key==='vertical-core'){
    const channel=Math.abs(x-31*Math.sin(z/145));
    const coast=step((channel-57)/130);
    const pier=step((Math.abs(x)-49)/40)*step((163-Math.abs(x))/41)*step((210-Math.abs(z))/83);
    const banks=-196+detail*18+coast*(stone-60);
    return Math.max(banks,-205+154*pier);
  }
  const along=Math.abs(z+40);
  const delta=step((along-540)/260);
  const river=Math.abs(x-delta*142*Math.sin(z/265));
  const shelf=step((river-115)/150);
  const foot=-21+detail*6+shelf*(54+stone*.58);
  return foot+delta*(step((river-42)/194)*(stone+82)-62+18*fold);
}

// Read the sealed upper folds from the verified collision scene. Extend
// each profile into a foothill outside the canyon, then merge into the
// lower catchment. The interior of the original river corridor stays clear.
function readScarp(source:Group|undefined,side:string){
  const mesh=source?.getObjectByName('fold-'+side+'-11');
  if(!(mesh instanceof Mesh))return;
  const pos=mesh.geometry.getAttribute('position');
  const samples=new Map<number,number>();
  for(let i=0;i<pos.count;i++){
    const z=pos.getZ(i);
    samples.set(z,Math.max(pos.getY(i),samples.get(z)??-Infinity));
  }
  const sections=Array.from(samples.keys()).sort((a,b)=>a-b);
  const lo=sections[0],hi=sections.at(-1)!;
  return (x:number,z:number,bed:number)=>{
    const d=Math.max(0,lo-z,z-hi);
    if(d>416)return bed;
    const f=(sections.length-1)*Math.min(1,Math.max(0,(z-lo)/(hi-lo)));
    const i=Math.floor(f),a=samples.get(sections[i])!,b=samples.get(sections[i+1])??a;
    const shoulder=(a+(b-a)*(f-i))*.91;
    const run=Math.abs(x)-245;
    const depth=valueNoise(773,x/124,z/158);
    const apron=step((d+25)/70);
    const spread=step((run+108+(side==='east'?94:102)*apron)/(110-31*apron));
    const toe=1-step((run-27)/(173+231*depth));
    const weight=spread*toe*(1-step(d/(225+185*depth)));
    return bed+Math.max(0,shoulder-bed)*weight;
  };
}

export function districtBasin(key:District['key'],seed:number,source?:Group){
  const canyon=key==='verdant-abyss';
  const west=canyon?readScarp(source,'west'):undefined;
  const east=canyon?readScarp(source,'east'):undefined;
  // Finer sampling at the district edge. Outer rings increase in spacing
  // without terminating at the edge of the authored GLB.
  const half=Array.from({length:47},(_,i)=>i*16);
  half.push(776,808,848,900,968,1050,1160,1300,1480,1700,2020,2460,3070,4100,
    5530,7800,11300,18000,31000,60000,125000,280000,1e6,1e7);
  const axis=[...half.slice(1).reverse().map(x=>-x),...half];
  const p:number[]=[],c:number[]=[],indices:number[]=[];
  const low=new Color(canyon?0x204d58:0x293c52);
  const bank=new Color(canyon?0x487a69:0x625369);
  const crest=new Color(canyon?0x9fcb71:0xba896a);
  const tint=new Color();
  const n=axis.length;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=axis[i],z=axis[j],base=basinHeight(key,seed,x,z);
    const y=(x<0?west:east)?.(x,z,base)??base;
    const bed=canyon?-22:-190;
    tint.lerpColors(low,bank,step((y-bed)/77)).lerp(crest,step((y-bed-100)/242));
    p.push(x,y,z); c.push(tint.r,tint.g,tint.b);
    if(i&&j){
      const a=j*n+i;
      indices.push(a-n-1,a-1,a-n,a-1,a,a-n);
    }
  }
  const g=new BufferGeometry().setIndex(indices)
    .setAttribute('position',new Float32BufferAttribute(p,3))
    .setAttribute('color',new Float32BufferAttribute(c,3));
  g.computeVertexNormals();
  g.computeBoundingBox();
  const mesh=new Mesh(g,new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness:.92}));
  mesh.name=key+'-watershed';
  mesh.receiveShadow=true;
  return mesh;
}
