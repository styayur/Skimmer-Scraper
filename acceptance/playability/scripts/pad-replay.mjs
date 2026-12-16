// Run from the game checkout. Tests a standard virtual gamepad, never a physical input claim.
import { createRequire } from 'node:module';
import {resolve,join} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(resolve('package.json'));
const {chromium}=require('@playwright/test'),{preview}=require('vite');
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
const dir=resolve(process.argv[2]??'../pad');
const runs=[];
try{
 await mkdir(dir,{recursive:true});
 for(const id of ['celestial-archipelago','silk-expanse','luminous-subterra']){
  const errors=[];
  const page=await browser.newPage({viewport:{width:1152,height:648},locale:'zh-CN'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,r=>{errors.push(r.request().url());return r.abort()});
  await page.addInitScript(()=>{
    const pad={id:'Standard emulator',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
  const press=index=>page.evaluate(async i=>{
    const b=navigator.getGamepads()[0].buttons[i];
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    b.pressed=true;b.value=1;await frame();await frame();b.pressed=false;b.value=0;await frame();await frame();
  },index);
  const snap=()=>page.evaluate(()=>{
    const s=window.__SKIMMER_SCRAPER__.snapshot();
    return {t:s.runTime,camera:s.cameraMode,mode:s.mode,device:s.inputDevice,phase:s.glide.phase,companions:s.companions.length,
      impact:s.shieldImpacts,wing:s.companions.map(c=>c.impacts),controls:s.control,p:s.position}
  });
  const url=server.resolvedUrls.local[0]+'?gen=4&seed=507816&theme='+id;
  await page.goto(url);
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{timeout:60000});
  await page.waitForTimeout(400);
  await press(0);
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().mode==='running');
  const spawn=await snap();
  await press(4);
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().glide.phase==='GLIDING',null,{timeout:7500});
  const skim=await snap();
  await press(3);
  const view=await snap();
  await press(4);
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().glide.phase==='FLIGHT',null,{timeout:7500});
  await page.evaluate(()=>{const p=navigator.getGamepads()[0];p.buttons[7].value=1;p.buttons[7].pressed=true;p.axes[2]=.55});
  await page.waitForTimeout(240);
  const boost=await snap();
  await page.evaluate(()=>{const p=navigator.getGamepads()[0];p.buttons[7].value=0;p.buttons[7].pressed=false;p.axes[2]=0});
  await press(9);
  const pause=await snap();
  await press(9);
  const resume=await snap();
  runs.push({id,errors,spawn,skim,view,boost,pause,resume});
  await writeFile(join(dir,'input.json'),JSON.stringify({source:require(resolve('dist/build-info.json')).sourceCommit,physical:false,runs},null,2));
  assert.equal(spawn.device,'Gamepad · standard');
  assert.equal(skim.companions,3);
  assert.equal(view.camera,'cockpit');
  assert.equal(boost.controls.boost,true);
  assert.notEqual(boost.controls.yaw,0);
  assert.equal(pause.mode,'paused');
  assert.equal(resume.mode,'running');
  assert.deepEqual(errors,[]);
  console.log(id,skim.phase,view.camera,boost.phase,boost.controls.yaw,pause.mode,resume.mode);
  await page.close();
 }
} finally {await browser.close();await new Promise(done=>server.httpServer.close(done))}
