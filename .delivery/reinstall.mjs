// Run the shipping client's controls. Retain only playback levels, timings
// and UI evidence, never the decoded signal. This is not a speaker test.
import {chromium} from '../game/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {checkHorizons} from '../game/scripts/desktop-horizons.mjs';
const published=JSON.parse(await readFile('published.json'));
const executable=process.argv[2];
const digest=createHash('sha256').update(await readFile(executable)).digest('hex');
assert.equal(digest,published.installed.executableSha256.toLowerCase());
const out='observations';
const result={sha:published.sourceCommit,installer:published.installerSha256,executable:digest,
              hardwareEndpointMeasured:false,errors:[]};
async function run(page,native){
  page.setDefaultTimeout(130000);
  const client=native?'installed':'web';
  page.on('pageerror',e=>result.errors.push([client,e.message]));
  const base=native?new URL('/',page.url()):new URL('https://styayur.github.io/Skimmer-Scraper/');
  if(native)assert.match(base.origin,/^https?:\/\/tauri\.localhost$/);
  // Match the repository's release sound diagnostic. Observe the media
  // element without injecting input, replacing resources or writing audio.
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(...args){
      if(this.src&&new URL(this.src).pathname.includes('/music/'))window.__qaElement=this;
      return play.apply(this,args);
    };
    document.addEventListener('click',()=>{
      window.__qaContext=new AudioContext();
      void window.__qaContext.resume();
    },{once:true,capture:true});
  });
  await page.goto(base.href+'?theme=worldforge&seed=amber');
  const ready=()=>page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
  await ready();
  const runtime=await page.evaluate(async()=>{
    const gl=document.querySelector('#game-canvas').getContext('webgl2');
    return {origin:location.origin,native:!!window.__TAURI__,userAgent:navigator.userAgent,
      app:await (await fetch('./build-info.json',{cache:'no-store'})).json(),
      renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)};
  });
  assert.equal(runtime.native,native);
  assert.deepEqual(runtime.app,native?published.installed.runtime.app:published.web);
  const receipt=result[client]={runtime,previews:[]};
  await page.locator('#start-button').click();
  await page.waitForFunction(()=>{
    const m=window.__SKIMMER_SCRAPER__?.snapshot().music;
    return m?.playing&&m.enabled&&m.world==='forge'&&m.mediaTime>.4&&m.volume>0;
  });
  receipt.playback=await page.evaluate(async()=>{
    const video=window.__qaElement, ctx=window.__qaContext;
    const stream=video.captureStream(),source=ctx.createMediaStreamSource(stream),meter=ctx.createAnalyser();
    const start=video.currentTime;
    source.connect(meter);
    const buffer=new Float32Array(meter.fftSize);
    let peak=0;
    try{
      for(let i=0;i<28;i++){
        await new Promise(resolve=>setTimeout(resolve,45));
        meter.getFloatTimeDomainData(buffer);
        for(const x of buffer)peak=Math.max(peak,Math.abs(x));
      }
    }finally{source.disconnect();meter.disconnect()}
    const asset=new URL(video.currentSrc);
    return {start,end:video.currentTime,peak,local:asset.origin===location.origin,path:asset.pathname};
  });
  const m=receipt.playback;
  assert(m.local&&m.end>m.start&&m.peak>.0001&&/\/music\/forge-[01]\.opus$/.test(m.path),JSON.stringify(m));
  await page.reload();
  await ready();
  await page.keyboard.press('f');
  await page.locator('#advanced-flight-settings > summary').click();
  await page.locator('.voice-settings > summary').click();
  await page.locator('#voice-output').selectOption('local');
  for(const language of ['zh-CN','en-US']){
    await page.locator('#voice-language').selectOption(language);
    for(const id of [1,2,3]){
      await page.locator('#voice-preview-agent').selectOption(String(id));
      const clip=page.waitForResponse(r=>r.ok()&&new URL(r.url()).pathname.endsWith('/radio/'+language+'/'+id+'-preview.opus'));
      await page.locator('#voice-preview').click();
      await clip;
      await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().voice.preview.phase==='completed');
      receipt.previews.push({language,id,completed:true});
    }
  }
  if(native){
    if(runtime.app.version==='0.23.0'){
      const {checkContinuum}=await import('../game/scripts/desktop-continuum.mjs');
      await checkContinuum(page,out,runtime,result.errors);
    }else await checkHorizons(page,out,runtime,result.errors);
  }
  assert.deepEqual(result.errors,[]);
}
const profile=await mkdtemp(join(tmpdir(),'stable-client-'));
let web,desktop,app;
try{
  app=spawn(executable,[],{env:{...process.env,WEBVIEW2_USER_DATA_FOLDER:profile,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-address=127.0.0.1 --remote-debugging-port=0'}});
  await once(app,'spawn');
  let port;
  for(let i=0;i<225&&!port;i++){
    assert.equal(app.exitCode,null);
    for(const file of ['EBWebView/DevToolsActivePort','DevToolsActivePort']){
      const value=await readFile(join(profile,file),'utf8').catch(()=>'');
      if(value){port=Number(value.split('\n')[0]);break}
    }
    if(!port)await delay(200);
  }
  assert(port);
  desktop=await chromium.connectOverCDP('http://127.0.0.1:'+port);
  const context=desktop.contexts()[0],page=context.pages()[0]??await context.waitForEvent('page');
  await page.waitForURL(/^https?:\/\/tauri\.localhost\//);
  await run(page,true);
  await desktop.close();
  app.kill();
  web=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  await run(await web.newPage(),false);
  result.passed=true;
}finally{
  await web?.close();
  await desktop?.close().catch(()=>{});
  if(app&&!app.killed)app.kill();
  console.log(JSON.stringify(result));
  await writeFile(out+'/clients.json',JSON.stringify(result,null,2)+'\n');
}
