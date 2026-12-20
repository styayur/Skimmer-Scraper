import {chromium} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
const page=await browser.newPage({viewport:{width:1200,height:760}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,180))});
await page.goto('http://127.0.0.1:4541/?motion=kinematogenesis&region=migration&debug=1');
await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running',null,{timeout:90000});
const trace=await page.evaluate(async()=>{
 const g=window.__SKIMMER_SCRAPER__,out=[];
 await g.retry();
 for(const [seconds,surface] of [[.3,'capture'],[.65],[.5],[.9],[.45,'release']]){
   const r=await g.advance(seconds,{input:{yaw:0,roll:0,pitch:0,boost:false,surface}});
   out.push({name:r.localWorld?.manifest.name,mode:r.mode,time:r.runTime,position:r.position,phase:r.glide.phase,engine:r.motion.engine,impacts:r.shieldImpacts,objects:r.dynamicStructures});
 }
 window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyK'}));
 g.pause();return out;
});
writeFileSync('acceptance/kinematogenesis/game.json',JSON.stringify(trace,null,2));
console.log(trace.map(r=>[r.name,r.phase,r.impacts,r.position.z]));
await page.screenshot({path:'acceptance/kinematogenesis/game.jpg',quality:90});
assert.ok(trace.every(r=>r.engine==='jielliuq/0.7.0'&&r.mode==='running'&&!r.impacts));
assert.ok(trace.some(r=>r.phase==='GLIDING')&&trace.at(-1).position.z>80);
assert.notDeepEqual(trace[0].objects,trace.at(-1).objects);
const slot='skimmer-scraper.migration-deck.flight.v1';
const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),slot);
assert.equal(saved.frames.length,336);
await page.reload();
await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
await page.context().setOffline(true);
await page.keyboard.press('l');
await page.waitForFunction(()=>document.documentElement.dataset.deckFlight==='playing');
const restored=await page.evaluate(async()=>{
 const game=window.__SKIMMER_SCRAPER__;
 const done=Math.round(game.snapshot().runTime*120);
 const snapshot=await game.advance((336-done+.01)/120);
 return {snapshot,check:document.documentElement.dataset.deckFlight};
});
assert.equal(restored.check,'verified');
assert.deepEqual(restored.snapshot.position,trace.at(-1).position);
assert.deepEqual(restored.snapshot.dynamicStructures,trace.at(-1).objects);
await page.evaluate(({slot,saved})=>localStorage.setItem(slot,JSON.stringify({...saved,identity:'stale'})),{slot,saved});
const before=await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().runTime);
await page.keyboard.press('l');
assert.ok(await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().runTime)>=before);
// A paused settings change cannot append a different profile under the
// initial replay identity or overwrite the previous checkpoint.
assert.ok(await page.evaluate(async slot=>{
 const game=window.__SKIMMER_SCRAPER__;
 const save=()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyK'}));
 save();
 const previous=localStorage.getItem(slot);
 game.pause();
 const profile=document.querySelector('[data-control="profile"]');
 profile.value=profile.value==='precision'?'classic':'precision';
 profile.dispatchEvent(new Event('change'));
 game.resume();
 await game.advance(.2,{input:{yaw:.8,pitch:0,roll:0,boost:false}});
 save();
 game.pause();
 return !!previous&&localStorage.getItem(slot)===previous&&document.documentElement.dataset.deckFlight==='unavailable';
},slot));
await page.context().setOffline(false);
await page.goto('http://127.0.0.1:4541/?debug=1');
await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
const fallback=await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().motion.engine);
assert.notEqual(fallback,'jielliuq/0.7.0');
assert.deepEqual(errors,[]);
console.log('Offline flight, stale identity rejection, default fallback',saved.frames.length,fallback);
}finally{await browser.close()}
