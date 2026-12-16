import { createRequire } from 'node:module';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(resolve('package.json'));
const {chromium}=require('@playwright/test'),{preview}=require('vite');
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report=[];
try{
 await mkdir(process.argv[2],{recursive:true});
 for(const world of ['verdant-abyss','vertical-core'])for(const mode of ['mesh','hybrid']){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
    await page.addInitScript(()=>{
    window.events=[];
    let frame=0;
    const trace=name=>window.events.push([name,Math.round(performance.now()),frame]);
    const draw=WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements=function(...args){frame++;return draw.apply(this,args)};
    function watch(){trace('raf');requestAnimationFrame(watch)}requestAnimationFrame(watch);
    for(const key of ['pointermove','pointerdown','click'])addEventListener(key,()=>trace(key),true);
  });
  const start=Date.now(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]+'?district='+world+'&visual='+mode);
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().localWorld,null,{timeout:60000});
  const title=Date.now();await page.evaluate(()=>window.events.push(['ready',Math.round(performance.now())]));await page.locator('#start-button').click();
  const click=Date.now();
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().runTime>.5);
  const last=await page.evaluate(()=>{
    const c=document.getElementById('game-canvas'), gl=c.getContext('webgl2'), e=gl.getExtension('WEBGL_debug_renderer_info');
    return {events:window.events,build:window.__SKIMMER_SCRAPER__.snapshot().version,renderer:gl.getParameter(e.UNMASKED_RENDERER_WEBGL),size:[c.width,c.height],mode:window.__SKIMMER_SCRAPER__.snapshot().mode}
  });
  report.push({world,visual:mode,title:title-start,click:click-title,...last,errors});
  console.log(world,mode,last.mode,title-start,click-title);
  await writeFile(process.argv[2]+'/launch.json',JSON.stringify(report,null,2));
  await page.close();
 }
}finally{await browser.close();await new Promise(done=>server.httpServer.close(done))}
