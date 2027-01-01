import {browserOptions} from './qualification/flight-recording.mjs';
// Matched short WebGL samples. Keep wall intervals, not smoothed FPS.
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser=await chromium.launch(browserOptions);
const samples=[];
try {
  for(const world of ['city','silk-expanse','celestial-archipelago','luminous-subterra']){
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    await page.goto(process.env.BASE+'?seed=334458&gen=4&theme='+world);
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
    await page.click('#start-button');
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().mode==='running');
    await page.keyboard.press('Space');
    const sample=await page.evaluate(async()=>{
      const build=await fetch('./build-info.json').then(r=>r.json());
      const gl=document.getElementById('game-canvas').getContext('webgl2');
      const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
      let prev=performance.now();
      const ms=[], frames=[];
      for(;;){
        await new Promise(requestAnimationFrame);
        const now=performance.now(),s=window.__SKIMMER_SCRAPER__.snapshot();
        if(s.mode!=='running'||now-prev>5000)throw Error('Sample interrupted');
        if(s.runTime>1)ms.push(+(now-prev).toFixed(2));
        if(s.runTime>=frames.length)frames.push({p:s.position,phase:s.glide.phase,draws:s.render.calls,
          triangles:s.render.triangles,impacts:s.shieldImpacts,buffering:s.buffering});
        prev=now;
        if(s.runTime>8)break;
      }
      const sorted=[...ms].sort((a,b)=>a-b);
      return {world:window.__SKIMMER_SCRAPER__.snapshot().theme,build,renderer,ua:navigator.userAgent,
        ms,frames,median:sorted[Math.floor(ms.length*.5)],p95:sorted[Math.floor(ms.length*.95)]};
    });
    assert.equal(sample.world,world);
    console.log(world,sample.renderer,sample.ms.length,sample.median,sample.p95);
    samples.push(sample);
    await page.close();
  }
  await writeFile(process.env.OUT,JSON.stringify(samples,null,2)+'\n');
}finally{await browser.close()}
