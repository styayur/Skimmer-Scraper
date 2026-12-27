import { BufferGeometry, BufferAttribute, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { tidalFleet } from '#v2w-tidal/tidal';
import type { Vec3 } from '../core/math';
import type { DynamicColliderRegistry } from './dynamicColliderRegistry';
import { TidalSwifts } from '../render/tidalSwifts';

// Geometry, stable identifiers, and poses come from the installed world package.
export class TidalFleet {
  readonly group = new Group();
  private tick=0;
  private readonly material=new MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.18,side:DoubleSide});
  private readonly swifts:TidalSwifts;
  private readonly decks;

  constructor(theme:'snowmelt'|'estuary',seed:number,private readonly registry:DynamicColliderRegistry) {
    this.decks=tidalFleet(theme,seed).map(({id,positions,colors,pose})=>{
      const geometry=new BufferGeometry();
      geometry.setAttribute('position',new BufferAttribute(positions,3));
      geometry.setAttribute('color',new BufferAttribute(colors,3));
      geometry.computeVertexNormals();
      const mesh=new Mesh(geometry,this.material);
      mesh.name=id;
      mesh.position.copy(pose(0));
      mesh.updateMatrix();
      this.group.add(mesh);
      registry.add(id,'tidal',geometry,mesh.matrix,true);
      return {id,mesh,pose};
    });
    this.swifts=new TidalSwifts(seed);
    this.group.add(this.swifts.wings);
    this.reset();
  }
  cover(_position:Vec3,_companions:readonly Vec3[]) { /* fixed residency for three decks */ }
  shiftOrigin(origin:Vec3) { this.group.position.copy(origin).negate(); }
  step(dt:number) {
    if(dt!==0 && Math.abs(dt-1/120)>1e-9)throw Error('Tidal Fleet expects 120 Hz');
    if(dt>0)this.tick++;
    for(const {id,mesh,pose} of this.decks) {
      mesh.position.copy(pose(this.tick));
      mesh.updateMatrix();
      this.registry.setTranslation(id,mesh.position,dt);
    }
    this.swifts.update(this.tick,this.decks);
  }
  // A photographic sample must never rewind the authoritative registry.
  preview(sample:number|null){
    const tick=sample??this.tick;
    for(const {mesh,pose} of this.decks){
      mesh.position.copy(pose(tick));
      mesh.updateMatrix();
    }
    this.swifts.update(tick,this.decks);
  }
  reset() { this.tick=0;this.step(0); }
  snapshot() {
    return this.decks.map(({id,pose})=>{
      const {x,y,z}=pose(this.tick);
      return {id,type:'tidal',position:{x,y,z},yaw:0};
    });
  }
  dispose() {
    this.swifts.dispose();
    for(const {id} of this.decks) {
      this.registry.remove(id);
    }
    this.decks.length=0;
    this.material.dispose();
    this.group.clear();
  }
}
