import {chromium} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
const page=await browser.newPage({viewport:{width:1200,height:760}});
page.on('pageerror',e=>console.error(e.message));
page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,180))});
await page.goto('http://127.0.0.1:4541/?motion=kinematogenesis&region=migration&debug=1');
await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running',null,{timeout:90000});
const trace=await page.evaluate(async()=>{
 const g=window.__SKIMMER_SCRAPER__,out=[];
 for(const [seconds,surface] of [[.3,'capture'],[.65],[.5],[.9],[.45,'release']]){
   const r=await g.advance(seconds,{input:{yaw:0,roll:0,pitch:0,boost:false,surface}});
   out.push({name:r.localWorld?.manifest.name,mode:r.mode,time:r.runTime,position:r.position,phase:r.glide.phase,engine:r.motion.engine,impacts:r.shieldImpacts,objects:r.dynamicStructures});
 }
 g.pause();return out;
});
writeFileSync('acceptance/kinematogenesis/game.json',JSON.stringify(trace,null,2));
console.log(trace.map(r=>[r.name,r.phase,r.impacts,r.position.z]));
await page.screenshot({path:'acceptance/kinematogenesis/game.jpg',quality:90});
assert.ok(trace.every(r=>r.engine==='jielliuq/0.7.0-dev.1'&&r.mode==='running'&&!r.impacts));
assert.ok(trace.some(r=>r.phase==='GLIDING')&&trace.at(-1).position.z>80);
assert.notDeepEqual(trace[0].objects,trace.at(-1).objects);
}finally{await browser.close()}
