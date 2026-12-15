import {generateTile,recipe,size,themes} from 'v2w-stream';
import {advanceStreamMotion,STREAM_MOTION} from 'jielliuq';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
assert.equal(recipe,'v2w-stream/1');
assert.equal(size,220);
assert.equal(STREAM_MOTION.fixedHz,120);
assert.equal(STREAM_MOTION.bodyRadius,3.2);
assert.equal(typeof advanceStreamMotion,'function');
const sample=(theme,seed,x,z)=>{
 const t=generateTile(theme,seed,x,z);
 assert(t.positions.every(Number.isFinite)&&t.colors.every(Number.isFinite));
 return {theme,seed,x,z,layout:t.layout,triangles:t.positions.length/9,
  sha256:createHash('sha256').update(t.positions).update(t.colors).update(JSON.stringify([t.spans,t.hints])).digest('hex')};
};
const receipt={node:process.version,motion:STREAM_MOTION,recipe,size,rows:[]};
for(const theme of themes){
 const cases=[];
 for(const seed of [0,16838,80190,507816,0xffffffff])for(const x of [0,-1,2**32+31,-(2**32)-31,2**39-5,-(2**39)+1]){
   const z=-x+((seed>>>5)%143)-70;
   cases.push([theme,seed,x,z],[theme,seed,x-1,z],[theme,seed,x,z+1]);
 }
 const first=cases.map(coords=>sample(...coords));
 for(let i=cases.length-1;i>=0;i--)assert.deepEqual(sample(...cases[i]),first[i]);
 console.log(theme,first.length,new Set(first.map(t=>t.sha256)).size,new Set(first.map(t=>t.layout)).size);
 receipt.rows.push(...first);
}
await writeFile('independent.json',JSON.stringify(receipt,null,2));
