// Browser event delivery to first observed fixed-step state, including the
// requestAnimationFrame polling interval. Does not measure input-to-photon.
import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const [base,output,design]=process.argv.slice(2);
const A='v2w091-snowmelt',B='v2w013-snowmelt';
const routes=design==='--paired'?[A,B,B,A,B,A,A,B]:[A,B,'v2w013-snowmelt-o16','v2w013-estuary'];
const browser=await chromium.launch({channel:'chromium',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
const report={browser:browser.version(),scope:'headless Chromium, key event timestamp to first animation-frame observation of control.boost',
  parallel:process.env.SKIMMER_RESPONSE_CONTEXT??'unspecified',design:design==='--paired'?'ABBA BAAB':'route smoke',cases:[]};
const percentiles=a=>{
  const sorted=[...a].sort((a,b)=>a-b);
  return {n:a.length,p50:sorted[Math.ceil(.5*a.length)-1],p95:sorted[Math.ceil(.95*a.length)-1],max:sorted.at(-1)};
};
try{
  for(const theme of routes){
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const seed=theme.endsWith('estuary')?8207:8131;
    try{
      await page.goto(base+'?autostart=1&gen=4&seed='+seed+'&theme='+theme+'&profile=flight');
      await page.waitForFunction(()=>{
        const s=window.__SKIMMER_SCRAPER__?.snapshot();
        return s?.mode==='running'&&s.runTime>1.2&&!s.buffering&&s.streaming.coverageComplete;
      },null,{timeout:65000});
      const identity=await page.evaluate(async(trace)=>{
        const {sourceCommit,dirty}=await (await fetch('build-info.json')).json();
        const s=window.__SKIMMER_SCRAPER__.snapshot();
        const samples=window.samples={latency:[],frames:[],unexpected:0,events:0};
        if(trace){
          samples.longFrames=[];
          samples.edgeTimes=[];
          samples.supported=PerformanceObserver.supportedEntryTypes.includes('long-animation-frame');
          if(samples.supported)new PerformanceObserver(list=>{
            for(const e of list.getEntries()){
              const {startTime,duration,renderStart,styleAndLayoutStart,blockingDuration}=e;
              samples.longFrames.push({startTime,duration,renderStart,styleAndLayoutStart,blockingDuration,
                scripts:e.scripts.map(s=>[s.invoker,s.sourceFunctionName,s.duration,s.forcedStyleAndLayoutDuration])});
            }
          }).observe({type:'long-animation-frame'});
        }
        let pending=null,last=0;
        for(const name of ['keydown','keyup'])window.addEventListener(name,event=>{
          if(event.code!=='ShiftLeft'||event.repeat)return;
          if(pending)samples.unexpected++;
          pending={target:name==='keydown',at:event.timeStamp};
          samples.events++;
        },true);
        function monitor(t){
          if(last)samples.frames.push(t-last);
          last=t;
          if(pending){
            const next=window.__SKIMMER_SCRAPER__.snapshot();
            if(next.control.boost===pending.target){
              const observed=performance.now();
              samples.latency.push(observed-pending.at);
              if(trace)samples.edgeTimes.push([pending.at,observed]);
              pending=null;
            }
          }
          requestAnimationFrame(monitor);
        }
        requestAnimationFrame(monitor);
        return {sourceCommit,dirty,engine:s.motion.engine,theme:s.theme};
      },process.env.SKIMMER_TRACE_FRAMES==='1');
      assert.equal(identity.theme,theme);
      assert.equal(identity.dirty,false);
      for(let i=0;i<32;i++){
        if(i%2===0)await page.keyboard.down('ShiftLeft');
        else await page.keyboard.up('ShiftLeft');
        await page.waitForFunction(n=>window.samples.latency.length>=n,i+1,{timeout:4000});
        await page.waitForTimeout(30);
      }
      const {samples,stats}=await page.evaluate(()=>{
        const s=window.__SKIMMER_SCRAPER__.snapshot();
        return {samples:window.samples,stats:{runTime:s.runTime,cpu:s.cpuTimings,impacts:s.shieldImpacts,
          buffers:s.bufferingEvents,active:s.streaming.activeChunks,bvhs:s.streaming.bvhCount}};
      });
      const row={...identity,seed,latencyMs:percentiles(samples.latency),frameMs:percentiles(samples.frames),stats,samples,errors};
      report.cases.push(row);
      await writeFile(output,JSON.stringify(report,null,2)+'\n');
      console.log(theme,row.latencyMs);
      assert.equal(samples.unexpected,0);
      assert.equal(samples.events,32);
      assert.deepEqual(errors,[]);
    }finally{await page.close()}
  }
}finally{await browser.close()}
