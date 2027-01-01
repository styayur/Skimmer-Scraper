import {browserOptions,record,watchFlight} from './qualification/flight-recording.mjs';
// Normal-rate runs. Input goes exclusively through the standard Gamepad API.
// The telemetry bridge is read-only here, including on the first and last frame.
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';

const out=resolve(process.env.OUT);
await mkdir(out,{recursive:true});
const browser=await chromium.launch(browserOptions);
const size={width:1152,height:648};
try{
  for(const mission of process.argv.length>2?process.argv.slice(2):['migration','expedition']){
    assert(['expedition','migration'].includes(mission));
    const long=mission==='expedition';
    const seed=long?1968017453:334458;
    const url=new URL('?theme=luminous-subterra&gen=4&seed='+seed,process.env.BASE??'http://127.0.0.1:5168/');
    const context=await browser.newContext({locale:'zh-CN',viewport:size});
    const page=await context.newPage();
    const file=join(out,mission+'.webm');
    const finish=await record(page,file,size);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{
      if(m.type()==='error')errors.push(m.text());
      if(m.text().startsWith('Leg '))console.log(m.text());
    });
    await page.addInitScript(()=>{
      const pad={id:'Standard virtual stick',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    });
    await page.goto(url.href);
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{timeout:90000});
    const before=await page.evaluate(async()=>{
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      const gl=document.querySelector('#game-canvas').getContext('webgl2');
      return {build:await fetch('./build-info.json').then(r=>r.json()),ua:navigator.userAgent,
        renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        mode:s.mode,p:s.position,debugInput:s.debugInput,seed:s.seed,theme:s.theme};
    });
    assert.equal(before.debugInput,false);
    assert.equal(before.mode,'title');
    assert.equal(before.seed,seed);
    await page.click('#start-button');
    const trace=await watchFlight(page,mission,long?240:16,()=>page.evaluate(long=>new Promise((resolve,reject)=>{
      let nextSample=0;
      const pad=navigator.getGamepads()[0],data=[];
      const start=performance.now();
      const axis=v=>Math.abs(v)<.002?0:Math.sign(v)*(.14+.86*Math.min(1,Math.abs(v))**(1/1.4));
      let last=-1,level=false,leg=0,join=0,arrival=0;
      function tick(){
        const s=window.__SKIMMER_SCRAPER__.snapshot();
        const t=s.runTime,ms=Math.round(performance.now()-start);
        if(ms>=nextSample){
          console.debug('flight-progress '+JSON.stringify({t,p:s.position,mode:s.mode,leg,
            coverage:s.streaming?.coverageComplete,buffering:s.buffering,impacts:s.shieldImpacts}));
          nextSample=ms+3000;
        }
        if(!data.length&&s.mode==='title')return requestAnimationFrame(tick);
        const p=s.position;
        const m=s.migration;
        let angle=0,heading=0,boost=false,confirm=false;
        if(long){
          if(p.y>545)level=true;
          angle=level?Math.max(-.22,Math.min(.22,(585-p.y)*.009)):1.5;
          boost=level;
          if((!leg&&p.z<-12600)||(leg===1&&p.x>3050)||(leg===2&&p.z>-9220)||(leg===3&&p.x<50)){
            leg++;console.log('Leg '+leg+' at '+t.toFixed(2)+' s '+JSON.stringify(p));
          }
          heading=-Math.min(3,leg)*Math.PI/2;
        }else{
          if(t>2.57&&!join)angle=p.y<180?1.02:0;
          if(m.destination&&!join)join=t;
          if(join && t<join+.24)confirm=true;
          if(s.journey.crossings&&!arrival)arrival=t;
        }
        const brake=.099*s.control.pitch*Math.abs(s.control.pitch);
        const pitch=axis((angle-s.attitude.pitch-brake)*5.8);
        const yaw=long?axis((s.attitude.yaw-heading+.054*s.control.yaw*Math.abs(s.control.yaw))*6.4):0;
        pad.axes[1]=pitch;
        pad.axes[2]=yaw;
        for(const [i,down] of [[0,confirm],[7,boost]])pad.buttons[i]={pressed:down,value:Number(down)};
        const end=s.shieldImpacts>0||s.mode!=='running'||(long?leg===4||t>320:(arrival&&t>arrival+.52)||t>16);
        if(t-last>=.09||end||data.at(-1)?.phase!==s.journey.phase||data.at(-1)?.confirm!==confirm){
          last=t;
          data.push({t,ms,p,pitch,yaw,boost,confirm,leg,mode:s.mode,theme:s.theme,
            phase:s.journey.phase,crossings:s.journey.crossings,shield:s.shieldImpacts,
            branch:m.branch,to:m.destination,flock:!!m.flock,buffered:s.bufferingEvents.entries,
            waits:s.bufferingEvents.totalMs,loaded:s.streaming?.loadedChunks,budget:s.streaming?.maxLoadedChunks,
            retired:s.streaming?.retiredTotal,rebases:s.streaming?.rebaseCount,surface:s.surfaceDistance});
        }
        if(end)return resolve(data);
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }),long));
    await finish();
    const sha256=createHash('sha256').update(await readFile(file)).digest('hex');
    const last=trace.at(-1);
    const joined=trace.find(s=>s.to && s.confirm);
    let previous={t:0,ms:0,p:before.p,phase:'ASCENT'},metres=0;
    const invalid=trace.filter(s=>{
      const dt=s.t-previous.t;
      const travel=Math.hypot(...['x','y','z'].map(k=>s.p[k]-previous.p[k]));
      const cruise=previous.phase==='ASCENT' && s.phase==='ASCENT';
      const bad=s.ms<previous.ms||dt<0||dt>.52||s.mode!=='running'||s.shield||
        (cruise&&travel>116*dt+1.2)||(long&&(s.theme!==before.theme||s.phase!=='ASCENT'||s.loaded>s.budget));
      previous=s;
      if(cruise)metres+=travel;
      return bad;
    });
    const passed=!errors.length&&!invalid.length&&(long
      ? last.leg===4&&metres>=21000&&last.rebases>=1&&last.retired>500
      : !!joined&&joined.branch==='climb'&&last.theme===joined.to&&last.crossings===1&&last.phase==='ASCENT');
    const report={mission,before,sha256,passed,metres,errors,invalid,trace};
    await writeFile(join(out,mission+'.json'),JSON.stringify(report));
    console.log(mission,passed?'PASS':'CHECK',metres,last,errors,invalid.slice(0,2));
    if(!passed)process.exitCode=1;
  }
}finally{await browser.close()}
