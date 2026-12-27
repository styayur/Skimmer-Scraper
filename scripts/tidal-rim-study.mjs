// ABBA BAAB on the same clean build and same route. Blocking just the
// optional survey worker exercises the synchronous fallback deliberately.
import {chromium} from '@playwright/test';
import {preview} from 'vite';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const out=process.argv[2];
assert(out);
const host=await preview({preview:{host:'127.0.0.1',port:53693,strictPort:true}});
const browser=await chromium.launch({channel:'chromium',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
const rows=[];
const report={browser:browser.version(),scope:'Concurrent local browser tests, headless D3D11. Native timing. A blocks only the optional survey worker. B allows it.',rows};
try{
  for(const letter of 'ABBABAAB'){
    const sync=letter==='A',errors=[];
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    let requests=0;
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/\/survey\.worker-[a-zA-Z0-9_-]+\.js$/,async r=>{
      requests++;
      if(sync)await r.abort('failed');
      else await r.continue();
    });
    try{
      await page.goto('http://127.0.0.1:53693/?autostart=1&profile=flight&gen=4&theme=v2w013-snowmelt&seed=8131');
      const build=await page.evaluate(()=>fetch('build-info.json').then(r=>r.json()));
      assert.equal(build.dirty,false);
      report.sourceCommit??=build.sourceCommit;
      assert.equal(build.sourceCommit,report.sourceCommit);
      await page.waitForFunction(()=>{
        const s=window.__SKIMMER_SCRAPER__?.snapshot();
        return s?.mode==='running'&&s.runTime>.35&&s.streaming.coverageComplete&&!s.buffering;
      },null,{timeout:120000});
      const data=await page.evaluate(()=>new Promise((resolve,reject)=>{
        const start=performance.now(),all=[],boundary=[],crossings=[];
        let cell=0,last=0,waiting=0,prevZ;
        function step(t){
          const s=window.__SKIMMER_SCRAPER__.snapshot();
          if(s.mode!=='running'||s.shieldImpacts||performance.now()-start>90000)return reject(Error('interrupted trial'));
          const z=s.position.z,current=Math.floor(z/220);
          if(!s.streaming.coverageComplete||s.streaming.activeChunks!==s.streaming.bvhCount||s.buffering)waiting++;
          if(last){
            const dt=t-last;
            all.push(dt);
            // Flag the crossing frame and its neighbours. A blocking callback
            // can inflate the interval after crossing, even if its own RAF
            // timestamp was on time.
            const nearest=Math.round(z/220)*220;
            if(Math.min(Math.abs(z-nearest),Math.abs(prevZ-nearest))<16)boundary.push([s.runTime,z,dt]);
            if(current!==cell)crossings.push([s.runTime,prevZ,z]);
          }
          cell=current;last=t;prevZ=z;
          if(z<=-472)return resolve({theme:s.theme,impacts:s.shieldImpacts,waiting,all,boundary,crossings,
            end:s.position,seen:s.streaming.activeChunks,trees:s.streaming.bvhCount,engine:s.motion.engine});
          requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }));
      const peaks=data.crossings.map((_,i)=>Math.max(...data.boundary.filter(([,z])=>Math.round(z/220)===-i).map(x=>x[2])));
      rows.push({letter,requests,errors,peaks,...data});
      await writeFile(out,JSON.stringify(report,null,2)+'\n');
      console.log(letter,requests,data.crossings.length,data.waiting,peaks,errors);
      assert.equal(data.theme,'v2w013-snowmelt');
      assert.equal(data.engine,report.sourceCommit==='ed676793785aff594924e4f00eeeb4e8f5b845f4'?'jielliuq/0.10.0-dev.1':report.sourceCommit==='1dcc42c2edfd39477d162cac4d49cb54c82db50e'?'jielliuq/0.10.0-dev.2':'jielliuq/0.10.0');
      assert.equal(data.crossings.length,3);
      assert(peaks.every(n=>Number.isFinite(n)&&n>0));
      assert(requests>0);
      assert.deepEqual(errors,[]);
    }finally{await page.close()}
  }
}finally{await browser.close();await host.close()}
