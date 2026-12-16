import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const require=createRequire(resolve('package.json'));
const {chromium}=require('@playwright/test'),{preview}=require('vite');
const [dist,out]=process.argv.slice(2);
const server=await preview({build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
const r={host:'Chrome normal clock / Playwright keyboard / boost with Shift / pitch up first second / Space at 9 and 13.1 s',seed:507816,theme:'celestial-archipelago',human:null,browser:browser.version(),build:JSON.parse(await readFile(join(dist,'build-info.json'))),rows:[],errors:[]};
try{
 await mkdir(out,{recursive:true});
 const page=await browser.newPage({viewport:{width:1152,height:648},locale:'zh-CN'});
 page.on('pageerror',e=>r.errors.push(e.message));
 await page.addInitScript(()=>{
  localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free'}));
  localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count:0,formation:'wedge'}));
 });
 await page.goto(server.resolvedUrls.local[0]+'?theme='+r.theme+'&gen=4&seed='+r.seed);
 await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
 await page.locator('#start-button').click();
 await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
 await page.keyboard.down('ShiftLeft');await page.keyboard.down('KeyS');
 const state=()=>page.evaluate(()=>{
  const s=window.__SKIMMER_SCRAPER__.snapshot();
  return {t:s.runTime,p:s.position,v:s.speed,phase:s.glide.phase,d:s.surfaceDistance,impacts:s.shieldImpacts,debug:s.debugInput,mode:s.mode};
 });
 const actions=[[1,'level'],[9,'Space'],[13.1,'Space'],[15,'end']];
 const origin=performance.now();let nextFrame=0;
 for(let frame=0;frame<800;frame++){
   const a=await state();let event;
   if(a.mode!=='running'||a.debug)throw Error('not a normal flight');
   if(a.t>=actions[0][0]){
     event=actions.shift()[1];
     if(event==='level')await page.keyboard.up('KeyS');
     if(event==='Space')await page.keyboard.press('Space');
     if(event==='end')await page.keyboard.up('ShiftLeft');
   }
   const file='frame-'+String(frame).padStart(4,'0')+'.jpg';
   const row={file,event,before:a.phase,...await state(),ms:performance.now()-origin};
   r.rows.push(row);
   await page.screenshot({path:join(out,file),quality:90,type:'jpeg'});
   if(event)console.log(event,row.t,row.before,row.phase,row.p.y);
   if(event==='end')break;
   nextFrame+=80;await delay(Math.max(1,nextFrame-(performance.now()-origin)));
 }
 await writeFile(join(out,'keys.json'),JSON.stringify(r,null,2));
 let concat='ffconcat version 1.0\n';
 for(const [i,row] of r.rows.entries())concat+="file '"+row.file+"'\nduration "+((r.rows[i+1]?.ms??row.ms+80)-row.ms)/1000+"\n";
 await writeFile(join(out,'frames.txt'),concat);
 execFileSync(process.env.FFMPEG,['-y','-hide_banner','-loglevel','error','-f','concat','-safe','1','-i','frames.txt','-vf','format=yuv420p','-fps_mode','vfr','-c:v','libx264','-crf','18','-movflags','+faststart','retry.mp4'],{cwd:out,windowsHide:true});
}finally{await browser.close();await new Promise(done=>server.httpServer.close(done))}
