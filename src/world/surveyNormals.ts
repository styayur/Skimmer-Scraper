import type {BufferGeometry} from 'three';

// A cap can collapse to a line after conversion to Float32. It has no
// visible area, but rasterizer rounding can still emit a fragment with a
// zero normal. Keep the original packet and collision indices untouched.
export function surveyNormals(geometry:BufferGeometry){
  geometry.computeVertexNormals();
  const n=geometry.getAttribute('normal').array;
  let indices:number[]|undefined;
  for(let i=0;i<n.length;i+=9){
    if(n[i] || n[i+1] || n[i+2]){
      if(indices)indices.push(i/3,i/3+1,i/3+2);
    }else if(!indices){
      indices=[];
      for(let j=0;j<i/3;j++)indices.push(j);
    }
  }
  if(indices)geometry.setIndex(indices);
}
