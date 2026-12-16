// Same seed and tile coordinates for both stream packages. This is geometric
// competition, not a flight or an assertion about human steering intent.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFile} from 'node:fs/promises';
const req=createRequire(resolve('package.json'));
const {Vector3,Triangle}=req('three');
const all=[];
for(const dir of process.argv.slice(2,4)){
 const {generateTile}=await import(pathToFileURL(resolve(dir,'index.js')));
 const data={seed:507816,source: req(resolve(dir,'package.json')).version,samples:0,tiles:0,intrusions:[],minimumGap:Infinity,perLayout:{}};
 for(let x=-4;x<=4;x++)for(let z=-16;z<=0;z++){
   const tile=generateTile('silk-expanse',data.seed,x,z),p=tile.positions;
   const [warp,...others]=tile.spans;
   if(!warp.id.includes('.warp.')||warp.end!==48*17*6)throw Error(warp.id);
   const vec=i=>new Vector3().fromArray(p,3*i);
   data.tiles++;data.perLayout[tile.layout]=(data.perLayout[tile.layout]??0)+1;
   // A 7m flight line over the central strip at each interior station.
   // The tile ends are excluded so a triangle in the next tile cannot win.
   for(let row=3;row<=45;row++){
     const k=(row*17+6)*6;
     const q=vec(k).lerp(vec(k+5),.5);q.y+=7;
     const nearest=(span,max=7.001)=>{
       const tr=new Triangle(),target=new Vector3();
       for(let i=span.first*3;i<span.end*3;i+=9){
         if(Math.max(p[i+2],p[i+5],p[i+8])<q.z-max||Math.min(p[i+2],p[i+5],p[i+8])>q.z+max||
            Math.max(p[i+1],p[i+4],p[i+7])<q.y-max||Math.min(p[i+1],p[i+4],p[i+7])>q.y+max||
            Math.max(p[i],p[i+3],p[i+6])<q.x-max||Math.min(p[i],p[i+3],p[i+6])>q.x+max)continue;
         tr.a.fromArray(p,i);tr.b.fromArray(p,i+3);tr.c.fromArray(p,i+6);
         max=Math.min(max,tr.closestPointToPoint(q,target).distanceTo(q));
       }
       return max;
     };
     const own=nearest(warp);
     if(own>7.0001||q.x<8||q.x>212)throw Error('outside center '+JSON.stringify(q));
     data.samples++;
     for(const span of others){
       const d=nearest(span,16);
       data.minimumGap=Math.min(data.minimumGap,d-own);
       if(d<own-1e-6)data.intrusions.push({x,z,row,layout:tile.layout,q,own,other:span.id,d});
     }
   }
 }
 console.log(data.source,data.tiles,data.samples,data.intrusions.length,data.minimumGap);
 all.push(data);
}
await writeFile(process.argv[4],JSON.stringify(all,null,2)+'\n');
