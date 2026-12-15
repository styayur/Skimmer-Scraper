import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const require=createRequire(resolve('package.json'));
const {chromium}=require('@playwright/test'),{preview}=require('vite');
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
const out=resolve(process.argv[2]??'../partner');
await mkdir(out,{recursive:true});
const report={build:require(resolve('dist/build-info.json')),browser:browser.version(),input:'Stock title, offline pinned GLB fixtures via normal catalog import, 50ms Playwright clock, keyboard, no corrections',runs:[]};
try {
 for(const [id,file] of [['switchyard',null],['continuum','v2w-continuum'],['relay-district','v2w-relay-district'],['contact-deck',null]]) {
  const revision=id==='switchyard'?require(resolve('src/world/kinetic/upstream.json')).sourceCommit+':examples/switchyard.glb':'7eb42fd3db2693989db7d3626101ed1b6e92e533:examples/contact.glb';
  const bytes=file?await readFile('tests/fixtures/'+file+'.glb'):execFileSync('git',['-C','../V2Wpro','show',revision]);
  const hash=createHash('sha256').update(bytes).digest('hex');
  const page=await browser.newPage({viewport:{width:1152,height:648},locale:'zh-CN'});
  const r={id,hash,requests:[],errors:[],frames:[]};report.runs.push(r);
  page.on('pageerror',e=>r.errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,async route=>{
   r.requests.push(route.request().url());
   if(route.request().url()!==r.pin)return route.abort();
   await route.fulfill({body:bytes,contentType:'model/gltf-binary'});
  });
  await page.goto(server.resolvedUrls.local[0]+'?catalog='+id+'&seed=334458');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{timeout:60000});
  const [pin,sha]=(await page.locator('#partner-world-pin').textContent()).split(' · SHA-256 ');
  assert.equal(sha,hash);r.pin=pin;
  assert.deepEqual(r.requests,[]);
  await page.locator('#partner-world-import').click();
  await page.locator('#local-world-config').waitFor({timeout:60000});
  await page.locator('#local-world-save').setChecked(false);
  await page.locator('#local-world-apply').click();
  await page.waitForFunction(()=>!!window.__SKIMMER_SCRAPER__.snapshot().localWorld);
  await page.waitForTimeout(500);
  const here=Date.now();await page.clock.install({time:here});await page.clock.pauseAt(here+300);
  await page.evaluate(()=>{window.__SKIMMER_SCRAPER__.start()});
  for(let k=0;k<180;++k){
   if(await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().mode==='running'))break;
   await page.clock.runFor(16);await page.waitForTimeout(10);
  }
  const encoder=spawn(process.env.FFMPEG??'ffmpeg',['-nostdin','-loglevel','error','-y','-f','image2pipe','-framerate','20','-vcodec','mjpeg','-i','-','-vf','format=yuv420p','-c:v','libx264','-preset','fast','-crf','18','-movflags','+faststart',join(out,id+'.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const closed=once(encoder,'close');
  try{
   for(let i=0;i<120;i++){
    if(i===2||i===55)await page.keyboard.press('Space');
    if(i===65)await page.keyboard.down('ArrowUp');
    if(i===73)await page.keyboard.up('ArrowUp');
    if(i===81)await page.keyboard.down('ArrowLeft');
    if(i===90)await page.keyboard.up('ArrowLeft');
    await page.clock.runFor(50);
    const row=await page.evaluate(()=>{
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      return {id:s.localWorld?.manifest.id,engine:s.motion.engine,t:s.runTime,p:s.position,v:s.speed,mode:s.mode,phase:s.glide.phase,impacts:s.shieldImpacts,wings:s.companions.map(w=>w.impacts)}
    });
    r.frames.push(row);assert.equal(row.id,hash);assert.equal(row.mode,'running');
    const frame=await page.screenshot({type:'jpeg',quality:92});
    if([0,17,54,86,116].includes(i))await writeFile(join(out,id+'-'+(i===0?'start':i)+'.jpg'),frame);
    if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');
   }
  }finally{encoder.stdin.end();assert.equal((await closed)[0],0)}
  console.log(id,r.frames.at(-1).t,r.frames.at(-1).impacts, r.frames.at(-1).wings,[...new Set(r.frames.map(t=>t.phase))]);
  assert.deepEqual(r.errors,[]);assert.deepEqual(r.requests,[pin]);await page.close();
 }
}finally{await writeFile(join(out,'partner.json'),JSON.stringify(report,null,2));await browser.close();await new Promise(done=>server.httpServer.close(done))}
