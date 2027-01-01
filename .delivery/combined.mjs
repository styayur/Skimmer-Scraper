// The centre trajectory comes from this production visit. The two flanking
// trajectories are independent 120 Hz simulations, identified in the source.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {chromium} from '../game/node_modules/playwright/index.mjs';
import {ChunkedWorldAdapter} from '../game/vendor/jielliuq-frontier/runtime/dist/three.js';
import {repairTidalFlights} from '../consumer/node_modules/v2w-stream/repair.js';
const out='linked-live/',errors=[],rows=[];
const browser=await chromium.launch({channel:'chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const json=async name=>JSON.parse(await readFile(name));
const click=(p,id)=>p.locator('#'+id).click();
async function collect(p,id,file){
  const [dl]=await Promise.all([p.waitForEvent('download'),click(p,id)]);
  await dl.saveAs(out+file);
  return json(out+file);
}
async function show(url){
  const page=await browser.newPage({viewport:{width:936,height:600},locale:'zh-CN'});
  page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))});
  await page.goto('https://styayur.github.io/'+url);
  return page;
}
try{
  for(const [theme,seed] of [['snowmelt',8131],['estuary',8207]]){
    const prefix=theme+'-combined';
    const inputs=[out+theme+'-original-flight.json',...['left','right'].map(side=>
      'game/acceptance/continuum/tidal/calibration/'+theme+'-'+side+'-simulated-flight.json')];
    const records=await Promise.all(inputs.map(json));
    const margin=.35;
    const check=repairTidalFlights(records,ChunkedWorldAdapter,{margin,runout:48,steering:0});
    assert.equal(check.status,'REPAIRED');
    const site=await show('Skimmer-Scraper/?theme=v2w013-'+theme+'&seed='+seed+'&gen=4');
    await site.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
    await site.keyboard.press('u');await click(site,'coast-options summary');await click(site,'tidal-compare');
    await site.locator('#tidal-files').setInputFiles(inputs);
    await click(site,'tidal-solve');
    await site.locator('#tidal-sample-retry').waitFor();
    const plan=await collect(site,'tidal-save',prefix+'-game.json');
    assert.deepEqual(plan,check.repair);
    await site.locator('#tidal-evaluation').scrollIntoViewIfNeeded();
    await site.screenshot({path:out+prefix+'-game.jpg',quality:90});
    const explanation=await site.locator('#tidal-evaluation').innerText();
    assert.equal(explanation.includes('植被'),theme==='snowmelt');
    await site.locator('#tidal-margin').selectOption('preserve');
    await click(site,'tidal-solve');
    await site.locator('#tidal-sample-retry').waitFor();
    const preserved=await collect(site,'tidal-save',prefix+'-preserve.json');
    assert(!((await site.locator('#tidal-evaluation').innerText()).includes('植被')));
    await site.close();
    const editor=await show('V2Wpro/?world=shipyard&lang=zh');
    await editor.waitForFunction(()=>window.v2w?.stats.near===9&&!v2w.stats.pending);
    await click(editor,'actions');await click(editor,'tidal-replay');
    await editor.locator('#repair-files').setInputFiles(inputs);
    await editor.locator('#repair-margin').fill(String(margin));await editor.locator('#repair-runout').check();
    await click(editor,'solve-repair');await editor.locator('#apply-repair').waitFor();
    const assessment=await collect(editor,'save-repair-study',prefix+'-study.json');
    assert.equal(assessment.forecast.checked,check.forecast.checked);
    assert.equal(assessment.checked,check.checked);
    await click(editor,'apply-repair');
    const independent=await collect(editor,'save-active-repair',prefix+'-editor.json');
    assert.deepEqual(independent,plan);
    await editor.close();
    rows.push({theme,inputs,margin,observed:check.checked,projected:check.forecast.checked,
      allThreeMatch:true,explanation,preserved});
  }
  assert.deepEqual(errors,[]);
  await writeFile(out+'combined.json',JSON.stringify({software:true,rows,errors},null,2));
}finally{await browser.close()}
