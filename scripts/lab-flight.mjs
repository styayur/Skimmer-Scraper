// Usage: node scripts/lab-flight.mjs NEW_EVIDENCE_DIR PACKAGE_DIR...
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [out,...folders]=process.argv.slice(2);
assert(out && folders.length);
await mkdir(out);
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const captureTick=Number(process.env.LAB_CAPTURE_TICK??60);
assert(Number.isInteger(captureTick) && captureTick%12===0 && captureTick>=0 && captureTick<=336);
const branchCaptureTick=Number(process.env.LAB_BRANCH_TICK??captureTick);
assert(Number.isInteger(branchCaptureTick) && branchCaptureTick%12===0 && branchCaptureTick>=0 && branchCaptureTick<=336);
const report={captureTick,branchCaptureTick,browser:browser.version(),scope:'Chromium WebGL smoke',human:null,runs:[],errors:[]};
const save=()=>writeFile(join(out,'flight.json'),JSON.stringify(report,null,2));
try {
  const page=await browser.newPage({viewport:{width:1120,height:630},locale:'zh-CN'});
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,route=>route.abort());
  await page.addInitScript(()=>{
    localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free'}));
    localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count:3,formation:'wedge'}));
  });
  await page.goto(server.resolvedUrls.local[0]+'?lab&debug=1');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running',null,{timeout:90000});
  report.renderer=await page.evaluate(()=>{
    window.__SKIMMER_SCRAPER__.pause();
    const gl=document.querySelector('#game-canvas').getContext('webgl2');
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
  });
  for (const [i,folder] of [...folders,folders[0]].entries()) {
    const raw=await readFile(join(folder,'manifest.json'));
    const hash=createHash('sha256').update(raw).digest('hex');
    const {worldId,seed,assets}=JSON.parse(raw);
    const {routes}=JSON.parse(await readFile(join(folder,assets.find(a=>a.role==='motion').uri)));
    const started=Date.now();
    await page.locator('#lab-import input').setInputFiles(resolve(folder));
    await page.waitForFunction(hash=>{
      const msg=document.querySelector('#lab-import [role=alert]').textContent;
      if (msg && msg!=='读取中…') throw Error(msg);
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      return s.mode==='title' && s.localWorld?.manifest.id===hash && !msg;
    },hash,{timeout:60000});
    const row=await page.evaluate(()=>{
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      return {engine:s.motion.engine,reason:s.motion.reason,release:s.worldReleases.at(-1),name:s.localWorld.manifest.name};
    });
    report.runs.push(Object.assign(row,{seed,worldId,hash,loadMs:Date.now()-started,flights:[]}));
    assert.equal(row.engine,'legacy');
    assert.match(row.name,/EXPERIMENTAL \/ Legacy/);
    if (i) assert(row.release.bvhBefore>0 && row.release.bvhAfter===0 && row.release.rootChildrenAfter===0 &&
      row.release.disposedGeometryCount>0 && row.release.dynamicBvhAfter===0);
    if (i===folders.length) break;
    const origin=routes[0].points[0];
    const branch=routes.slice(1).find(r=>r.points[0].every((n,i)=>n===origin[i]));
    const trials=[['glide',routes[0]]];
    if (branch) trials.push(['branch',branch]);
    if (worldId==='silk-expanse' && [1000,16838,72271].includes(seed)) trials.push(['excursion',routes[0]]);
    // Add a second crossing wherever the launch surface has outgoing branches.
    if ((worldId!=='silk-expanse' && seed===16838) || process.env.LAB_CROSSING==='1') {
      const outgoing=routes.filter(r=>r.points[0].every((n,i)=>n===routes[0].points.at(-1)[i]));
      for(const r of outgoing) trials.push(['via-'+r.id,{...r,points:routes[0].points.concat(r.points.slice(1))}]);
      // This island has no route. Fly by input alone and capture its independent mesa.
      if (worldId==='celestial-archipelago' && seed===16838) trials.push(['island',{surfaceId:'mesa-8'}]);
    }
    if (process.env.LAB_DETOUR==='1') {
      assert.equal(worldId,'celestial-archipelago');
      assert.equal(seed,16838);
      trials.splice(0,trials.length,['return',{surfaceId:'port-120'}]);
    }
    for (const [kind,route] of trials) {
      const flight=await page.evaluate(async ({kind,route,captureTick,branchCaptureTick})=>{
        const game=window.__SKIMMER_SCRAPER__;
        await game.start();
        let s=game.snapshot(),gate=0;
        const sample=s=>({tick:Math.round(s.runTime*120),p:s.position,speed:s.speed,phase:s.glide.phase,
          id:s.glide.logicalSurfaceId??s.glide.surfaceId,d:s.surfaceDistance,shield:s.shieldImpacts,buffering:s.buffering,
          wings:s.companions.length,covered:s.companions.every(w=>w.deployed && !w.uncovered)});
        const trace=[sample(s)],inputs=[];
        const clamp=n=>Math.max(-1,Math.min(1,n));
        const free=kind==='excursion';
        const batches=kind==='return'?84:free?52:kind==='island'?45:kind.startsWith('via-')?78:34;
        for(let i=0;i<batches;i++) {
          const input={yaw:0,pitch:0,roll:0,boost:false,surface:'none'};
          const {position:p,velocity:v}=s;
          if(kind==='island' || kind==='return') {
            if(i<2) input.pitch=.20;
            if(i<9) input.yaw=.84;
            if(i===36) input.surface='capture';
            if(i===45) input.surface='release';
            if(i>=45) {
              const desired=Math.atan2(p.x,p.z+190);
              const delta=desired-s.attitude.yaw;
              const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
              input.yaw=clamp(turn*2.5);
              input.roll=clamp((clamp(turn*1.5)*1.22-s.attitude.roll)*3);
              if(i>=69 && s.glide.phase==='FLIGHT') input.surface='capture';
            }
          } else if(free) {
            if (i<29) {
              const pitch=i<9?0.38:i<24?-0.27:-0.10;
              input.pitch=clamp((pitch-s.attitude.pitch)*5);
            }
            if(i===29) input.surface='capture';
          } else {
            if(i*12===(kind==='branch'?branchCaptureTick:captureTick)) input.surface='capture';
            const points=route.points;
            while(gate<points.length-1 && Math.hypot(points[gate][0]-p.x,points[gate][2]-p.z)<30) gate++;
            const dx=points[gate][0]-p.x,dz=points[gate][2]-p.z;
            input.yaw=clamp(2*(v.z*dx-v.x*dz)/Math.max(1,dx*dx+dz*dz)/1.25);
          }
          inputs.push(input);
          s=await game.advance(0.1,{input});
          trace.push(sample(s));
          if (s.mode!=='running') throw Error('Interrupted flight');
        }
        game.pause();
        return {kind,target:route.surfaceId,inputs,trace,wings:s.companions.map(w=>({decisions:w.decisions,impacts:w.impacts}))};
      },{kind,route,captureTick,branchCaptureTick});
      row.flights.push(flight);
      const tail=flight.trace.at(-1);
      console.log(worldId,seed,kind,tail.phase,tail.id,tail.shield,tail.p);
      await save();
      await page.screenshot({path:join(out,i+'-'+kind+'.png')});
    }
  }
  assert.deepEqual(report.errors,[]);
  for (const row of report.runs) for (const {trace,target,wings,kind} of row.flights) {
    assert(trace.length>1);
    assert(trace.every((t,i)=>t.tick===i*12 && t.wings===3 && t.covered && !t.buffering && !t.shield));
    assert(wings.every(w=>w.decisions>0));
    assert(trace.filter(t=>t.phase==='GLIDING' && t.id===target).length>=5,row.worldId+' '+row.seed+' '+kind);
    if (kind==='return') {
      const island=trace.filter(t=>t.phase==='GLIDING' && t.id==='mesa-8');
      const port=trace.find(t=>t.phase==='GLIDING' && t.id===target);
      assert(island.length>=5 && port && trace.some(t=>t.tick>island.at(-1).tick && t.tick<port.tick && t.phase==='FLIGHT'));
      assert(trace.some(t=>t.tick>port.tick && t.phase==='GLIDING' && t.id==='span-e1'));
      assert(trace.at(-1).phase==='FLIGHT' && wings.every(w=>!w.impacts));
    }
    if (kind==='excursion') assert(trace.some(t=>t.d>20 && t.phase==='FLIGHT') && trace.at(-1).phase==='GLIDING');
  }
} finally {
  await save();
  await browser.close();
  await server.close();
}
