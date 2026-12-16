import {createRequire} from 'node:module';
import fs from 'node:fs';
const require=createRequire(process.cwd()+'/package.json'), {chromium}=require('playwright');
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
const path=new URL('.',import.meta.url).pathname.slice(1),prefix=process.argv[2]||'check',port=process.argv[3]||4412;
const results={trace:[],errors:[],remote:[],transfers:[]};
try{
const page=await browser.newPage({viewport:{width:1280,height:720},locale:'zh-CN'});
page.on('pageerror',e=>{results.errors.push(e.message);console.error(e)});
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,300))});
await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,r=>{results.remote.push(r.request().url());return r.abort()});
await page.goto('http://127.0.0.1:'+port+'/?debug=1&manualClock&theme=city&gen=4&seed='+(process.argv[4]||507816));
await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
const step=async(t,boost=true,pitch=0)=>page.evaluate(async ({t,boost,pitch})=>{
 const g=window.__SKIMMER_SCRAPER__,s=t?await g.advance(t,{input:{yaw:0,pitch,roll:0,boost}}):g.snapshot();
 const i=s.interworld;
 return {clock:s.runTime,sky:i.sky,hops:i.crossings,p:s.position,speed:s.speed,hit:s.shieldImpacts,mode:s.mode,armed:i.gate?.armed,age:i.gate?.age,dest:i.gate?.destination,struck:i.gate?.struck,res:i.resonance,w:s.companions.map(w=>[w.deployed,w.uncovered]),g:s.render.geometries,tex:s.render.textures,release:s.worldReleases.at(-1),heap:performance.memory?.usedJSHeapSize}
},{t,boost,pitch});
const cdp=await page.context().newCDPSession(page);
let s=await step(0);
for(let i=0;i<Number(process.argv[5]||19);i++){
 const sky=s.sky;
 await page.keyboard.press('j');s=await step(.1);console.log('arm',i,sky,s.armed,s.dest,s.mode);
 if(!s.armed)throw Error('not armed');
 for(let k=0;k<33 && s.hops===i;k++){
   s=await step(.2);
   results.trace.push(s);
   if(k===9 && i<9)await page.screenshot({path:path+prefix+i+'-'+k+'.jpg',quality:93});
 }
 await page.waitForTimeout(350);
 await cdp.send('HeapProfiler.collectGarbage');
 const live=await cdp.send('Runtime.getHeapUsage');
 const render=await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().render);
 s.settled={heap:live.usedSize,buffers:live.backingStorageSize,geometries:render.geometries,textures:render.textures};
 results.transfers.push(s);
 console.log(s.clock,s.sky,s.hops,s.hit,s.release?.bvhAfter,s.g,s.tex,s.w,s.speed);
 if(s.hops===i){await page.screenshot({path:path+prefix+'fail.jpg'});throw Error('did not cross')}
 await page.waitForTimeout(250);
}
await page.keyboard.press('g');await page.waitForTimeout(500);await page.screenshot({path:path+prefix+'G.jpg'});
await page.locator('[data-sky="silk-expanse"]').click();await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().interworld.sky==='silk-expanse' && window.__SKIMMER_SCRAPER__.snapshot().mode==='running');
for(let k=0;k<0;k++){
 s=await step(.1,false,k===20?.7:0);
 if(k%5===0) console.log('high',k,s.struck,s.res,s.p);
 if([33,41,52].includes(k))await page.screenshot({path:path+prefix+'high'+k+'.jpg',quality:94});
}
}finally{fs.writeFileSync(path+prefix+'.json',JSON.stringify(results,null,2));await browser.close()}
