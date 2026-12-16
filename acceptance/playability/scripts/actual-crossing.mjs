import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const req=createRequire(resolve('package.json'));
const {chromium}=req('@playwright/test'),{preview}=req('vite');
const [out,dist]=process.argv.slice(2);await mkdir(out,{recursive:true});
const {spine,field}=await import(pathToFileURL(resolve('node_modules/v2w-stream/field.js')));
const server=await preview({build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
const data={build:JSON.parse(await readFile(join(dist,'build-info.json'))),seed:507816,runs:[]};
try{
for(const x of [1,3])for(const sign of [-1,1])for(const boost of [true,false]){
 const z=-10,at=sign===-1?32:9;
 const center=t=>spine(field(data.seed),x,z,t/48,true);
 const [X,y,Z]=center(at),[a,b,c]=center(at+sign);
 const start={x:x*220+X,y:y+7,z:z*220+Z},pose={pitch:Math.atan2(b-y,Math.hypot(a-X,c-Z)),yaw:Math.atan2(X-a,Z-c)};
 const page=await browser.newPage({viewport:{width:1152,height:648},locale:'zh-CN'});
 await page.addInitScript(()=>{localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free'}));localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count:0,formation:'wedge'}))});
 await page.goto(server.resolvedUrls.local[0]+'?debug=1&manualClock&theme=silk-expanse&gen=4&seed=507816');
 await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
 const rows=await page.evaluate(async({start,pose,boost})=>{
 const g=window.__SKIMMER_SCRAPER__;await g.setPose(start,pose);
 const trace=[];
 for(let i=0;i<180;i++){
   const s=await g.advance(1/120,{input:{yaw:0,pitch:0,roll:0,boost,surface:i===0?'capture':'none'}});
   trace.push({t:s.runTime,p:s.position,v:s.speed,a:s.attitude,id:s.glide.logicalSurfaceId,phase:s.glide.phase,d:s.surfaceDistance,impacts:s.shieldImpacts,near:g.glideSurface(s.position,12)?.contact?.logicalSurfaceId});
 }
 return trace;
 },{start,pose,boost});
 data.runs.push({x,z,sign,boost,start,pose,rows});
 console.log(x,sign,boost,rows.at(-1).impacts,[...new Set(rows.map(s=>s.phase))].join(','),[...new Set(rows.map(s=>s.id))].join(','),rows.filter(s=>s.phase==='GLIDING'&&s.id!==s.near).length,Math.round(rows.at(-1).p.z-z*220));
 await page.close()
}
}finally{await writeFile(join(out,'runs.json'),JSON.stringify(data));await browser.close();await new Promise(done=>server.httpServer.close(done))}
