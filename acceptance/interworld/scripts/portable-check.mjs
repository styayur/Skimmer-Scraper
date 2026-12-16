import {createRequire} from 'node:module';
import {spawn,execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const {chromium}=createRequire(resolve('package.json'))('@playwright/test');
const base=dirname(fileURLToPath(import.meta.url));
const location=await mkdtemp(join(base,'trial-launch-'));
const cwd=join(location,'便携 RC3');
const exe=join(cwd,'windows','skimmer-scraper.exe');
const digest=async p=>createHash('sha256').update(await readFile(p)).digest('hex');
const zip=join(base,'RC3','Interworld-Windows-portable.zip');
execFileSync('python',['-m','zipfile','-e',zip,cwd],{windowsHide:true});
const dir=join(location,'local','Skimmer-Morphogenesis-RC3');
const env={...process.env,LOCALAPPDATA:join(location,'local'),QA_TEST_PATH:exe,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=0 --remote-debugging-address=127.0.0.1'};
const doc={archiveSha256:await digest(zip),exe:await digest(exe),launcher:await digest(join(cwd,'Play-Windows.cmd'))};
assert.equal(doc.exe,JSON.parse((await readFile(join(base,'windows-source.json'),'utf8')).replace(/^\uFEFF/,'')).exe);
const child=spawn(process.env.ComSpec,['/d','/c','Play-Windows.cmd'],{env,cwd,windowsHide:true,stdio:'ignore'});
let browser;
try{
 let port;
 for(let n=0;!port&&n<120;n++){
  await delay(250);assert.equal(child.exitCode,null);
  for(const f of ['EBWebView/DevToolsActivePort','DevToolsActivePort']){
   port=Number((await readFile(join(dir,'WebView',f),'utf8').catch(()=>'' )).split('\n')[0]);if(port)break;
  }
 }
 assert(port);doc.separateWebView=true;
 browser=await chromium.connectOverCDP('http://127.0.0.1:'+port);
 const ctx=browser.contexts()[0],page=ctx.pages()[0]??await ctx.waitForEvent('page');
 await page.waitForURL(/^https?:\/\/tauri\.localhost\//);
 await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
 const lib=await page.evaluate(()=>window.__TAURI__.core.invoke('desktop_environment'));
 doc.separateData=lib.directory.toLowerCase().startsWith(join(dir,'AppData','Local').toLowerCase()+'\\');
 assert(doc.separateData);
 doc.build=await page.evaluate(()=>fetch('/build-info.json').then(r=>r.json()));doc.browser=browser.version();
 assert.equal(doc.build.sourceCommit,'60bb8a0366fa4685911db4e665a35b777b5b5797');
 await page.locator('#start-button').click();
 await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().runTime>3);
 doc.flight=await page.evaluate(()=>{const s=window.__SKIMMER_SCRAPER__.snapshot();return {mode:s.mode,time:s.runTime,seed:s.seed,speed:s.speed,theme:s.theme?.id||s.themeId}});
 assert.equal(doc.flight.mode,'running');
 const remote=[],errors=[],ipc=[];
 page.on('request',r=>{
  const url=new URL(r.url());
  if(url.origin==='http://ipc.localhost' && ['/pack_list','/world_list'].includes(url.pathname))ipc.push(url.pathname);
  else if(/^https?:/.test(r.url()) && url.hostname!=='tauri.localhost')remote.push(r.url());
 });
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('/?debug=1&manualClock&theme=city&gen=4&seed=507816',page.url()).href);
 await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
 const step=t=>page.evaluate(async t=>{
  const g=window.__SKIMMER_SCRAPER__, s=await g.advance(t,{input:{yaw:0,pitch:0,roll:0,boost:true}});
  return {t:s.runTime,sky:s.interworld.sky,hops:s.interworld.crossings,armed:s.interworld.gate?.armed,speed:s.speed,release:s.worldReleases.at(-1),w:s.companions.map(w=>w.deployed),mode:s.mode};
 },t);
 const order=['silk-expanse','luminous-subterra','celestial-archipelago','vertical-core','verdant-abyss','worldforge','kinetic-city','dragonspine','city'];
 doc.transfers=[];
 for(const [i,sky] of order.entries()){
  await page.keyboard.press('j');
  let s=await step(.1);
  assert(s.armed);
  for(let n=0;n<35&&s.hops===i;n++) s=await step(.2);
  doc.transfers.push(s);
  assert.equal(s.hops,i+1); assert.equal(s.sky,sky);
  assert.equal(s.mode,'running');assert(!s.armed);
  assert.equal(s.release.bvhAfter+s.release.dynamicBvhAfter+s.release.rootChildrenAfter,0);
  assert(s.w.length===3&&s.w.every(Boolean));
 }
 doc.arrival=await step(.5);
 assert(doc.arrival.t>doc.transfers.at(-1).t && doc.arrival.speed>60);
 await page.keyboard.press('g');
 await page.locator('[data-sky="silk-expanse"]').click();
 await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().interworld.sky==='silk-expanse' && window.__SKIMMER_SCRAPER__.snapshot().mode==='running');
 doc.afterAtlas=await step(1);
 doc.errors=errors;doc.remote=remote;doc.tauriLocalIPC=ipc;
 assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
}finally{
 await browser?.close().catch(()=>{});
 if(child.exitCode==null)execFileSync('powershell.exe',['-NoProfile','-Command',"Get-Process -Name skimmer-scraper -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $env:QA_TEST_PATH } | ForEach-Object { $_.CloseMainWindow() | Out-Null }"],{env,windowsHide:true});
}
for(let i=0;i<50&&child.exitCode==null;i++)await delay(200);
doc.returnCode=child.exitCode;
assert.equal(doc.returnCode,0);
await writeFile(join(base,'portable-check.json'),JSON.stringify(doc,null,2)+'\n');
console.log(doc);
