// Local straight-flight observation, with the actual streamed renderer and three wingmates.
import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {crossingPath} from '#v2w-tidal/flight';
const [url,out,mode]=process.argv.slice(2);
assert.ok(!mode||['--follow','--boost'].includes(mode));
await mkdir(out);
const browser=await chromium.launch({channel:'chromium',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
try{
  for(const [name,seed] of [['snowmelt',8131],['estuary',8207]]){
    const theme='v2w013-'+name;
    const page=await browser.newPage({viewport:{width:1280,height:720},locale:'zh-CN'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    try{
      await page.goto(url+'?autostart=1&gen=4&profile=flight&theme='+theme+'&seed='+seed);
      await page.waitForFunction(()=>{
        const s=window.__SKIMMER_SCRAPER__?.snapshot();
        return s?.mode==='running'&&s.runTime>1&&!s.buffering&&s.streaming.coverageComplete;
      },null,{timeout:60000});
      const identity=await page.evaluate(async()=>{
        const {sourceCommit,dirty}=await (await fetch('build-info.json')).json();
        return {sourceCommit,dirty};
      });
      assert.equal(identity.dirty,false);
      if(mode){
        // Scripted keyboard pilot. No game debug inputs or position writes.
        // Only the public versioned path and read-only snapshots guide it.
        const curve=crossingPath(name,seed);
        const samples=Array.from({length:721},(_,i)=>curve(200-i*4).slice(0,2));
        await page.evaluate(({samples,boost})=>{
          const down=new Set();
          window.pilotEvents=[];
          function key(code,want,time){
            if(down.has(code)===want)return;
            if(want)down.add(code);
            else down.delete(code);
            window.dispatchEvent(new KeyboardEvent(want?'keydown':'keyup',{code,cancelable:true}));
            window.pilotEvents.push([time,code,want]);
          }
          function drive(){
            const s=window.__SKIMMER_SCRAPER__.snapshot();
            if(s.mode!=='running')return;
            if(!s.buffering&&s.streaming.coverageComplete){
              const look=Math.max(36,s.speed*.6);
              const point=samples[Math.round((200-s.position.z+look)/4)];
              if(!point)return;
              const x=point[0]-s.position.x;
              const y=point[1]+10-s.position.y;
              const pitch=Math.atan2(y,Math.hypot(look,x))-s.attitude.pitch;
              const yaw=-Math.atan2(x,look)-s.attitude.yaw;
              const steer=(a,b,error,control,rate)=>{
                const remaining=error-control*Math.abs(control)*rate/10.4;
                key(a,remaining>.008,s.runTime);
                key(b,remaining<-.008,s.runTime);
              };
              steer('KeyS','KeyW',pitch,s.control.pitch,1.18);
              steer('KeyQ','KeyE',yaw,s.control.yaw,.56);
              key('ShiftLeft',boost,s.runTime);
            }
            requestAnimationFrame(drive);
          }
          requestAnimationFrame(drive);
        },{samples,boost:mode==='--boost'});
      }
      const read=()=>page.evaluate(()=>{
        const s=window.__SKIMMER_SCRAPER__.snapshot();
        return {seconds:s.runTime,position:s.position,mode:s.mode,impacts:s.shieldImpacts,buffering:s.buffering,
          stops:s.bufferingEvents,bvh:s.streaming.bvhCount,chunks:s.streaming.activeChunks,covered:s.streaming.coverageComplete,
          engine:s.motion.engine,companions:s.companions?.length};
      });
      const samples=[await read()];
      let next=3;
      const start=Date.now();
      while(Date.now()-start<160000){
        await page.waitForTimeout(130);
        const sample=await read();
        if(sample.mode!=='running'||sample.seconds>=50||sample.position.z<=-2450){
          samples.push(sample);break;
        }
        if(sample.seconds>=next){
          samples.push(sample);
          next+=3;
          if(samples.length===4)await page.screenshot({path:out+'/'+name+'.jpg',quality:90});
        }
      }
      if(mode)await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keyup',{code:'ShiftLeft'})));
      const trace=page.waitForEvent('download',{timeout:12000});
      await page.keyboard.press('k');
      const record=out+'/'+name+'-flight.json';
      await (await trace).saveAs(record);
      const {positions,events,impacts,engine}=JSON.parse(await readFile(record,'utf8'));
      const summary={browser:browser.version(),...identity,theme,seed,engine,scope:mode?'synthetic keyboard path following '+mode:'no steering or boost, automated local flight',
        keyEvents:mode?await page.evaluate(()=>window.pilotEvents):undefined,
        ticks:positions.length-1,events,impacts,samples,errors};
      await writeFile(out+'/'+name+'.json',JSON.stringify(summary,null,2)+'\n');
      console.log(theme,summary.ticks,events.length,events.filter(e=>e.passed).length,impacts.length,samples.at(-1),errors);
      assert.deepEqual(errors,[]);
      assert.equal(engine,'jielliuq/0.10.0-dev.2');
      assert.equal(samples.at(-1).mode,'running');
      assert.ok(samples.at(-1).seconds>=50||samples.at(-1).position.z<=-2450);
    }finally{await page.close()}
  }
}finally{await browser.close()}
