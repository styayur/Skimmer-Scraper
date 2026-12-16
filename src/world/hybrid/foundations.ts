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
  // A terraced hull, visible from below as well as from the decks.
  for(const [y,bottom,w,d,tone] of [[-24,-30,390,474,0x657581],[-30,-33,382,466,0xcc9768],
    [-33,-54,374,458,0x33465b],[-54,-61,346,440,0x706052],[-61,-77,310,420,0x434458]]) {
    block(0,0,y,bottom,w,d,tone);
  }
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