// Usage after both builds: node scripts/tidal-reflight.mjs <trusted V2Wpro checkout> <new evidence directory> [V2Wpro build]
// Visit the same two valleys as tidal-repair.mjs. Keep its steering policy,
// shield, speed, route and 42 m excursion. Only the input clock is different:
// the browser accepts keyboard changes every four fixed simulation ticks.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from '@playwright/test';
import {crossingPath} from '#v2w-tidal/flight';
import {tidalKey} from '#v2w-tidal/tidal';
import {ChunkedWorldAdapter} from '#jielliuq-frontier/three';
import {repairedTidalTile} from '#v2w-mnemosyne/repair-tile';
import {studyTidalFlight} from '#v2w-mnemosyne/study';

// C2_RECORDED=1 replays the observed path with no straight-line prediction.
// C2_SWIFT=1 reduces display work on CPU-only WebGL machines.
// C2_PRODUCTION=1 checks the two fixed Pages deployments against released
// Skimmer dist/ and the V2Wpro checkout. Neither local server is started.
const [checkout,out,editor]=process.argv.slice(2);
const runout=process.env.C2_RECORDED==='1'?0:48;
const margin=runout ? .35 : .12;
assert(checkout&&out,'Provide a trusted V2Wpro checkout and a new evidence directory');
const {serve}=await import(pathToFileURL(resolve(checkout,'src/server.js')));
const {studyTidalFlight:review}=await import(pathToFileURL(resolve(checkout,'sdk.js')));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const dump=(path,obj)=>writeFile(path,JSON.stringify(obj,null,2)+'\n');
const source=await read('dist/build-info.json');
assert.equal(source.dirty,false);
assert.match(source.sourceCommit,/^[a-f0-9]{40}$/);
await mkdir(out);
const sitePath=editor??join(checkout,'dist');
const editorSha256=sha(await readFile(join(sitePath,'app.js')));
const production=process.env.C2_PRODUCTION==='1'
  ? await (await import('./tidalDeployment.ts')).productionSites(checkout,sitePath,editorSha256)
  : undefined;
const game=production?.game??await serve('dist'),site=production?.site??await serve(sitePath);
const navigate=production?.navigate??((_page,_url,action)=>action());
const browser=await chromium.launch({channel:'chromium',args:['--enable-unsafe-swiftshader']});
const errors=[];
const rows=[];
const offset=42;
const software=process.env.C2_SWIFT==='1';
async function open(url){
  const page=await browser.newPage({viewport:{width:784,height:442},deviceScaleFactor:software ? .6 : 1,locale:'zh-CN'});
  page.setDefaultTimeout(150000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))});
  await navigate(page,url,()=>page.goto(url));
  return page;
}
const gameReady=page=>page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{polling:200});

async function fly(page,theme,seed,prefix,plan){
  console.log('starting',prefix);
  const path=crossingPath(theme,seed);
  const targets=Array.from({length:600},(_,i)=>{
    const z=200-i,[x,y]=path(z),u=Math.min(1,Math.max(0,(39-z)/119));
    return [x+offset*u*u*(3-2*u),y+10];
  });
  await page.bringToFront();
  const download=page.waitForEvent('download',{timeout:450000});
  download.catch(()=>{});
  const result=await page.evaluate(async({targets,software})=>{
    // On software renderers coalesce onscreen updates during advance().
    // The game still consumes every fixed tick. Restore the real rAF before
    // opening the review and recording the page. No frame-rate metric here.
    const draw=window.requestAnimationFrame;
    if(software)window.requestAnimationFrame=cb=>draw.call(window,()=>{
      setTimeout(()=>cb(performance.now()),750);
    });
    const game=window.__SKIMMER_SCRAPER__;
    await game.start();
    const down=new Set(),events=[],samples=[];
    function key(code,press,tick){
      if(down.has(code)===press)return;
      if(press)down.add(code);else down.delete(code);
      window.dispatchEvent(new KeyboardEvent(press?'keydown':'keyup',{code,cancelable:true}));
      events.push([tick,code,press]);
    }
    // All motion, coverage, collision, shield and camera work remains in the
    // running client. No scripted pose, direct control input or replayed log.
    let tick=68,s=await game.advance(tick/120);
    while(s.mode==='running'&&s.position.z>-232&&!s.shieldImpacts&&tick<1080){
      if(Math.abs(s.runTime*120-tick)>1e-6)throw Error('Input clock drift at '+tick);
      if(tick%12===8)samples.push([tick,s.position,s.speed]);
      const look=Math.max(36,s.speed*.6);
      const [a,b]=targets[Math.round(200-s.position.z+look)];
      const x=a-s.position.x,y=b-s.position.y;
      function steer(a,b,e,c,k){
        const residual=e-c*Math.abs(c)*k/10.4;
        key(a,residual>.008,tick);key(b,residual<-.008,tick);
      }
      steer('KeyS','KeyW',Math.atan2(y,Math.hypot(look,x))-s.attitude.pitch,s.control.pitch,1.18);
      steer('KeyQ','KeyE',-Math.atan2(x,look)-s.attitude.yaw,s.control.yaw,.56);
      tick+=4;
      s=await game.advance(4/120);
    }
    for(const code of down)key(code,false,tick);
    window.requestAnimationFrame=draw;
    for(const code of ['KeyK','KeyI']){
      window.dispatchEvent(new KeyboardEvent('keydown',{code,cancelable:true}));
      window.dispatchEvent(new KeyboardEvent('keyup',{code,cancelable:true}));
    }
    return {events,samples,tick,theme:s.theme,seed:s.seed,rules:s.rules,engine:s.motion.engine,
      final:s.position,at:s.runTime,speed:s.speed,coverage:s.streaming.coverageComplete,
      fingerprint:s.worldFingerprint,repair:s.repair,debug:s.debugInput,impacts:s.shieldImpacts};
  },{targets,software});
  const pathLog=prefix+'-flight.json';
  await (await download).saveAs(pathLog);
  const bytes=await readFile(pathLog),log=JSON.parse(bytes);
  const panel=page.locator('#tidal-study[data-result]');
  await panel.waitFor();
  const state=await panel.getAttribute('data-result');
  const report=review(log,ChunkedWorldAdapter,{revise:true});
  await dump(prefix+'-audit.json',report);
  await dump(prefix+'-controls.json',result);
  const summary={...result,sha256:sha(bytes),state,status:report.trials[0],impacts:log.impacts};
  delete summary.events;delete summary.samples;
  console.log(prefix,JSON.stringify(summary));
  await page.screenshot({path:prefix+'.jpg',quality:88});
  assert.deepEqual(studyTidalFlight(log,ChunkedWorldAdapter,{revise:true}),report);
  assert.equal(log.theme,theme);
  assert.equal(result.theme,tidalKey(theme));
  assert.equal(log.seed,seed);
  assert.equal(result.seed,seed);
  assert.equal(log.engine,'jielliuq/0.10.0');
  assert.equal(log.engine,result.engine);
  assert.equal(log.format,plan?'v2w-tidal-flight/2':'v2w-tidal-flight/1');
  assert.equal(log.truncated,false);
  assert.equal(log.opening,0);
  assert.equal(log.hz,120);
  assert.equal(result.debug,false);
  assert.equal(result.coverage,true);
  assert.equal(result.rules.shield,true);
  assert.deepEqual(result.repair,plan);
  assert.deepEqual(log.repair,plan);
  assert.equal(log.positions.length,result.tick+1);
  assert.equal(report.impactAudit.reproduced,log.impacts.length);
  assert.deepEqual(report.impactAudit.unresolved,[]);
  if(plan){
    assert.equal(state,log.impacts.length?'hold':'clear');
    assert.equal(await panel.locator('a').count(),0);
    assert.equal(report.revision,null);
    assert.equal(report.trials.length,1);
    assert.deepEqual(report.repair,plan);
  }else{
    assert.equal(state,'revision');
    assert.equal(summary.status.chord,'attempted');
    assert.equal(summary.status.editable,true);
    assert.equal(summary.status.tick,log.impacts[0]);
  }
  return {log,pathLog,summary,report,result};
}

// Compare the editor's actual static GLB accessors with the local generator
// used in both near rendering and collision, including unmodified neighbours.
function verifyCorridor(bytes,plan){
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const n=bytes.readUInt32LE(12);
  const doc=JSON.parse(bytes.toString('utf8',20,20+n));
  assert.deepEqual(doc.extras.rules,{opening:plan.opening,edits:plan.edits});
  const keys=new Set();
  let vertices=0;
  for(const {mesh,name,translation} of doc.nodes){
    const [,x,z]=name.split(' ').map(Number);
    assert.deepEqual(translation,[220*x,0,220*z]);
    const {attributes}=doc.meshes[mesh].primitives[0];
    const {bufferView,count,componentType}=doc.accessors[attributes.POSITION];
    assert.equal(componentType,5126);
    const {byteOffset,byteLength}=doc.bufferViews[bufferView];
    assert.equal(byteLength,12*count);
    const start=28+n+byteOffset;
    const tile=repairedTidalTile(plan.theme,plan.seed,x,z,false,plan);
    assert(bytes.subarray(start,start+byteLength).equals(Buffer.from(tile.positions.buffer)),name);
    keys.add(x+','+z);
    vertices+=count;
  }
  for(const {cell} of plan.edits)for(const x of [-1,0,1])for(const z of [cell-1,cell,cell+1])
    assert(keys.has(x+','+z));
  return {sha256:sha(bytes),tiles:keys.size,vertices};
}
async function editorCheck(flight,prefix,patched=false){
  const page=await open(site.url);
  const click=id=>page.locator('#'+id).click();
  async function download(id,target){
    const [file]=await Promise.all([page.waitForEvent('download'),click(id)]);
    await file.saveAs(target);
    return readFile(target);
  }
  try{
    await page.waitForFunction(()=>window.v2w?.stats.near===9&&!window.v2w.stats.pending);
    await click('actions');
    await click('tidal-replay');
    await page.locator('#repair-files').setInputFiles(flight.pathLog);
    if(runout&&!patched){
      await page.locator('#repair-margin').fill(String(margin));
      await page.locator('#repair-runout').check();
    }
    await click('solve-repair');
    await page.locator(patched?'#reflight-result':'#apply-repair').waitFor();
    const study=JSON.parse(await download('save-repair-study',prefix+'-editor.json'));
    if(patched){
      assert.deepEqual(study,flight.report);
      await page.locator('#reflight-result').scrollIntoViewIfNeeded();
      await page.screenshot({path:prefix+'-editor.jpg',quality:88});
      return;
    }
    assert.equal(study.status,'REPAIRED');
    assert.equal(study.tube.margin,margin);
    assert.equal(study.forecast?.ticks??0,runout);
    if(runout)assert.equal(study.forecast.checked,runout*flight.log.impacts.length);
    assert.equal(study.checked,flight.log.positions.length-1+flight.log.attempts.length);
    assert.equal(study.contacts[0].tick,flight.log.impacts[0]);
    await click('apply-repair');
    const file=prefix+'-repair.json';
    const plan=JSON.parse(await download('save-active-repair',file));
    assert.deepEqual(plan,study.repair);
    const glb=verifyCorridor(await download('save-active-glb',prefix+'.glb'),plan);
    await page.locator('#active-rib').scrollIntoViewIfNeeded();
    await page.screenshot({path:prefix+'-editor.jpg',quality:88});
    return {plan,file,glb,forecast:study.forecast};
  }finally{await page.close()}
}
async function changeWorld(page,file){
  await page.bringToFront();
  await page.keyboard.press('Escape');
  const spawn=await page.evaluate(async()=>{
    const game=window.__SKIMMER_SCRAPER__,start=performance.now();
    await game.title();
    const s=game.snapshot();
    return {mode:s.mode,coverage:s.streaming.coverageComplete,
      fatal:!document.querySelector('#webgl-error').hidden,ms:Math.round(performance.now()-start)};
  });
  console.log('returned to spawn',spawn);
  assert.equal(spawn.mode,'title');
  assert.equal(spawn.fatal,false);
  assert.equal(spawn.coverage,true);
  await page.keyboard.press('u');
  const details=page.locator('#coast-options summary');
  if(!await page.locator('#tidal-import').isVisible())await details.click();
  if(file)await page.locator('#tidal-import').setInputFiles(file);
  const link=page.locator(file?'#tidal-retry':'#tidal-original');
  await link.waitFor();
  const url=new URL(await link.getAttribute('href'));
  assert.equal(url.search,new URL(page.url()).search);
  assert.equal(Boolean(url.hash),Boolean(file));
  await navigate(page,url.href,()=>Promise.all([page.waitForEvent('domcontentloaded'),link.click()]));
  await gameReady(page);
  assert.equal(page.url(),url.href);
  const fingerprint=await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().worldFingerprint);
  return {fingerprint,spawn};
}
try{
  for(const [theme,seed] of [['snowmelt',8131],['estuary',8207]]){
    const page=await open(game.url.replace(/\/$/,'')+'/?theme='+tidalKey(theme)+'&gen=4&seed='+seed);
    try{
      await gameReady(page);
      const renderer=await page.evaluate(()=>{
        const gl=document.querySelector('#game-canvas').getContext('webgl2');
        const info=gl.getExtension('WEBGL_debug_renderer_info');
        return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
      });
      const base=join(out,theme);
      const before=await fly(page,theme,seed,base+'-original');
      const {file,plan,glb,forecast}=await editorCheck(before,base+'-original');
      const {fingerprint:edited,spawn:originalSpawn}=await changeWorld(page,file);
      assert.notEqual(edited,before.summary.fingerprint);
      const after=await fly(page,theme,seed,base+'-revised',plan);
      assert.equal(edited,after.summary.fingerprint);
      await editorCheck(after,base+'-revised',true);
      const t=before.log.impacts[0];
      assert.deepEqual(after.log.positions.slice(0,t),before.log.positions.slice(0,t));
      assert.deepEqual(after.log.positions[t],before.log.attempts[0].target);
      for(const k of ['events','samples']){
        const prefix=r=>r.result[k].filter(row=>row[0]<t);
        assert.deepEqual(prefix(before),prefix(after));
      }
      const {fingerprint:restored,spawn:revisedSpawn}=await changeWorld(page);
      assert.equal(restored,before.summary.fingerprint);
      assert.deepEqual(errors,[]);
      rows.push({theme,seed,offset,renderer,glb,plan,forecast,before:before.summary,after:after.summary,
        originalSpawn,revisedSpawn,restored});
      if(production){
        assert.equal(game.visits,3*rows.length);
        assert.equal(site.visits,2*rows.length);
      }
      await dump(join(out,'reflight.json'),{source,editorSha256,...(production&&{production:{game,site}}),
        browser:browser.version(),software,runout,margin,errors,rows});
    }catch(e){
      console.error(errors);
      await page.screenshot({path:join(out,theme+'-failure.jpg')}).catch(()=>{});
      throw e;
    }finally{await page.close()}
  }
  if(runout)for(const {after} of rows){
    assert.equal(after.status.status,'NO_CONTACT');
    assert.equal(after.impacts.length,0);
    assert(after.final.z<=-232);
  }
}finally{await browser.close();if(!production){site.close();game.close()}}
