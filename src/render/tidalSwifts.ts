import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, MeshBasicMaterial, Object3D, type Mesh } from 'three';
import {tidalAir} from './tidalWeather';

// Three flights of long-tailed swifts circle the moving decks. The offset
// of each pair follows the leader on the same curve with delayed wingbeats.

export class TidalSwifts {
  readonly wings:InstancedMesh<BufferGeometry,MeshBasicMaterial>;
  private readonly pose=new Object3D();
  private readonly phase:number;
  constructor(private readonly seed:number) {
    this.phase=(seed%997)/997*Math.PI*2;
    const wing=new BufferGeometry();
    wing.setAttribute('position',new BufferAttribute(new Float32Array([
      0,.09,-.85, .98,.18,-.14, 0,.05,.35,
      .98,.18,-.14, 2.05,.03,.62, .72,.08,.3,
      0,.05,.35, .98,.18,-.14, .72,.08,.3,
      0,.09,-.85, 0,-.12,.56, .24,.04,.29,
      0,.05,.35, .32,0,1.18, .23,.04,.2,
    ]),3));
    this.wings=new InstancedMesh(wing,new MeshBasicMaterial({side:DoubleSide}),54);
    const color=new Color();
    for(let i=0;i<54;i++)this.wings.setColorAt(i,color.set(Math.floor(i/2)%3===0?0xffdbc3:0x263344));
    this.wings.name='tidal-swifts';
    this.wings.frustumCulled=false;
  }
  update(tick:number,decks:ReadonlyArray<{mesh:Mesh}>) {
    const t=tick/120,p=this.pose;
    const air=tidalAir(this.seed,t,0,0); // The wind is spatially uniform, cover varies by location.
    for(let i=0;i<27;i++) {
      const flock=Math.floor(i/9),j=i%9,rank=Math.ceil(j/2);
      const anchor=decks[flock].mesh.position;
      const a=this.phase+2.1*flock+.37*t-.11*rank;
      const radius=41+(j%2?1:-1)*rank*3;
      const breeze=(air.windX-6)/2.3;
      p.position.set(anchor.x+radius*Math.sin(a)+7*breeze,
        anchor.y+21+5*Math.sin(2*a)+rank*.48+2*breeze,
        anchor.z+radius*Math.cos(a)+3*(air.windZ+2));
      const beat=Math.sin(9*t-j*.77)*(.36+.29*Math.sin(1.8*t-flock));
      for(let wing=0;wing<2;wing++) {
        const sign=wing?1:-1;
        p.rotation.set(.1*Math.sin(a),a-Math.PI/2,-.22+sign*(beat+.1),'YXZ');
        p.scale.set(sign,sign,1);
        p.updateMatrix();
        this.wings.setMatrixAt(2*i+wing,p.matrix);
      }
    }
    this.wings.instanceMatrix.needsUpdate=true;
  }
  dispose() {
    this.wings.dispose();
    this.wings.geometry.dispose();
    this.wings.material.dispose();
  }
}
