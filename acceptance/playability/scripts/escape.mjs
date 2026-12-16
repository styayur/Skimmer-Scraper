import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const req=createRequire(resolve('package.json'));
const {chromium}=req('@playwright/test'),{preview}=req('vite');
const root=resolve(process.argv[2]),out=join(root,'escape');
const flight=JSON.parse(await readFile(join(root,'after-survey/luminous-subterra-3.json')));
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
try{
 await mkdir(out,{recursive:true});
 for(const mode of ['hold','neutral','rise']){
   const page=await browser.newPage({viewport:{width:1152,height:648},locale:'zh-CN'});
   await page.addInitScript(()=>{
     localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free'}));
     localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count:3,formation:'wedge'}));
   });
   await page.goto(server.resolvedUrls.local[0]+'?debug=1&manualClock&theme=luminous-subterra&gen=4&seed=507816');
   await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
   const source=await page.evaluate(()=>fetch('/build-info.json').then(r=>r.json()));
   if(source.sourceCommit!==flight.build.sourceCommit||source.dirty)throw Error('build mismatch');
   const encoder=spawn(process.env.FFMPEG,['-nostdin','-loglevel','error','-y','-f','image2pipe','-framerate','20','-vcodec','mjpeg','-i','-','-vf','format=yuv420p','-c:v','libx264','-preset','fast','-crf','19','-movflags','+faststart',join(out,mode+'.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']});
   const closed=once(encoder,'close');
   const trace=[];
   try{
     for(let i=0;i<520;){
       const visible=i>=360;
       const key=flight.rows[Math.floor(i/5)];
       let input={...key.input};if(i%5)input.surface='none';
       if(i>=400&&mode!=='hold')input={pitch:mode==='rise'&&i<407?.65:0,roll:0,yaw:0,boost:false,surface:'none'};
       const dt=visible?.05:.25;
       const row=await page.evaluate(async({dt,input})=>{
         const g=window.__SKIMMER_SCRAPER__,s=await g.advance(dt,{input});
         return {t:s.runTime,p:s.position,v:s.speed,a:s.attitude,d:s.surfaceDistance,impacts:s.shieldImpacts,wing:s.companions.map(w=>w.impacts),input,phase:s.glide.phase};
       },{dt,input});
       i+=visible?1:5;
       if(i%5===0&&(i<=400||mode==='hold')&&Math.hypot(...['x','y','z'].map(k=>row.p[k]-key.p[k]))>.001)throw Error('route diverged at '+i);
       trace.push(row);
       if(!visible)continue;
       const frame=await page.screenshot({type:'jpeg',quality:92});
       if(i===400||i===450||i===510)await writeFile(join(out,mode+'-'+i+'.jpg'),frame);
       if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');
     }
   }finally{encoder.stdin.end();if((await closed)[0]!==0)throw Error('encoder')}
   await writeFile(join(out,mode+'.json'),JSON.stringify({source,seed:507816,mode,videoStart:18,change:20,trace}));
   console.log(mode,[20,21,22,23,24,25,26].map(t=>{let r=trace.find(r=>Math.abs(r.t-t)<.002);return [t,r.impacts,Math.round(r.p.y),Math.round(r.v)]}));
   await page.close();
 }
}finally{await browser.close();await new Promise(done=>server.httpServer.close(done))}
