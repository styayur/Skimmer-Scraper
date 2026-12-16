import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The finite district's piers and towers all terminate at datum zero.
 * Fit stepped caissons to their authored footprints and connect them below
 * the lowest flight deck. This is a separate, local obstacle layer. */
export function districtFoundations(source: T.Group) {
  const pieces:T.BufferGeometry[]=[];
  const center=new T.Vector3(), size=new T.Vector3(), tint=new T.Color();
  function block(x:number,z:number,top:number,bottom:number,w:number,d:number,tone:number) {
    const g=new T.BoxGeometry(w,top-bottom,d).toNonIndexed();
    g.translate(x,(top+bottom)/2,z);
    const colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
    tint.setHex(tone);
    for(let i=0;i<colors.count;i++)colors.setXYZ(i,tint.r,tint.g,tint.b);
    g.setAttribute('color',colors);
    pieces.push(g);
  }
  source.updateMatrixWorld(true);
  source.traverse(object=>{
    if(!(object instanceof T.Mesh))return;
    const bounds=new T.Box3().setFromObject(object);
    if(Math.abs(bounds.min.y)>.001)return;
    bounds.getCenter(center);
    bounds.getSize(size);
    const {x,z}=center, w=size.x,d=size.z;
    const deck=w>16?5:2;
    block(x,z,0,-deck,w+2,d+2,0xb99674);
    block(x,z,-deck,-deck-.8,w+3,d+3,0xffca89);
    block(x,z,-deck-.8,-17,w+1,d+1,0x43616a);
    block(x,z,-17,-24,w+5,d+5,0x695767);
  });
  // Pick up the two long approach overhangs outside the gate footings.
  if(source.getObjectByName('arrival-deck')){
    for(const x of [-13,13]){
      block(x,210,0,-24,7,35,0x485963);
      block(x,210,38,0,4.6,16,0x657781);
      block(x,210,41.3,38,7,42,0xc6a07e);
    }
  }
  // A terraced hull, visible from below as well as from the decks.
  for(const [y,bottom,w,d,tone] of [[-24,-30,390,474,0x657581],[-30,-33,382,466,0xcc9768],
    [-33,-54,374,458,0x33465b],[-54,-61,346,440,0x847766]]) {
    block(0,0,y,bottom,w,d,tone);
  }
  // Twin keel girders land on opposite banks. Their inner faces leave
  // the middle of the channel open, even at the upstream entrance.
  for(const s of [-1,1]){
    block(s*98,0,-61,-77,114,420,0x586674);
    block(s*43,0,-61,-67,15,426,0xc29a63);
    block(s*33,0,-61,-64,5,435,0xffdb92);
  }
  for(const z of [-194,0,194]) block(0,z,-61,-67,84,10,0x967f69);
  for(const x of [-1,1]) for(let i=-3;i<=3;i++)
    block(x*183,i*58,-33,-49,10,38,0x937256);
  const geometry=mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  geometry.computeBoundingBox();
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.22}));
  mesh.name='vertical-core-caissons';
  mesh.receiveShadow=mesh.castShadow=true;
  return mesh;
}