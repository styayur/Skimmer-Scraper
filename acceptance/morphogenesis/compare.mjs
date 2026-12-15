import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const require=createRequire(resolve('package.json'));
const {chromium}=require('@playwright/test');
const {preview}=require('vite');
const output='../comparison';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
const results=[];
try{
  for(const [label,path] of [['stable','../baseline/site'],['rc','dist']]){
    const dist=resolve(path);
    const build=JSON.parse(await readFile(join(dist,'build-info.json'),'utf8'));
    const server=await preview({build:{outDir:dist},preview:{host:'127.0.0.1',port:0}});
    try{
      for(const theme of ['city','dragonspine','worldforge']){
        const page=await browser.newPage({viewport:{width:1152,height:648},locale:'zh-CN'});
        const errs=[];
        page.on('pageerror',e=>errs.push(e.message));
        await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,r=>r.abort());
        await page.goto(server.resolvedUrls.local[0]+'?theme='+theme+'&seed=334458&gen=4');
        await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{timeout:60000});
        await page.waitForTimeout(1000);
        // Playwright's fake RAF clock holds the same instant for both stock game builds.
        const here=Date.now();
        await page.clock.install({time:here});
        await page.clock.pauseAt(here+300);
        await page.evaluate(()=>{window.__SKIMMER_SCRAPER__.start()});
        for(let k=0;k<120;++k){
          const running=await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().mode==='running');
          if(running)break;
          await page.clock.runFor(16);
          await page.waitForTimeout(10);
        }
        await page.clock.runFor(640);
        const row=await page.evaluate(()=>{
          const s=window.__SKIMMER_SCRAPER__.snapshot();
          const gl=document.querySelector('#game-canvas').getContext('webgl2');
          const e=gl.getExtension('WEBGL_debug_renderer_info');
          return {renderer:gl.getParameter(e?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),fingerprint:s.worldFingerprint,position:s.position,
            mode:s.mode,seed:s.seed,runTime:s.runTime,impacts:s.shieldImpacts,companions:s.companions.length,version:window.__SKIMMER_SCRAPER__.version}
        });
        if(row.mode!=='running')throw Error(theme+' '+row.mode);
        await page.screenshot({path:join(output,label+'-'+theme+'.jpg'),quality:94});
        results.push({label,build,theme,errs,...row});
        console.log(label,theme,row.runTime,row.position,row.version);
        await writeFile(join(output,'paired.json'),JSON.stringify(results,null,2));
        await page.close();
      }
    }finally {await new Promise(resolve=>server.httpServer.close(resolve))}
  }
}finally{await browser.close()}
