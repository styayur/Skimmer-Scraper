import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, RingGeometry } from 'three';
import { atlasRoute, type Atlas } from '#v2w-mnemosyne/memory';
import { TidalSwifts } from '../render/tidalSwifts';
import { cosmosRoute, type CosmosTheme } from '#v2w-cosmo/cosmos';
import type { Vec3 } from '../core/math';
import type { DynamicColliderRegistry } from './dynamicColliderRegistry';

// Join tapered waterlines with hard chines. Hull, raised cargo and pilot house
// are a single mesh, so close passes and glides see the same shape as the pilot.
function vessel(variant: number, freighter=false) {
  const points:number[] = [], colours:number[] = [];
  const paint = new Color();
  type Plate = [number, number][];
  function section(base:Plate, top:Plate, y0:number, y1:number, tint:number, deck=tint) {
    function triangle(i:number, j:number, k:number) {
      for (const index of [i,j,k]) {
        const n = base.length;
        const [x,z] = (index<n ? base : top)[index%n];
        points.push(x, index<n ? y0 : y1, z);
        colours.push(paint.r,paint.g,paint.b);
      }
    }
    const n=base.length;
    paint.setHex(tint);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      triangle(i,j,n+j);
      triangle(n+j,n+i,i);
      if(i>0 && i<n-1)triangle(0,i+1,i);
    }
    paint.setHex(deck);
    for(let i=1;i<n-1;i++)triangle(n,n+i,n+i+1);
  }
  const line=(w:number,l:number):Plate=>[
    [-w*.35,-l],[-w,-l*.67],[-w,l*.84],[-w*.7,l],[w*.7,l],[w,l*.84],[w,-l*.67],[w*.35,-l],
  ];
  const rectangle=(x:number,z:number,w:number,l:number):Plate=>[
    [x-w,z-l],[x-w,z+l],[x+w,z+l],[x+w,z-l],
  ];
  const accent=[0xe86041,0x1f9193,0xffa033][variant];
  const keel=line(4,22), rail=line(5.4,25);
  section(keel,rail,.02,1.9,0x19354a);
  section(rail,rail,1.9,2.32,accent,0xf3ce9b);
  // Double-ended loading apron with a low cabin at the stern.
  section(rectangle(0,12,4.5,5.5),rectangle(0,12,3.8,4),2.32,5.4,0xeee0c0);
  section(rectangle(0,12,3.8,4),rectangle(0,12,4.3,4.6),5.4,6.55,0x214762);
  section(rectangle(0,12,4.5,4.8),rectangle(0,12,4.4,4.7),6.55,6.97,accent);
  section(rectangle(0,13,.54,1.3),rectangle(0,13,.37,1),6.97,8.4,0x304451,0xffad4b);
  if (variant === 1) {
    section(rectangle(0,-6,4.6,11), rectangle(0,-6,4,10),2.32,4.7,0x406a7d,0xebe3cc);
  } else {
    for(let i=0;i<3;i++) for(let j=0;j<2;j++) {
      if(variant===2 && j===0)continue;
      const bin=rectangle((i-1)*2.95,-12+j*10,1.33,4.8);
      section(bin,bin,2.32,4.8,(i+j)%2 ? 0x316c71 : accent);
    }
  }
  if (freighter) {
    // Tapered foremast and wheelhouse windows share the hull BVH.
    section(rectangle(0,-18,.26,.34),rectangle(0,-18,.16,.21),2.32,7.35,0xdadaad,0xfbae45);
    section(rectangle(0,12,4.33,4.64),rectangle(0,12,4.33,4.64),5.86,6.21,0x73d5db);
    for (const sign of [-1,1]) {
      const shoe=rectangle(sign*4.7,3,.2,8);
      section(shoe,shoe,2.32,2.61,0xeed68e);
    }
  }
  const mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(points,3));
  mesh.setAttribute('color',new Float32BufferAttribute(colours,3));
  if(freighter)mesh.scale(1.22,1.22,1.68);
  mesh.computeVertexNormals();
  return mesh;
}

// The three outer moorings have disjoint swept z intervals. The generator
// reserves x=48..64, y=0..12. Keep their absolute transforms out of the
// floating render origin, including at a reset in the middle of a crossing.
export class HarborTraffic {
  readonly group=new Group();
  private readonly boats;
  private tick=0;
  private readonly swifts?:TidalSwifts;
  private readonly wakes:Mesh[]=[];
  private readonly foam=new MeshBasicMaterial({color:0xc1fff4,transparent:true,opacity:.34,side:DoubleSide,depthWrite:false});
  private readonly steel=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.56,metalness:.19});
  private readonly lights=new MeshBasicMaterial({color:0xacfff2,side:DoubleSide,transparent:true,opacity:.86,depthWrite:false});
  private readonly sector=new RingGeometry(.955,1,16,1,-.7,1.4);
  private readonly gold=new MeshBasicMaterial({color:0xffb456,side:DoubleSide});
  private readonly tip=new RingGeometry(1.05,1.143,6,1,-.082,.164);
  private readonly beacons: Group[]=[];
  constructor(theme:CosmosTheme,seed:number,private readonly registry:DynamicColliderRegistry,private readonly atlas?:Atlas) {
    const anchors=[-62,-430,-890];
    // Along the protected 48..64 m freight lane, even two full-size ships
    // retain 368 - 2*(127+42) = 30 m station spacing at closest approach.
    if(atlas){
      anchors.push(...[-1430,-1910,-2350,-2850,-3350].slice(0,Math.round(5*atlas.traffic)));
      this.swifts=new TidalSwifts(seed);
      this.group.add(this.swifts.wings);
    }
    this.boats=anchors.map((anchor,index)=>{
      const freighter=!!atlas && index%2===0;
      const mesh=new Mesh(vessel(index%3,freighter),this.steel);
      if(atlas){
        const foam=new BufferGeometry();
        const width=freighter?6.1:5;
        foam.setAttribute('position',new Float32BufferAttribute([-width,0,0,-13,0,32,-10,0,19,
          width,0,0,13,0,32,10,0,19,-width*.6,0,0,width*.6,0,0,0,0,20],3));
        const wake=new Mesh(foam,this.foam);
        this.wakes.push(wake);
        this.group.add(wake);
      }
      const id=theme+'.'+seed+'.ferry.'+index;
      mesh.name=id;
      mesh.castShadow=mesh.receiveShadow=true;
      this.group.add(mesh);
      registry.add(id,'harbor',mesh.geometry,mesh.matrix,true);
      return {id,mesh,anchor,freighter,index,phase:((seed+227*index)%907)*2*Math.PI/907};
    });
    // These broken circles are navigation lights. They are permeable and have
    // no effect on the solid deck or its collision index.
    for(const {position,radius} of atlas ? atlasRoute(atlas) : cosmosRoute(theme,seed)){
      const lamp=new Group();
      lamp.position.copy(position);
      lamp.scale.setScalar(radius);
      for(const sign of [0,1]){
        const arc=new Mesh(this.sector,this.lights), tick=new Mesh(this.tip,this.gold);
        arc.rotation.z=tick.rotation.z=sign*Math.PI;
        lamp.add(arc,tick);
      }
      this.beacons.push(lamp);
      this.group.add(lamp);
    }
    this.reset();
  }

  cover(position:Vec3) {
    for(const lamp of this.beacons)lamp.visible=lamp.position.distanceToSquared(position)<600**2;
  }

  step(dt:number) {
    if(dt!==0 && Math.abs(dt-1/120)>1e-9)throw Error('Expected a 120 Hz port clock');
    if(dt>0)this.tick++;
    const t=((this.atlas?.tick??0)+this.tick)/120;
    const rate=this.atlas ? .052*(.5+this.atlas.traffic*.75) : .052;
    for(const {id,mesh,anchor,phase,index,freighter} of this.boats){
      mesh.position.set(56,.17+.105*Math.sin(t*1.28+phase),anchor+127*Math.sin(rate*t+phase));
      const wake=this.wakes[index];
      if(wake) {
        const speed=Math.cos(rate*t+phase);
        const sign=-Math.sign(speed);
        wake.position.set(56,.04,mesh.position.z+sign*(freighter?34:21));
        wake.scale.z=-speed;
      }
      mesh.updateMatrix();
      this.registry.setTranslation(id,mesh.position,dt);
    }
    this.swifts?.update(this.tick+(this.atlas?.tick??0),this.boats);
  }
  snapshot() {
    return this.boats.map(({id,mesh,freighter})=>{
      const {x,y,z}=mesh.position;
      return {id,type:freighter?'freighter':'ferry',position:{x,y,z},yaw:0};
    });
  }
  shiftOrigin(origin:Vec3) {this.group.position.copy(origin).negate();}
  reset() {this.tick=0;this.step(0);}
  dispose() {
    for(const {id} of this.boats)this.registry.remove(id);
    this.boats.length=this.beacons.length=0;
    for(const wake of this.wakes)wake.geometry.dispose();
    this.wakes.length=0;
    this.foam.dispose();
    this.swifts?.dispose();
    for (const resource of [this.sector,this.tip,this.gold,this.steel,this.lights])resource.dispose();
    this.group.clear();
  }
}
