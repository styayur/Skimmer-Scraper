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
const cwd=join(location,'便携 RC2');
const exe=join(cwd,'windows','skimmer-scraper.exe');
const digest=async p=>createHash('sha256').update(await readFile(p)).digest('hex');
const zip=join(base,'candidate','Morphogenesis-Windows-portable.zip');
execFileSync('python',['-m','zipfile','-e',zip,cwd],{windowsHide:true});
const dir=join(location,'local','Skimmer-Morphogenesis-RC2');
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
 assert.equal(doc.build.sourceCommit,'8c6444b1e469ec296dc82334b327d63e2b32a764');
 await page.locator('#start-button').click();
 await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().runTime>3);
 doc.flight=await page.evaluate(()=>{const s=window.__SKIMMER_SCRAPER__.snapshot();return {mode:s.mode,time:s.runTime,seed:s.seed,speed:s.speed,theme:s.theme?.id||s.themeId}});
 assert.equal(doc.flight.mode,'running');
}finally{
 await browser?.close().catch(()=>{});
 if(child.exitCode==null)execFileSync('powershell.exe',['-NoProfile','-Command',"Get-Process -Name skimmer-scraper -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $env:QA_TEST_PATH } | ForEach-Object { $_.CloseMainWindow() | Out-Null }"],{env,windowsHide:true});
}
for(let i=0;i<50&&child.exitCode==null;i++)await delay(200);
doc.returnCode=child.exitCode;
assert.equal(doc.returnCode,0);
await writeFile(join(base,'portable-check.json'),JSON.stringify(doc,null,2)+'\n');
console.log(doc);
