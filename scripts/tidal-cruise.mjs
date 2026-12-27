// Local straight-flight observation, with the actual streamed renderer and three wingmates.
import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const [url,out]=process.argv.slice(2);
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
      const trace=page.waitForEvent('download',{timeout:12000});
      await page.keyboard.press('k');
      const record=out+'/'+name+'-flight.json';
      await (await trace).saveAs(record);
      const {positions,events,impacts,engine}=JSON.parse(await readFile(record,'utf8'));
      const summary={browser:browser.version(),...identity,theme,seed,engine,scope:'no steering or boost, automated local flight',
        ticks:positions.length-1,events,impacts,samples,errors};
      await writeFile(out+'/'+name+'.json',JSON.stringify(summary,null,2)+'\n');
      console.log(theme,summary.ticks,events.length,events.filter(e=>e.passed).length,impacts.length,samples.at(-1),errors);
      assert.deepEqual(errors,[]);
      assert.equal(engine,'jielliuq/0.10.0-dev.1');
      assert.equal(samples.at(-1).mode,'running');
      assert.ok(samples.at(-1).seconds>=50||samples.at(-1).position.z<=-2450);
    }finally{await page.close()}
  }
}finally{await browser.close()}
