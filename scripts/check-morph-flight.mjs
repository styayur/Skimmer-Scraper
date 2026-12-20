// Invoke with a local preview URL, the original Jielliuq mesh and a fresh report directory.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [url,mesh,out] = process.argv.slice(2);
const original = JSON.parse(readFileSync('acceptance/joint-flight/topogenesis/integrated-946d2f7e/third-holdout/s-curve-661077278-cruise.json'));
const {experiment,schedule,releaseTick} = original;
const sha256 = createHash('sha256').update(readFileSync(mesh)).digest('hex');
assert.equal(sha256,original.sha256);
assert.equal(experiment.seed,661077278);
assert.equal(releaseTick,36);
mkdirSync(out,{recursive:true});
const browser = await chromium.launch({args:['--use-angle=d3d11','--enable-webgl','--ignore-gpu-blocklist']});
const report = {experiment,schedule,releaseTick,sha256,fixedHz:120,sampleMs:64,
  browser:browser.version(),input:'emulated standard gamepad LB',trace:[],errors:[]};
const page = await browser.newPage({viewport:{width:800,height:480},locale:'zh-CN'});
page.on('pageerror', error => report.errors.push(error.message));
try {
  await page.clock.install();
  await page.addInitScript(n => {
    localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count:n}));
    localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free',shield:true}));
    window.pad = {index:0,id:'Research pad',connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});
  },schedule.wingmates);
  await page.goto(url+'/?seed=334458&gen=2');
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  report.build = await (await page.request.get(url+'/build-info.json')).json();
  const library = async () => {
    if (!await page.locator('#local-world-library').isVisible()) await page.keyboard.press('u');
    const lib=page.locator('#local-world-library');
    if (!await lib.evaluate(el=>el.open)) await lib.locator(':scope > summary').click();
  };
  const identity = () => page.evaluate(() => {
    const w=window.__SKIMMER_SCRAPER__.snapshot().localWorld;
    return {id:w.manifest.id,spawn:w.spawn,variant:w.manifest.variant?.seed||0,
      bounds:w.manifest.bounds,collisionTriangles:w.manifest.collisionTriangles};
  });
  await library();
  await page.locator('#local-world-file').setInputFiles(mesh);
  await page.locator('#local-world-analyze').click();
  await page.locator('#local-world-apply').click();
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().localWorld);
  report.imported=await identity();
  assert.deepEqual(report.imported,original.imported);
  report.world={sha256,bytes:readFileSync(mesh).length,layoutSeed:await page.locator('#world-seed-input').inputValue()};
  assert.deepEqual(report.world,original.world);
  await library();
  await page.locator('#local-world-keep').click();
  await page.waitForFunction(()=>Object.values(sessionStorage).some(v=>v.includes('"replay":true')));
  await page.reload();
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
  if (!await page.evaluate(()=>!!window.__SKIMMER_SCRAPER__.snapshot().localWorld)) {
    await library();
    await page.locator('#local-world-load').click();
    await page.locator('#local-world-apply').click();
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().localWorld);
  }
  report.replayed=await identity();
  assert.deepEqual(report.imported,report.replayed);
  assert.equal(await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().companionSettings.count),2);
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+2000));
  await page.evaluate(()=>requestAnimationFrame(t=>{window.mark=t;}));
  await page.clock.runFor(16);
  const gap=await page.evaluate(()=>performance.now()-window.mark);
  if(gap) await page.clock.runFor(16-gap);
  await page.locator('#start-button').focus();
  await page.keyboard.press('Enter');
  await page.evaluate(()=>document.activeElement.blur());
  const sample=async()=>report.trace.push(await page.evaluate(()=>{
    const game=window.__SKIMMER_SCRAPER__,s=game.snapshot();
    return {time:s.runTime,position:s.position,speed:s.speed,phase:s.glide.phase,engine:s.motion.engine,
      clearance:s.surfaceDistance,impacts:s.shieldImpacts,mode:s.mode,shield:s.rules.shield,
      deployed:s.companions.filter(a=>a.deployed&&!a.uncovered).length,
      velocity:s.velocity,solidDistance:game.surface(s.position,90)?.distance??null};
  }));
  await sample();
  for(let i=0;i<releaseTick+schedule.postReleaseTicks;i++){
    await page.evaluate(([i,plan])=>{
      window.pad.axes[2]=i<plan.captureTick?plan.yawAxis:0;
      const pressed=i===plan.captureTick||i===plan.releaseTick;
      window.pad.buttons[4]={pressed,value:Number(pressed)};
    },[i,schedule]);
    await page.clock.runFor(64);
    await sample();
    if(i===18) await page.screenshot({path:join(out,'flight.png')});
  }
  await page.clock.resume();
  await page.keyboard.press('Escape');
  await library();
  await page.locator('#local-world-builtin').click();
  await page.locator('[data-world-id="builtin:city"]').click();
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().localWorld===null);
  report.returnedToBuiltin=true;
  [report.outcome,report.metrics]=JSON.parse(execFileSync('python',['-c',
    'import sys,json;sys.path.insert(0,"scripts");from flight_bench_metrics import summarize;print(json.dumps(summarize(json.load(sys.stdin))))'],
    {input:JSON.stringify(report)}));
  for(const [index,row] of report.trace.entries()){
    assert.equal(Math.round(row.time*120),Math.round(original.trace[index].time*120));
    assert.equal(row.engine,'jielliuq/0.6.0');
    assert.equal(row.shield,true);
  }
  assert.equal(report.trace[36].time.toFixed(3),'2.300');
  assert.equal(report.metrics.meetsDisposition,true);
  assert.equal(report.metrics.safeExit,true);
  console.log(report.metrics);
} catch (error) {
  await page.screenshot({path:join(out,'failure.png'),timeout:5000}).catch(()=>{});
  throw error;
} finally {
  writeFileSync(join(out,'flight.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
}
