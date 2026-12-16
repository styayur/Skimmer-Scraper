// Local client. Pose reset is restricted to the separate post-flight revisit check.
import {createRequire} from 'node:module';const require=createRequire(process.cwd()+'/package.json');const {chromium}=require('@playwright/test');
const {createServer,preview}=require('vite');
import { once } from 'node:events';
import { mkdir,writeFile,readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync,spawn } from 'node:child_process';
const {themes}=await import(process.cwd().replaceAll('\\','/').replace(/^/,'file:///')+'/node_modules/v2w-stream/index.js');

// Capture rendered browser frames at exactly six simulation ticks per frame.
// This is a replay clock. Do not derive GPU performance from it.
async function recordVideo(page,id,run,out) {
  const encoder=spawn(process.env.FFMPEG??'ffmpeg',['-nostdin','-loglevel','error','-y','-f','image2pipe',
    '-framerate','20','-vcodec','mjpeg','-i','-','-vf','format=yuv420p','-c:v','libx264','-preset','fast',
    '-crf','18','-movflags','+faststart',join(out,id+'.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const closed=once(encoder,'close');
  const schedule=JSON.parse(await readFile('tests/fixtures/verdant-schedules.json','utf8')).riftline;
  const attached=themes.includes(id)||id==='vertical-core'||id==='kinetic-city';
  const canyon=id==='verdant-abyss';
   const frameCount=id==='celestial-archipelago'?95:155;
 if(id==='celestial-archipelago'){
   run.probe={p:{x:136,y:92,z:-1868},angles:{pitch:.05,yaw:-Math.PI/2}};
   await page.evaluate(async ({p,angles})=>window.__SKIMMER_SCRAPER__.setPose(p,angles),run.probe);
 }
  try {
    for(let i=0;i<frameCount;i++) {
      const island=id==='celestial-archipelago';
      const input={yaw:0,pitch:island?(i>=22&&i<27?-.28:0):i>=7&&i<32?1:i>=90&&i<113?-1:0,roll:0,boost:false,
         surface:island?(i===3||i===30?'capture':i===14?'release':'none'):'none'};      const row=await page.evaluate(async input=>{
        const g=window.__SKIMMER_SCRAPER__;
        if(g.snapshot().glide.phase==='FLIGHT' && input.surface==='release')input.surface='none';
        const s=await g.advance(.05,{input});
        if(s.mode!=='running')throw Error('flight stopped');
        return {tick:Math.round(s.runTime*120),p:s.position,v:s.speed,phase:s.glide.phase,id:s.glide.logicalSurfaceId,
          d:s.surfaceDistance,impacts:s.shieldImpacts,input,wings:s.companions.map(w=>[w.decisions,w.impacts,w.deployed,!w.uncovered])};
      },input);
      run.trace.push(row);
      const frame=await page.screenshot({type:'jpeg',quality:92});
      if([4,14,23,29,38,44,55,61,68,72,82,88,94,115,140].includes(i))await writeFile(join(out,id+'-'+i+'.jpg'),frame);
      if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');
    }
  } finally {encoder.stdin.end();if((await closed)[0]!==0)throw Error('video encode failed')}
}

async function traverse(page,run,duration) {
  const home=await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().chunkStates.filter(c=>c.fingerprint!=null));
  const sign=run.seed%2?1:-1;
  for(let second=0;second<duration;second+=3) {
    const t=second%60;
    const input={yaw:t===9||t===39?.38*sign:0,pitch:t===3?.26:t===24?-.27:0,roll:0,
      boost:second%30<21,surface:second===0?'capture':second===3?'release':'none'};
    const row=await page.evaluate(async ({input,amount})=>{
      const g=window.__SKIMMER_SCRAPER__;
      const s=await g.advance(amount,{input});
      if(s.mode!=='running') throw Error('flight stopped');
      return {tick:Math.round(s.runTime*120),p:s.position,velocity:s.velocity,v:s.speed,phase:s.glide.phase,
        d:s.surfaceDistance,impacts:s.shieldImpacts,buffering:s.buffering,origin:s.renderOrigin,stream:s.streaming,
        heap:performance.memory?.usedJSHeapSize,render:s.render,input,
        focus:s.chunkStates.filter(c=>c.state==='ACTIVE').map(c=>[c.key,c.fingerprint,c.layout]),
        wings:s.companions.map(w=>[w.decisions,w.impacts,w.deployed,!w.uncovered])};
    },{input,amount:Math.min(3,duration-second)});
    run.trace.push(row);
    if(second%30===0)console.log(run.id,second,row.p,row.stream.loadedChunks,row.impacts);
    if(second%60===0)await page.screenshot({path:join(out,run.id+'-at-'+(second+3)+'.jpg'),quality:91});
  }
  await revisit(page,run,home);
}

// Bounded feedback pilot for the comparative long-flight test. Uses normal
// pitch and yaw controls. Queries the same loaded solids visible to the host.
async function steer(page,run,duration,goal) {
  const home=await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().chunkStates.filter(c=>c.fingerprint!=null));
  for(let second=0;second<duration;second+=5) {
    const rows=await page.evaluate(async ({second,goal})=>{
      const g=window.__SKIMMER_SCRAPER__,rows=[];
      const clip=(x,lim=1)=>Math.max(-lim,Math.min(lim,x));
      const wrap=t=>Math.atan2(Math.sin(t),Math.cos(t));
      let s=g.snapshot();
      for(let i=0;i<15;i++){
        const t=second+i/3,p=s.position,a=s.attitude;
        const center=110+220*Math.round((p.x-110)/220);
        const course=t<3?0:goal===0?clip((p.x-center)/105,.44):goal;
        const level=139+8*Math.sin(t*.25);
        let best=-Infinity,chosen={yaw:0,pitch:0};
        const desiredPitch=clip((level-p.y)/110,.36);
        const turn=clip(wrap(course-a.yaw),.21);
        const climb=clip(desiredPitch-a.pitch,.32);
        for(const dx of [0,-.15,.15])for(const dy of [0,-.18,.18,-.34,.34]){
          const dYaw=clip(turn+dx,.21),dPitch=clip(climb+dy,.34);
          const yaw=a.yaw+dYaw,pitch=a.pitch+dPitch;
          let cost=1.7*Math.abs(wrap(course-yaw))+2.6*Math.abs(desiredPitch-pitch)+.4*(Math.abs(dYaw)+Math.abs(dPitch));
          let closest=36;
          for(let d=9;d<=144;d+=9){
            const f=Math.min(1,d/(.49*s.speed));
            const u=a.yaw+dYaw*f,v=a.pitch+dPitch*f;
            const q={x:p.x-d*Math.sin(u)*Math.cos(v),y:p.y+d*Math.sin(v),z:p.z-d*Math.cos(u)*Math.cos(v)};
            const h=g.surface(q,36)?.distance??36;
            closest=Math.min(closest,h);
            cost+=Math.max(0,19-h)**2*.004*(1-d/172);
          }
          const score=-cost-.42*Math.max(0,10-closest);
          if(score>best){best=score;chosen={yaw:clip(dYaw*4.5),pitch:clip(dPitch*2.2)}}
        }
        const input={...chosen,boost:t%60>=12&&t%60<36,roll:0,surface:t===0?'capture':t===2?'release':'none'};
        s=await g.advance(1/3,{input});
        if(s.mode!=='running')throw Error('flight stopped');
        rows.push({tick:Math.round(s.runTime*120),p:s.position,v:s.speed,phase:s.glide.phase,id:s.glide.logicalSurfaceId,d:s.surfaceDistance,
          impacts:s.shieldImpacts,buffering:s.buffering,origin:s.renderOrigin,stream:i%3===2?s.streaming:undefined,
          heap:performance.memory?.usedJSHeapSize,render:i%3===2?s.render:undefined,input,
          focus:i===14?s.chunkStates.filter(c=>c.state==='ACTIVE').map(c=>[c.key,c.fingerprint,c.layout]):undefined,
          wings:s.companions.map(w=>[w.decisions,w.impacts,w.deployed,!w.uncovered])});
      }
      return rows;
    },{second,goal});
    run.trace.push(...rows);
    if(second%30===0){const last=rows.at(-1);console.log(run.id,second,last.p,last.impacts,last.wings.map(w=>w[1]));
      await page.screenshot({path:join(out,run.id+'-at-'+(second+5)+'.jpg'),quality:91});}
  }
  await revisit(page,run,home);
}

async function revisit(page,run,home) {
  // Isolate the explicit revisit from every piloted sample above.
  run.revisit=await page.evaluate(async ({p,home})=>{
    const g=window.__SKIMMER_SCRAPER__;
    const away=g.snapshot().chunkStates.map(c=>c.key);
    await g.setPose(p);
    const returned=g.snapshot().chunkStates;
    const compared=home.filter(c=>!away.includes(c.key)&&returned.some(d=>d.key===c.key&&d.fingerprint!=null));
    return {checked:compared.map(c=>c.key),different:compared.filter(c=>returned.find(d=>d.key===c.key).fingerprint!==c.fingerprint)};
  },{home,p:run.spawn});
  if(!run.revisit.checked.length||run.revisit.different.length)process.exitCode=1;
}

const [out,...selection]=process.argv.slice(2);
if(!out) throw Error('Specify an output folder');
await mkdir(out,{recursive:true});
const host={host:'127.0.0.1',port:0};
const server=process.env.DIST ? await preview({preview:host,build:{outDir:process.env.DIR}}) : await createServer({server:host,logLevel:'error'});
if(!process.env.DIST) await server.listen();
const software=!!process.env.SOFTWARE;
const browser=await chromium.launch(software ? {args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']} :
  {channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const report={source:git('rev-parse','HEAD'),dirty:!!git('status','--porcelain'),browser:browser.version(),
  build:process.env.DIST?JSON.parse(await readFile(join(process.env.DIR,'build-info.json'),'utf8')):undefined,
  method:'headless Chromium, real game, scripted fixed steps, no timing claim',human:null,errors:[],runs:[]};
const save=()=>writeFile(join(out,'flight.json'),JSON.stringify(report,null,2));
try {
  for(const id of selection.length ? selection : [...themes,'vertical-core','verdant-abyss','city','kinetic-city','dragonspine','worldforge']) {
    const district=['vertical-core','verdant-abyss'].includes(id);
    const seed=Number(process.env.SEED??507816);
    const url=server.resolvedUrls.local[0]+'?debug=1&manualClock&'+(district?'district='+id:'theme='+id+'&gen=4&seed='+seed);
    const page=await browser.newPage({viewport:{width:1152,height:648},locale:'zh-CN'});
    page.on('pageerror',e=>{report.errors.push([id,e.message]);console.error(e.message)});
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,220))});
    await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,route=>route.abort());
    await page.addInitScript(()=>{
      localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free'}));
      localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count:0,formation:'wedge'}));
    });
    await page.goto(url);
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running',null,{timeout:60000});
    const run=await page.evaluate(()=>{
      const g=window.__SKIMMER_SCRAPER__;
      const gl=document.querySelector('#game-canvas').getContext('webgl2');
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      const s=g.snapshot();
      return {engine:s.motion.engine,renderer:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),spawn:s.position,trace:[]};
    });
    report.runs.push(Object.assign(run,{id,seed:district?null:seed}));
    await page.waitForTimeout(1300);
    const shot=async n=>page.screenshot({path:join(out,id+'-'+n+'.jpg'),quality:92});
    await shot('start');
    if(process.env.VIDEO) await recordVideo(page,id,run,out);
    else if(process.env.STEER) await steer(page,run,Number(process.env.STEER),Number(process.env.HEADING??0));
    else if(process.env.TRAVERSE) await traverse(page,run,Number(process.env.TRAVERSE));
    else for(let j=0;j<4;j++) {
      const rows=await page.evaluate(async ({j,assist})=>{
        const g=window.__SKIMMER_SCRAPER__,rows=[];
        for(let i=j*12;i<(j+1)*12;i++) {
          const input={yaw:i>=29?.36:0,pitch:i>=30 && i<37?.48:0,roll:0,boost:i>=6,
            surface:assist && i===0?'capture':assist && i===23 && g.snapshot().glide.phase!=='FLIGHT'?'release':'none'};
          const s=await g.advance(.1,{input});
          rows.push({tick:Math.round(s.runTime*120),p:s.position,v:s.speed,phase:s.glide.phase,id:s.glide.logicalSurfaceId,
            surface:s.glide.logicalSurfaceId,d:s.surfaceDistance,impacts:s.shieldImpacts,buffering:s.buffering,
            wings:s.companions.map(w=>[w.decisions,w.impacts,w.deployed,!w.uncovered]),input});
        }
        return rows;
      },{j,assist:themes.includes(id)||id==='kinetic-city'});
      run.trace.push(...rows);
      if(j===0||j===2) await shot(j);
    }
    console.log(id,run.renderer,[...new Set(run.trace.map(r=>r.phase))],run.trace.at(-1).impacts,run.trace.at(-1).wings.map(w=>w[1]));
    await save();
    await page.close();
  }
  if(report.errors.length) process.exitCode=1;
} finally {await save(); await browser.close();
  if(process.env.DIST) await new Promise(resolve=>server.httpServer.close(resolve));
  else await server.close();}
