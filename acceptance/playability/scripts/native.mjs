import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const {chromium}=createRequire(resolve('package.json'))('@playwright/test');
const [exe,out,mode]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const dir=await mkdtemp(resolve(out,'isolated-'));
const env={...process.env,USERPROFILE:dir,APPDATA:join(dir,'AppData/Roaming'),LOCALAPPDATA:join(dir,'AppData/Local'),TEMP:join(dir,'temp'),TMP:join(dir,'temp'),WEBVIEW2_USER_DATA_FOLDER:join(dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=0 --remote-debugging-address=127.0.0.1 --force-device-scale-factor=1 '+(mode==='swift'?'--use-angle=swiftshader --enable-unsafe-swiftshader':'--use-angle=d3d11')};
for(const p of [env.APPDATA,env.LOCALAPPDATA,env.TEMP,env.WEBVIEW2_USER_DATA_FOLDER])await mkdir(p,{recursive:true});
const doc={exe:createHash('sha256').update(await readFile(exe)).digest('hex'),runs:[]};
const app=spawn(resolve(exe),[],{env,windowsHide:true,stdio:'ignore'});let browser;
try{
let port;
for(let n=0;!port&&n<200;n++){
  await delay(200);assert.equal(app.exitCode,null);
  for(const f of ['EBWebView/DevToolsActivePort','DevToolsActivePort']){
    port=Number((await readFile(join(dir,'webview',f),'utf8').catch(()=>'' )).split('\n')[0]);if(port)break;
  }
}
browser=await chromium.connectOverCDP('http://127.0.0.1:'+port);
const ctx=browser.contexts()[0],page=ctx.pages()[0]??await ctx.waitForEvent('page');
await page.waitForURL(/^https?:\/\/tauri\.localhost\//);
await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
const lib=await page.evaluate(()=>window.__TAURI__.core.invoke('desktop_environment'));
assert(lib.directory.toLowerCase().startsWith(env.LOCALAPPDATA.toLowerCase()+'\\'));
doc.build=await page.evaluate(()=>fetch('/build-info.json').then(r=>r.json()));doc.browser=browser.version();
await page.setViewportSize({width:1280,height:720});
await page.addInitScript(()=>{
localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free'}));
localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count:3,formation:'wedge'}));
});
for(const id of (mode==='swift'?['verdant-abyss','vertical-core']:['celestial-archipelago','silk-expanse','luminous-subterra','vertical-core','verdant-abyss','city','kinetic-city','dragonspine','worldforge'])){
 const district=['vertical-core','verdant-abyss'].includes(id);
 for(const visual of mode==='swift'?['mesh','hybrid']:['hybrid']){
 const start=Date.now();
 await page.goto(new URL('/?'+(mode==='swift'?'':'debug=1&manualClock&')+(district?'district='+id+'&visual='+visual:'theme='+id+'&gen=4&seed=507816'),page.url()).href);
 if(mode==='swift'){await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().localWorld,null,{timeout:60000});}
 else await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running',null,{timeout:60000});
 const loaded=Date.now();let click;
 if(mode==='swift'){await page.locator('#start-button').click();click=Date.now()-loaded;await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().runTime>.5)}
 const rows=await page.evaluate(async manual=>{
 let g=window.__SKIMMER_SCRAPER__,rows=[];
 const gl=document.getElementById('game-canvas').getContext('webgl2');
 for(let i=0;i<(manual?24:1);i++){
 const input={yaw:i>=12&&i<22?-.43:0,pitch:i>=14&&i<18?.45:0,roll:0,boost:i>=5,surface:i===0?'capture':i===10&&g.snapshot().glide.phase!=='FLIGHT'?'release':'none'};
 let s=manual?await g.advance(.25,{input}):g.snapshot();
 rows.push({input:manual?input:null,t:s.runTime,p:s.position,d:s.surfaceDistance,v:s.speed,phase:s.glide.phase,impacts:s.shieldImpacts,wings:s.companions.map(w=>w.impacts),mode:s.mode});
 }
 return {rows,gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),size:[gl.canvas.width,gl.canvas.height]};
 },mode!=='swift');
 doc.runs.push({id,visual,click,loaded:loaded-start,...rows});console.log(id,visual,click,rows.rows.at(-1).t,rows.rows.at(-1).impacts);
 await writeFile(join(out,'windows.json'),JSON.stringify(doc,null,2));await page.screenshot({path:join(out,id+'-'+visual+'.jpg')});
 }}
}finally{if(browser)await browser.close();if(app.exitCode==null)app.kill()}
