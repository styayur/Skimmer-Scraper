import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';
import { mulberry32 } from '../world/rng';

type Vista = 'sakura' | 'arcology' | 'abyss' | 'estuary' | 'forge' | 'islands';
type Point = [number, number, number];
const tones: Record<Vista, number[]> = {
  sakura: [0x714357,0xc47778,0xffb78d],
  arcology: [0x596484,0xbf8990,0xffca8b],
  abyss: [0x477884,0x83babe,0xffddb4],
  estuary: [0x35626b,0x81a089,0xf5cc90],
  forge: [0x5c5867,0xa07e76,0xf6b783],
  islands: [0x809ebe,0xb3dada,0xffefcc],
};

/** Sky projection, always behind the playable district. One draw, zero colliders.
 * The two depth bands share a light direction, never the foreground mesh IDs. */
export class SkyRelief {
  readonly mesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial({
    side:DoubleSide, vertexColors:true, fog:false, depthWrite:false, toneMapped:false,
  }));
  constructor() {
    this.mesh.name='distant-relief';
    this.mesh.renderOrder=1;
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
  }

  set(view:Vista | undefined,seed:number) {
    this.mesh.geometry.dispose();
    this.mesh.geometry=new BufferGeometry();
    this.mesh.visible=!!view;
    if(!view) return;
    const city=view==='sakura'||view==='arcology';
    const forge=view==='forge';
    const islands=view==='islands';
    const random=mulberry32(seed ^ 0x3bb67ab1);
    const [shadow,mist,light]=tones[view].map(hex=>new Color(hex));
    const vertices:number[]=[],colors:number[]=[];
    const facet=(a:Point,b:Point,c:Point,shade:number,depth:number)=>{
      for(const p of [a,b,c]) {
        const base=shadow.clone().lerp(mist,Math.min(1,depth*.23+.34+Math.max(0,-p[1]/540)));
        const color=base.lerp(light,Math.min(.85,shade+.11*depth));
        vertices.push(...p); colors.push(color.r,color.g,color.b);
      }
    };
    for(const layer of [1,0]) {
      const count=city?88:islands?35:56;
      const radius=1230+layer*420;
      for(let i=0;i<count;i++) {
        const angle=(i+random()*.54)*Math.PI*2/count;
        const x=radius*Math.cos(angle),z=radius*Math.sin(angle);
        const cluster=.5+.5*Math.cos(angle*7+seed%7+layer);
        const height=(city ? 75:125)+cluster**2*(city ? 325:420)*(.34+random()*.66)+layer*46;
        const width=city ? 35+52*random() : islands ? 64+80*random() : 102+116*random();
        const n=city?8:7;
        const lift=islands ? -320+random()*610 : 0;
        const stride=(random()-.5)*(city?18:132);
        const shape=Array.from({length:n},()=>city?1:.7+random()*.3);
        const ring=(y:number,w:number):Point[]=>shape.map((s,j)=>{
          const a=j*Math.PI*2/n+angle;
          return [x+Math.cos(a)*w*width*s+stride*y/height,y+lift,z+Math.sin(a)*w*width*s];
        });
        const profile=city ? [[-500,1],[height*.58,1],[height*.62,.8],[height*.84,.8],
          [height*.85,.52],[height,.48],[height+5,.12],[height+55,.025]]
          : islands ? [[-180,.08],[-40,.86],[0,1],[14,.95],[height*.2,.03]]
          : forge ? [[-480,1.5],[height*.42,1],[height*.53,.64],[height,.56],[height+8,.02]]
          : [[-480,1.7],[height*.32,1.12],[height*.71,.76],[height,.16],[height+8,.02]];
        const rings=profile.map(([y,w])=>ring(y,w));
        const bottom=rings[0],top=rings.at(-1)!;
        for(let j=1;j<n-1;j++){
          facet(bottom[0],bottom[j+1],bottom[j],0,layer);
          facet(top[0],top[j],top[j+1],.22,layer);
        }
        for(let k=1;k<rings.length;k++) for(let j=0;j<n;j++){
          const a=rings[k-1],b=rings[k],l=(j+1)%n;
          const shade=Math.max(0,Math.cos(j*2*Math.PI/n+angle+.48))*.15+(city && k===4 ? .44 : .018*k);
          facet(a[j],a[l],b[j],shade,layer);facet(a[l],b[l],b[j],shade,layer);
        }
      }
    }
    this.mesh.geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
    this.mesh.geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  }

  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
