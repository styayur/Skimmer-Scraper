import {BufferAttribute,BufferGeometry,Matrix4} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {tidalTile} from '#v2w-mnemosyne/tidal';
import {repairedTidalTile,type TidalRepair} from '#v2w-mnemosyne/repair-tile';

type Tile=ReturnType<typeof tidalTile>;

// Compare each affected rib with every static surface group in its full
// detail cell. These intersections say nothing about physical load capacity.
function contacts(tile:Tile,indices:number[]) {
  const meshes=tile.spans.map(s=>new BufferGeometry().setAttribute('position',
    new BufferAttribute(tile.positions.subarray(3*s.first,3*s.end),3)));
  const result=new Set<string>(),identity=new Matrix4();
  try{
    for(const index of indices){
      if(index<0)throw Error('Missing Tidal rib');
      const bvh=new MeshBVH(meshes[index]);
      for(const [other,geometry] of meshes.entries()){
        if(other!==index&&bvh.intersectsGeometry(geometry,identity))
          result.add([tile.spans[index].id,tile.spans[other].id].sort().join(' ~ '));
      }
    }
    return result;
  }finally{for(const mesh of meshes)mesh.dispose()}
}

export function checkTidalContacts(plan:TidalRepair) {
  const {theme,seed,opening,edits}=plan;
  let vegetation=false;
  for(const cell of new Set(edits.map(e=>e.cell))){
    const original=tidalTile(theme,seed,0,cell,false,opening);
    const revised=repairedTidalTile(theme,seed,0,cell,false,plan);
    const indices=edits.filter(e=>e.cell===cell).map(e=>original.spans.findIndex(
      s=>s.id===[theme,seed,'tidal',cell,e.side,e.rib].join('.')));
    const before=contacts(original,indices),after=contacts(revised,indices);
    for(const pair of after)if(!before.has(pair))return 'changed';
    for(const pair of before)if(!after.has(pair)){
      // Moving away from existing vegetation is disclosed. A lost contact
      // with another rib, the terrain or any other structure blocks retry.
      if(!pair.includes('.ecology.'))return 'changed';
      vegetation=true;
    }
  }
  return vegetation?'vegetation':'unchanged';
}
