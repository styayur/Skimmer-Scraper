// Local evidence only. Re-render recorded flight inputs in Chromium, at 4 ticks
// per output frame, cross-checking every 12th tick against the flight trace.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import assert from 'node:assert/strict';

const [out,...clips]=process.argv.slice(2);
assert(out && clips.length && clips.length%3===0,
  'Usage: node scripts/lab-video.mjs NEW_DIR FLIGHT_JSON KIND PACKAGE_DIR [...]');
await mkdir(out);
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const report={browser:browser.version(),scope:'simulation-time Chromium replay',fps:30,human:null,clips:[],errors:[]};
let frames=0;
try {
  const page=await browser.newPage({viewport:{width:1120,height:630},locale:'zh-CN'});
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,r=>r.abort());
  await page.addInitScript(()=>{
    localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free'}));
    localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count:3,formation:'wedge'}));
  });
  await page.goto(server.resolvedUrls.local[0]+'?lab&debug=1');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
  await page.evaluate(()=>window.__SKIMMER_SCRAPER__.pause());
  for(let i=0;i<clips.length;i+=3) {
    const [log,kind,folder]=clips.slice(i,i+3);
    const hash=createHash('sha256').update(await readFile(join(folder,'manifest.json'))).digest('hex');
    const {runs}=JSON.parse(await readFile(log,'utf8'));
    const {inputs,trace}=runs.find(r=>r.hash===hash).flights.find(f=>f.kind===kind);
    const clip={hash,kind,start:frames,frames:0,maxErrorM:0,checked:0};
    report.clips.push(clip);
    await page.locator('#lab-import input').setInputFiles(resolve(folder));
    await page.waitForFunction(hash=>{
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      return s.mode==='title' && s.localWorld?.manifest.id===hash;
    },hash);
    for(const [index,input] of inputs.entries()) for(let q=0;q<3;q++) {
      const step=await page.evaluate(async({input,first})=>{
        const game=window.__SKIMMER_SCRAPER__;
        if(first) await game.start();
        else game.resume();
        const s=await game.advance(4/120,{input});
        game.pause();
        await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
        return {p:s.position,id:s.glide.logicalSurfaceId??s.glide.surfaceId,phase:s.glide.phase,
          tick:Math.round(s.runTime*120),shield:s.shieldImpacts};
      },{input:q?{...input,surface:'none'}:input,first:index===0 && !q});
      assert.equal(step.tick,(index*3+q+1)*4);
      if(q===2) {
        const reference=trace[index+1];
        const error=Math.hypot(...['x','y','z'].map(axis=>reference.p[axis]-step.p[axis]));
        clip.maxErrorM=Math.max(error,clip.maxErrorM);
        assert(error<.001);
        for(const name of ['id','phase','tick','shield']) assert.equal(step[name],reference[name]);
        clip.checked++;
      }
      await page.screenshot({type:'jpeg',quality:94,path:join(out,String(frames).padStart(5,'0')+'.jpg')});
      frames++;
      clip.frames++;
    }
    console.log(clip);
  }
  assert.deepEqual(report.errors,[]);
  execFileSync(process.env.FFMPEG??'ffmpeg',['-v','error','-nostdin','-framerate','30','-i','%05d.jpg',
    '-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','flight.mp4'],{cwd:out});
  report.sha256=createHash('sha256').update(await readFile(join(out,'flight.mp4'))).digest('hex');
} finally {
  await writeFile(join(out,'video.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
  await server.close();
}
