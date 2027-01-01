import {chromium} from '../game/node_modules/playwright/index.mjs';
import {readAtlas,atlasIdentity,atlasTile,makeAtlas} from '../consumer/node_modules/v2w-stream/memory.js';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const site='https://styayur.github.io/';
const out='joint-live',errors=[],trace=[];
const hash=b=>createHash('sha256').update(b).digest('hex');
const world=await readFile('editor/dist/build-manifest.json');
const app=JSON.parse(await readFile('game/dist/build-info.json'));
const version=JSON.parse(await readFile('consumer/lab.json'));
const title='v2w015-highport',seed=66107;
const browser=await chromium.launch({channel:'chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
await mkdir(out);
async function tab(url){
  const p=await browser.newPage({viewport:{width:1056,height:620},locale:'zh-CN'});
  p.setDefaultTimeout(180000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,256))});
  p.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])});
  console.log(url);
  await p.goto(site+url);
  return p;
}
const click=(p,id)=>p.locator('#'+id).click();
async function readDownload(p,id,file){
  const [item]=await Promise.all([p.waitForEvent('download'),click(p,id)]);
  await item.saveAs(out+'/'+file);
  const raw=await readFile(out+'/'+file);
  trace.push({file,sha256:hash(raw)});
  return JSON.parse(raw);
}
const shot=(p,id)=>p.screenshot({path:out+'/'+id+'.jpg',type:'jpeg',quality:92});
const open=async (p,id)=>{if(!await p.locator('#'+id).evaluate(e=>e.open))await click(p,id+' > summary')};
const editorReady=p=>p.waitForFunction(()=>window.v2w?.stats.tiles===81&&v2w.stats.near===9&&!v2w.stats.pending&&v2w.stats.frames>2&&!v2w.stats.lastFailure);
const gameReady=p=>p.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
try{
  const e=await tab('V2Wpro/?world=highport&seed='+seed+'&lang=zh');
  await editorReady(e);
  const manifest=await e.request.get(site+'V2Wpro/build-manifest.json');
  assert.equal(hash(await manifest.body()),hash(world));
  const fromEditor=async()=>readAtlas(await e.evaluate(()=>v2w.project.atlas));
  const parent=await fromEditor();
  assert.equal(atlasIdentity(parent),atlasIdentity(makeAtlas('highport',seed)));
  await click(e,'actions');await click(e,'genesis');await open(e,'flight-lab');
  await click(e,'run-evolution');
  const report=await readDownload(e,'save-evolution','evolution.json');
  assert.equal(report.generations.length,2);
  assert(report.generations.some(g=>g.trials.some(t=>t.origin==='transfer')));
  await shot(e,'01-transfer');
  await click(e,'apply-evolution');await editorReady(e);
  await open(e,'world-memory');
  const a=readAtlas(await readDownload(e,'save-atlas','ports.json'));
  const id=atlasIdentity(a);
  assert.deepEqual(a,readAtlas(report.atlas));
  assert.deepEqual(a,await fromEditor());
  assert(a.archive.some(x=>x.pilot&&!x.impacts)&&a.archive.some(x=>x.pilot&&x.impacts));
  await e.close();
  console.log('Two generations',a.theme,a.seed,a.archive.map(f=>[f.strategy,f.pilot?.wing,f.impacts]));
  async function lab(atlas,name){
    const p=await tab('Jielliuq/course/');
    await p.waitForFunction(()=>!document.querySelector('#play').disabled);
    await p.locator('#atlas').setInputFiles(out+'/'+name+'.json');
    await p.waitForFunction(()=>!document.querySelector('#play').disabled);
    const study=await readDownload(p,'report',name+'-study.json');
    assert.equal(study.engine,version.version);
    assert.equal(study.source,version.source);
    assert.equal(study.hz,120);
    assert.equal(study.archiveSize,atlas.archive.length);
    assert.equal(study.revision,atlasIdentity(atlas));
    assert.equal(study.stamps.length,21);
    for(const [key,digest] of study.stamps){
      const [x,z]=key.split(',').map(Number);
      assert.equal(atlasTile(atlas,x,z).fingerprint,digest);
    }
    assert.equal(study.runs[0].through,'CLEAR');assert.equal(study.runs[0].tail,'HIT');
    await click(p,'focus');await shot(p,'02-'+name);
    await click(p,'respond');
    await p.waitForFunction(()=>document.querySelector('#baseline').textContent.includes('B 为调整'));
    const revised=await readDownload(p,'report',name+'-revised.json');
    assert(revised.proposal&&revised.runs[1].tail==='CLEAR');
    await p.close();
    return {checkedTiles:study.stamps.length,witness:study.runs[0].witness,adjusted:revised.runs[1].tail};
  }
  const early=await lab(a,'ports');
  const g=await tab('Skimmer-Scraper/?theme=v2w015-shipyard&gen=4&seed=8131');
  await gameReady(g);
  assert.deepEqual(await g.evaluate(async()=>await (await fetch('build-info.json',{cache:'no-store'})).json()),app);
  await g.keyboard.press('u');
  await open(g,'coast-options');
  await g.locator('#coast-import').setInputFiles(out+'/ports.json');
  await g.waitForURL(/theme=v2w015-highport.*atlas=/);
  await gameReady(g);
  await g.keyboard.press('u');
  await open(g,'coast-options');
  await g.locator('#coast-director').selectOption('1');
  await g.locator('#coast-pilot').check();
  await g.keyboard.press('Escape');
  await click(g,'start-button');
  await g.waitForFunction(()=>{const s=window.__SKIMMER_SCRAPER__.snapshot();return s.runTime>=.65&&s.continuum?.cue});
  await shot(g,'03-suggestion');
  const snap=()=>g.evaluate(()=>{
    const s=window.__SKIMMER_SCRAPER__.snapshot();
    return {world:s.theme,seed:s.seed,runtime:s.runTime,impacts:s.shieldImpacts,fingerprint:s.worldFingerprint,
      guided:s.horizons?.following,passed:s.horizons?.passed,wing:s.continuum?.wing,
      input:s.debugInput,renderer:document.querySelector('#game-canvas').getContext('webgl2').getParameter(0x1f01),
      motion:s.motion.engine,covered:s.streaming?.coverageComplete};
  });
  const advice=await snap();
  assert(!advice.input&&!advice.guided&&advice.motion==='jielliuq/0.12.0'&&advice.world===title&&advice.seed===seed);
  assert.equal(advice.wing,67);
  await g.keyboard.press('j');
  await g.waitForFunction(()=>{const s=window.__SKIMMER_SCRAPER__.snapshot();return s.horizons?.following&&s.horizons.passed>=2});
  const guided=await snap();await shot(g,'04-powered');
  await g.keyboard.down('q');
  try{await g.waitForFunction(()=>!window.__SKIMMER_SCRAPER__.snapshot().horizons?.following)}
  finally{await g.keyboard.up('q')}
  const manual=await snap();
  for(const s of [advice,guided,manual])assert(s.covered&&s.impacts===0&&s.fingerprint===advice.fingerprint);
  await g.keyboard.press('u');await open(g,'coast-options');
  const flown=readAtlas(await readDownload(g,'coast-export','return.json'));
  assert.equal(atlasIdentity(flown),id);
  assert(flown.tick>a.tick&&flown.visits.length>0&&flown.archive.some(f=>!f.pilot&&f.passed>0));
  assert.deepEqual(flown.archive.filter(f=>f.pilot),a.archive);
  await g.close();
  const after=await lab(flown,'return');
  const again=await tab('V2Wpro/?world=shipyard&lang=zh');await editorReady(again);
  await click(again,'browse');await click(again,'import');
  await again.locator('input[type=file][accept*="json"]:visible').setInputFiles(out+'/return.json');
  await again.waitForFunction(t=>window.v2w?.project?.atlas?.tick===t,flown.tick);
  await editorReady(again);
  assert.deepEqual(readAtlas(await again.evaluate(()=>v2w.project.atlas)),flown);
  await click(again,'actions');await click(again,'genesis');await open(again,'world-memory');
  await shot(again,'05-return');
  assert.deepEqual(readAtlas(await readDownload(again,'save-atlas','returned-editor.json')),flown);
  assert.deepEqual(errors,[]);
  await writeFile(out+'/verification.json',JSON.stringify({app,world:JSON.parse(world).commit,version,browser:browser.version(),
    hardware:false,trace,early,advice,guided,manual,after,visits:flown.visits.length,tick:flown.tick,errors},null,2));
}finally{await browser.close()}
