import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(process.cwd()+'/package.json')('playwright');
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
const page=await browser.newPage({locale:'zh-CN',viewport:{width:1152,height:648}});
const doc={browser:browser.version(),emulated:true,real:null,errors:[],runs:[]};
page.on('pageerror',e=>doc.errors.push(e.message));
try{
  await page.goto('http://127.0.0.1:8138/?manualClock&debug=1&theme=city&gen=4&seed=507816');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
  doc.real=await page.evaluate(()=>[...navigator.getGamepads()].filter(Boolean).map(p=>[p.connected,p.mapping]));
  await page.evaluate(()=>{
    const pad={id:'Virtual standard',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
  const press=i=>page.evaluate(async i=>{
    const b=navigator.getGamepads()[0].buttons[i],frame=()=>new Promise(r=>requestAnimationFrame(r));
    await frame();await frame();b.pressed=true;b.value=1;await frame();await frame();b.pressed=false;b.value=0;await frame();await frame();
  },i);
  const read=async(t=0,pitch=0)=>{
    const row=await page.evaluate(async ({t,pitch})=>{
      const g=window.__SKIMMER_SCRAPER__,s=t ? await g.advance(t,{input:{pitch,yaw:0,roll:0,boost:false}}) :g.snapshot();
      return {t:s.runTime,mode:s.mode,sky:s.interworld.sky,chords:s.interworld.chords,dest:s.interworld.gate?.destination,
        armed:s.interworld.gate?.armed,hops:s.interworld.crossings,focus:document.activeElement?.dataset?.sky,glide:s.glide.phase}
    },{t,pitch});doc.runs.push(row);return row
  };
  await page.keyboard.press('g');await press(15);
  assert.equal((await read()).focus,'silk-expanse');
  await press(0);
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().mode==='running'&&window.__SKIMMER_SCRAPER__.snapshot().interworld.sky==='silk-expanse');
  await press(0);assert((await read(2)).armed);
  await read(.1,.7);assert.equal((await read(1.5)).dest,'verdant-abyss');
  const reached=await read(1.4);
  assert.equal(reached.sky,'verdant-abyss');assert.equal(reached.chords,1);
  await press(9);assert.equal((await read()).mode,'paused');
  await press(9);assert.equal((await read()).mode,'running');
  await press(0);await press(0);assert.equal((await read(.1)).armed,false);
  await page.keyboard.press('f');await page.locator('#auto-gates').uncheck();await page.keyboard.press('Escape');
  assert.equal((await read(.1)).dest,undefined);
  await press(0);assert.equal((await read(.1)).armed,true);
  assert.deepEqual(doc.errors,[]);
}finally{await fs.writeFile(new URL('pad.json',import.meta.url),JSON.stringify(doc,null,2));await browser.close()}
