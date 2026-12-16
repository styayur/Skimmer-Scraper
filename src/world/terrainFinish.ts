import { Color, Vector3, type BufferGeometry } from 'three';

/** Sample normals in world space so both owners of a seam get the same
 * tangent and strata. The authored collision vertices stay untouched. */
export function finishBedrock(g:BufferGeometry,count:number,ox:number,oz:number,
  sample:(x:number,z:number)=>number,alpine:boolean){
  const p=g.getAttribute('position'),color=g.getAttribute('color'),normal=g.getAttribute('normal');
  const grass=new Color(alpine?0x70a790:0x73999a);
  const rock=new Color(alpine?0x354958:0x394c63);
  const mineral=new Color(alpine?0xc5986f:0xd5a275);
  const peak=new Color(alpine?0xe6ede4:0xc2b19c);
  const cache=new Map<number,number>(), n=new Vector3(),tint=new Color();
  for(let i=0;i<count;i++){
    const x=p.getX(i)+ox,z=p.getZ(i)+oz,y=p.getY(i);
    const key=p.getX(i)*1024+p.getZ(i);
    const j=cache.get(key);
    if(j!==undefined){
      normal.setXYZ(i,normal.getX(j),normal.getY(j),normal.getZ(j));
      color.setXYZ(i,color.getX(j),color.getY(j),color.getZ(j));
      continue;
    }
    cache.set(key,i);
    n.set(sample(x-6,z)-sample(x+6,z),12,sample(x,z-6)-sample(x,z+6)).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
    const band=Math.sin(y*.061+1.4*Math.sin(x*.009+z*.014)+.4*Math.sin(z*.044));
    const streak=Math.max(0,band)**4;
    tint.copy(rock).lerp(mineral,.12+.48*streak)
      .lerp(grass,Math.max(0,n.y-.56)*2.1)
      .lerp(peak,Math.min(1,Math.max(0,alpine?(y-440)/260:(y-168)/128))*(.5+.5*n.y))
      .multiplyScalar(.93+.08*Math.sin(x*.063+z*.035)+.05*band);
    color.setXYZ(i,tint.r,tint.g,tint.b);
  }
}
