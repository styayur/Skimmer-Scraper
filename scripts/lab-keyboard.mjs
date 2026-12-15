// Exercise the normal wall-clock frame loop. The bridge is read-only here.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join,resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [out,folder]=process.argv.slice(2);
assert(folder && out,'Usage: node scripts/lab-keyboard.mjs NEW_OUTPUT ARCHIPELAGO_16838');
await mkdir(out);
const raw=await readFile(join(folder,'manifest.json'));
const id=createHash('sha256').update(raw).digest('hex');
const report={manifest:id,mode:'Chromium keyboard smoke',human:null,errors:[]};
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
try {
  report.browser=browser.version();
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1120,height:630}});
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,r=>r.abort());
  const url=server.resolvedUrls.local[0];
  const ready=()=>page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='title');
  const sample=()=>page.evaluate(()=>{
    const s=window.__SKIMMER_SCRAPER__.snapshot();
    return {mode:s.mode,engine:s.motion.engine,world:s.localWorld?.manifest.id,flightSeconds:s.runTime,
      phase:s.glide.phase,surface:s.glide.logicalSurfaceId??s.glide.surfaceId,
      shield:s.shieldImpacts,speed:s.speed,release:s.worldReleases.at(-1)};
  });
  await page.goto(url+'?lab');
  await ready();
  const picker=page.locator('#lab-import input');
  await picker.setInputFiles(resolve(folder));
  await page.waitForFunction(id=>window.__SKIMMER_SCRAPER__.snapshot().localWorld?.manifest.id===id,id);
  assert.match(await page.locator('#lab-import').innerText(),/EXPERIMENTAL \/ Legacy/);
  report.installed=await sample();
  const bad=join(out,'incomplete');
  await mkdir(bad);
  await writeFile(join(bad,'manifest.json'),raw);
  await picker.setInputFiles(resolve(bad));
  await page.waitForFunction(()=>document.querySelector('#lab-import [role=alert]').textContent.includes('Missing'));
  report.rejected=await sample();
  assert.equal(report.rejected.world,id);
  await page.locator('#start-button').click();
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().runTime>=.45);
  report.before=await sample();
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().glide.phase==='GLIDING');
  report.contact=await sample();
  assert.equal(report.contact.engine,'legacy');
  assert.equal(report.contact.shield,0);
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().glide.phase==='FLIGHT');
  report.released=await sample();
  assert.equal(report.released.shield,0);
  await page.keyboard.press('Escape');
  await page.locator('#pause-menu').click();
  await ready();
  await page.locator('.title-worlds').click();
  assert.equal(await page.locator('#world-catalog-select option[value="district:experiment"]').count(),0);
  await page.locator('#world-catalog-select').selectOption('district:verdant-abyss');
  await page.locator('#world-catalog-open').click();
  await page.waitForFunction(id=>{
    const s=window.__SKIMMER_SCRAPER__.snapshot();
    return s.mode==='title' && s.localWorld?.manifest.id!==id && s.seed===630317;
  },id);
  report.back=await sample();
  assert.equal(report.back.release.bvhAfter,0);
  assert.equal(report.back.release.rootChildrenAfter,0);
  assert(!await page.evaluate(id=>JSON.stringify(localStorage).includes(id),id));
  await page.goto(url);
  await ready();
  assert.equal(await page.locator('#lab-import').count(),0);
  assert.notEqual((await sample()).world,id);
  assert.deepEqual(report.errors,[]);
  report.complete=true;
} finally {
  await writeFile(join(out,'keyboard.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
  await server.close();
}
console.log(report);
