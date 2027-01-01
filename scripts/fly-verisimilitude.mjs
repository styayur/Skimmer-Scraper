import {browserOptions,record,watchFlight} from './qualification/flight-recording.mjs';
// Uncut Chromium recordings, from the title through ordinary flight. Only
// read telemetry. All control goes through the standard Gamepad API.
import { chromium } from 'playwright';
import { mkdir,writeFile,readFile,rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';

const worlds=['luminous-subterra','city','kinetic-city','worldforge','dragonspine',
  'celestial-archipelago','silk-expanse','vertical-core','verdant-abyss'];
const url=process.env.BASE??'http://127.0.0.1:5168/';
const out=resolve(process.env.OUT??'test-results/flight16');
const size={width:1280,height:720};
const browser=await chromium.launch(browserOptions);
await mkdir(out,{recursive:true});
let failed=false;
try {
  for(const world of process.argv.length>2?process.argv.slice(2):worlds){
    assert(worlds.includes(world));
    const district=world==='vertical-core'||world==='verdant-abyss';
    const target=new URL(url);
    target.searchParams.set('seed','334458');
    target.searchParams.set('gen','4');
    if(world!=='city')target.searchParams.set(district?'district':'theme',world);
    if(world==='dragonspine')target.searchParams.set('spans','1');
    const context=await browser.newContext({viewport:size,locale:'zh-CN'});
    const page=await context.newPage();
    const file=resolve(out,world+'.webm');
    const finish=await record(page,file,size);
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.addInitScript(()=>{
      const pad={id:'Replay stick',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    });
    await page.goto(target.href);
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{timeout:90000});
    await page.waitForTimeout(1150);
    const before=await page.evaluate(async()=>{
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      const gl=document.querySelector('#game-canvas').getContext('webgl2');
      const dbg=gl.getExtension('WEBGL_debug_renderer_info');
      return {build:await fetch('./build-info.json').then(r=>r.json()),ua:navigator.userAgent,
        renderer:dbg&&gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL),
        mode:s.mode,p:s.position,debugInput:s.debugInput,seed:s.seed,theme:s.theme,local:s.localWorld?.manifest.name};
    });
    assert.equal(before.mode,'title');
    assert.equal(before.debugInput,false);
    assert.equal(before.local??before.theme??'city',district?(world==='vertical-core'?'Vertical Core':'Verdant Abyss'):world);
    await page.click('#start-button');
    const trace=await watchFlight(page,world,world==='luminous-subterra'?20:6.4,()=>page.evaluate(world=>new Promise((done,reject)=>{
      let nextSample=0;
      const pad=navigator.getGamepads()[0],frames=[];
      let stage=0,last=-1;
      const begin=performance.now();
      const axis=v=>Math.abs(v)<.004?0:Math.sign(v)*(.14+.86*Math.pow(Math.min(1,Math.abs(v)),1/1.4));
      const frame=()=>{
        const s=window.__SKIMMER_SCRAPER__.snapshot();
        const t=s.runTime,now=performance.now()-begin;
        if(now>=nextSample){
          console.debug('flight-progress '+JSON.stringify({t,p:s.position,mode:s.mode,stage,
            coverage:s.streaming?.coverageComplete,buffering:s.buffering,impacts:s.shieldImpacts}));
          nextSample=now+3000;
        }
        if(s.mode==='title'&&!frames.length)return requestAnimationFrame(frame);
        let pitch=0,yaw=0,glide=false,boost=false;
        const {y,z}=s.position;
        if(world==='luminous-subterra'){
          if(stage===0&&y>416)stage=1;
          if(stage===1&&z< -240)stage=2;
          if(stage===2&&y<225)stage=3;
          const aim=stage===0?1.5:stage===1?0:stage===2?-1.49:0;
          const brake=.099*s.control.pitch*Math.abs(s.control.pitch);
          pitch=axis((aim-s.attitude.pitch-brake)*5.8);
        }else{
          glide=t>.09&&t<.39;
          boost=world==='city'&&t>2.5&&t<4;
          if(world==='dragonspine'){
            // Launch off the descending bed before the next rise, then
            // pass under the span and level out in the gorge.
            if(t>3.18&&t<3.48)glide=true;
            if(t>3.24){
              pitch=axis(((t<4.65 ? .18 : 0)-s.attitude.pitch)*4);
              yaw=axis((.22+s.attitude.yaw)*7);
            }
          }
        }
        pad.axes[1]=pitch;
        pad.axes[2]=yaw;
        for(const [i,v] of [[4,glide],[7,boost]]){pad.buttons[i].pressed=v;pad.buttons[i].value=Number(v);}
        const finished=s.mode!=='running'||s.shieldImpacts||t>=(world==='luminous-subterra'?20:6.4);
        if(t-last>.048||finished){
          last=t;
          frames.push({ms:Math.round(now),t,p:s.position,angle:s.attitude.pitch,phase:s.glide.phase,world:s.theme,
            stage,input:{pitch,yaw,glide,boost},distance:s.surfaceDistance,shield:s.shieldImpacts,mode:s.mode});
        }
        if(finished)return done(frames);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }),world));
    await finish();
    const sha256=createHash('sha256').update(await readFile(file)).digest('hex');
    const last=trace.at(-1);
    let previous={p:before.p,t:0,ms:0},since,gliding=0,continuous=true;
    const wells=[];
    for(const f of trace){
      const dt=f.t-previous.t;
      const d=Math.hypot(...['x','y','z'].map(k=>f.p[k]-previous.p[k]));
      // One capture correction can move the clearance target a few metres.
      if(dt<0||dt>.5||d>dt*116+5||f.ms<previous.ms||f.mode!=='running'||f.shield||
          (f.world??'city')!==world)continuous=false;
      if(f.phase==='GLIDING'){
        since??=f.t;
        gliding=Math.max(gliding,f.t-since);
      }else since=undefined;
      if(world==='luminous-subterra'&&(f.p.y<300)!==(previous.p.y<300))
        wells.push({at:f.t,direction:f.p.y>300?'up':'down',row:Math.floor(f.p.z/220),position:f.p});
      previous=f;
    }
    const good=!errors.length&&continuous&&last.t>=(world==='luminous-subterra'?20:6.4)&&
      (world==='luminous-subterra'?last.stage===3&&last.p.y<224&&trace.some(r=>r.p.y>440&&r.p.z<0)&&
        wells.length===2&&wells[0].direction==='up'&&wells[0].row===0&&
        wells[1].direction==='down'&&wells[1].row===-2:gliding>=1);
    const report={world,before,sha256,errors,continuous,gliding,wells,passed:good,trace};
    await writeFile(resolve(out,world+'.json'),JSON.stringify(report));
    console.log(world,good?'PASS':'CHECK',before.renderer,trace.length,last.t,last.p,last.shield,
      [...new Set(trace.map(r=>r.phase))],errors);
    if(!good)failed=true;
  }
} finally {await browser.close();}
if(failed)process.exitCode=1;
