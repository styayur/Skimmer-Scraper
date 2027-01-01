import {browserOptions} from './qualification/flight-recording.mjs';
// Staged inspection only. Run after the spatial Playwright suite with
// SKIMMER_SPATIAL_REPORT set to the same directory. Never record video here.
import { chromium } from 'playwright';
import { checkFrame } from './qualification/visible-frame.mjs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const root=process.env.SKIMMER_SPATIAL_REPORT;
assert(root,'Specify SKIMMER_SPATIAL_REPORT first');
const stats=[];
const reports=(await readdir(root)).filter(name=>name.endsWith('.json'));
assert.equal(reports.length,9);
const browser=await chromium.launch(browserOptions);
try {
  for(const name of reports){
    const {flight:{world},checks}=JSON.parse(await readFile(join(root,name),'utf8'));
    const folder=join(root,'views',world);
    await mkdir(folder,{recursive:true});
    const district=world==='vertical-core'||world==='verdant-abyss';
    const query='?seed=334458&gen=4&debug=1&spans=1&visual=mesh&'+(district?'district=':'theme=')+world;
    const page=await browser.newPage({viewport:{width:960,height:540}});
    await page.goto((process.env.BASE||'http://127.0.0.1:5168/')+query);
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
    await page.evaluate(()=>{
      const api=window.__SKIMMER_SCRAPER__;
      api.pause();
      api.setCameraMode('cockpit');
    });
    await page.addStyleTag({content:'#app > :not(#game-canvas) {visibility:hidden !important}'});
    const frames=[checks.low,checks.high,checks.underside,...checks.perimeter];
    const labels=['low','high','underside','south','east','north','west'];
    for(const [i,view] of frames.entries()){
      const s=await page.evaluate(async({x,y,z,pitch,yaw})=>{
        const api=window.__SKIMMER_SCRAPER__;
        await api.setPose({x,y,z},{pitch,yaw,roll:0});
        return api.snapshot();
      },view);
      assert.equal(s.theme,world);
      assert.equal(s.buffering,false);
      await page.waitForTimeout(320);
      const file=i+'-'+labels[i]+'.jpg';
      const bytes=await page.screenshot({path:join(folder,file),quality:86});
      stats.push(await checkFrame(page,bytes,world+'/'+file));
    }
    await page.close();
    console.log(world,frames.length);
  }
  assert.equal(stats.length,63);
  await writeFile(join(root,'views','luminance.json'),JSON.stringify(stats,null,2)+'\n');
} finally {await browser.close()}
