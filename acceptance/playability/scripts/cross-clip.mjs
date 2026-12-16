// A single initial placement for each flight. All six physics ticks per movie frame are recorded.
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const req=createRequire(resolve('package.json'));
const {chromium}=req('@playwright/test'),{preview}=req('vite');
const [out,dist,ref]=process.argv.slice(2);
const data=JSON.parse(await readFile(join(ref,'runs.json')));
await mkdir(out,{recursive:true});
const server=await preview({build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:1152,height:648},locale:'zh-CN'});
 await page.addInitScript(()=>{localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free'}));localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count:0,formation:'wedge'}))});
 await page.goto(server.resolvedUrls.local[0]+'?debug=1&manualClock&theme=silk-expanse&gen=4&seed=507816');
 await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
 const build=await page.evaluate(()=>fetch('/build-info.json').then(r=>r.json()));
 if(build.dirty||build.sourceCommit!==data.build.sourceCommit)throw Error('mismatch');
 const {start,pose,rows}=data.runs.find(s=>s.sign===-1&&s.x===3&&!s.boost);
 await page.evaluate(async({start,pose})=>window.__SKIMMER_SCRAPER__.setPose(start,pose),{start,pose});
 const encoder=spawn(process.env.FFMPEG,['-nostdin','-loglevel','error','-y','-f','image2pipe','-framerate','20','-vcodec','mjpeg','-i','-','-vf','format=yuv420p','-c:v','libx264','-crf','18','-movflags','+faststart',join(out,'clip.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']});
 const closed=once(encoder,'close');const samples=[];
 try{
  for(let i=0;i<60;i++){
    const batch=await page.evaluate(async i=>{
      const g=window.__SKIMMER_SCRAPER__,all=[];
      for(let j=0;j<6;j++){
        const s=await g.advance(1/120,{input:{yaw:0,pitch:0,roll:0,boost:false,surface:i===0&&j===0?'capture':'none'}});
        all.push({t:s.runTime,p:s.position,phase:s.glide.phase,id:s.glide.logicalSurfaceId,v:s.speed,impacts:s.shieldImpacts});
      }
      return all;
    },i);
    for(const s of batch){
      const ref=rows[samples.length];if(ref&&(s.id!==ref.id||s.phase!==ref.phase||Math.hypot(...['x','y','z'].map(k=>s.p[k]-ref.p[k]))>.001))throw Error('path mismatch');
      samples.push(s)
    }
    const frame=await page.screenshot({type:'jpeg',quality:92});if(i===17||i===26)await writeFile(join(out,'at-'+i+'.jpg'),frame);
    if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');
  }
 }finally{encoder.stdin.end();if((await closed)[0]!==0)throw Error('encoder')}
 await writeFile(join(out,'clip.json'),JSON.stringify({start,pose,build,seed:507816,samples}));
 console.log(build.sourceCommit,samples.length,[...new Set(samples.map(s=>s.id))]);
}finally{await browser.close();await new Promise(done=>server.httpServer.close(done))}
