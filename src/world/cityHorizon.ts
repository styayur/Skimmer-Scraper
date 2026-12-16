import * as T from 'three';
import type { Vec3 } from '../core/math';
import { visitCityLots } from './cityLots';
import { hashNumbers } from './deterministic';
import { boundarySocket, kineticLayout } from './kinetic/recipe';
import { bridgeTiersAt } from './stableBoundary';
import { terrainHeightAt } from './terrain';
import { CHUNK_SIZE as S, type WorldSettings } from './worldConfig';

const palette = [0x81717a,0x526773,0x8d7776,0x667683,0x575062,0x454655].map(c=>new T.Color(c));

/** Visual cells share world coordinates with streamed physics. Each owner swaps
 * the whole cell (ground, footings, spans, towers) in one synchronous operation. */
export class CityHorizon {
  readonly group = new T.Group();
  private readonly cube = new T.BoxGeometry();
  private readonly material = new T.MeshLambertMaterial();
  private readonly tiles = new Map<string,T.InstancedMesh>();
  private center = '';
  constructor(private readonly settings: WorldSettings) { this.group.name = 'outer-districts'; }

  cover(position: Vec3, active:(key:string)=>boolean, revision:(x:number,z:number)=>number) {
    const x = Math.floor(position.x/S), z = Math.floor(position.z/S);
    if (this.center === x+':'+z) return;
    this.center = x+':'+z;
    const keep = new Set<string>();
    for (let j=z-6;j<=z+6;j++) for (let i=x-6;i<=x+6;i++) {
      if ((i-x)**2+(j-z)**2 > 42) continue;
      const key = i+':'+j;
      keep.add(key);
      if (this.tiles.has(key)) continue;
      const mesh = this.make(i,j,revision(i,j));
      mesh.visible = !active(key);
      this.tiles.set(key,mesh);
      this.group.add(mesh);
    }
    for (const [key,mesh] of this.tiles) if (!keep.has(key)) {
      this.group.remove(mesh);
      mesh.dispose();
      this.tiles.delete(key);
    }
  }

  swap(key:string, active:boolean, revision:number) {
    const old = this.tiles.get(key);
    if (!old) return;
    if (!active && old.userData.revision !== revision) {
      this.group.remove(old);
      old.dispose();
      const [x,z] = key.split(':').map(Number);
      const tile = this.make(x,z,revision);
      this.tiles.set(key,tile);
      this.group.add(tile);
    } else old.visible = !active;
  }

  private make(cx:number,cz:number,revision:number) {
    const settings=this.settings, ox=cx*S, oz=cz*S;
    const transforms:T.Matrix4[] = [], colors:T.Color[] = [];
    const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>{
      transforms.push(new T.Matrix4().makeScale(w,h,d).setPosition(x-ox,y,z-oz));
      colors.push(palette[c]);
    };
    const foot = Math.max(0,settings.config.terrainAmplitude)*1.15;

    const tower=(x:number,z:number,w:number,d:number,h:number,id:number)=>{
      const base=terrainHeightAt(x,z,settings);
      const shaft=h*(.7+(id%5)*.05);
      box(x,(shaft+base-foot)/2,z,w,shaft+base+foot,d,id%4);
      box(x,(shaft+h)/2+base,z,w*.71,h-shaft+1,d*.71,(id>>>3)%4);
    };
    if (settings.theme==='kinetic-city') {
      const {seed}=settings;
      const district=hashNumbers(seed,0x44,Math.floor(cx/4),Math.floor(cz/4));
      const parcel=hashNumbers(seed,cx,cz,revision,district);
      const junction=kineticLayout(seed,cx,cz,revision)==='junction';
      for(const x of [29,191])for(const z of [29,110,191]){
        if(junction&&z===110)continue;
        const id=hashNumbers(parcel,x,z),w=27+id%21;
        tower(ox+x,oz+z,w,w,65+((id>>>8)%150),id);
      }
      for(const face of junction?['N','W'] as const:['N'] as const){
        const a=boundarySocket(seed,face,cx,cz), b=boundarySocket(seed,face,cx+Number(face==='W'),cz+Number(face==='N'));
        const delta=new T.Vector3().subVectors(b,a);
        transforms.push(new T.Matrix4().compose(new T.Vector3((a.x+b.x)/2-ox,(a.y+b.y)/2-1,(a.z+b.z)/2-oz),
          new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),delta.clone().normalize()),new T.Vector3(25,3,delta.length()+.5)));
        colors.push(palette[2]);
      }
    } else {
      visitCityLots(settings,cx,cz,revision,(x,z,w,d,h,_,__,id)=>{
        if (id%2 && settings.generatorVersion===4) [w,d]=[d,w];
        tower(x,z,w,d,h,id);
      });
      const spacing=settings.config.streetSpacing;
      for (const axis of ['x','z'] as const) {
        const along=axis==='x', base=along?oz:ox;
        for(let i=Math.ceil(base/spacing);i*spacing<base+S;i++){
          for(const tier of bridgeTiersAt(settings,axis,i)){
            if(!tier.enabled)continue;
            const y=tier.height, line=i*spacing;
            box(along?ox+S/2:line,y,along?line:oz+S/2,along?S:8,2,along?8:S,4);
            const base=tier.supportBase??-foot;
            for(const k of [55,165])box(along?ox+k:line+8.2,(y+base)/2,along?line+8.2:oz+k,2.1,y-base,2.1,4);
          }
        }
      }
    }
    const mesh=new T.InstancedMesh(this.cube,this.material,transforms.length);
    mesh.name='skyline-'+cx+':'+cz;
    mesh.userData.revision=revision;
    mesh.position.set(ox,0,oz);
    transforms.forEach((t,i)=>{mesh.setMatrixAt(i,t);mesh.setColorAt(i,colors[i]);});
    mesh.computeBoundingSphere();
    return mesh;
  }

  shiftOrigin(p:Vec3) {this.group.position.set(-p.x,-p.y,-p.z);}
  dispose(){
    this.tiles.forEach(m=>m.dispose());
    this.tiles.clear();
    this.group.clear();
    this.cube.dispose();
    this.material.dispose();
  }
}