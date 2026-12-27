import {preview} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

const dir=process.argv[2];
assert(dir,'Provide a new output folder');
await mkdir(dir);
const port=Number(process.argv[3]??54639);
assert(Number.isInteger(port)&&port>=1024&&port<65536);
const server=process.argv[3]?null:await preview({preview:{port,host:'127.0.0.1',strictPort:true}});
const browser=await chromium.launch({channel:'chromium',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
try {
  for(const [theme,seed] of [['v2w013-snowmelt',8131],['v2w013-estuary',8207],['v2w013-snowmelt-o16',8131],['v2w091-estuary',8131]]){
    const page=await browser.newPage({locale:'zh-CN',viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300))});
    try{
      await page.goto('http://127.0.0.1:'+port+'/?autostart=1&gen=4&theme='+theme+'&seed='+seed);
      const {sourceCommit,dirty}=await page.evaluate(async()=>await (await fetch('build-info.json')).json());
      assert.equal(dirty,false);
      assert.match(sourceCommit,/^[a-f0-9]{40}$/);
      await page.waitForFunction(()=> {
        const s=window.__SKIMMER_SCRAPER__?.snapshot();
        return s && s.mode==='running' && s.runTime>1.95 && !s.buffering && s.streaming?.coverageComplete;
      },null,{timeout:95000});
      if(theme.startsWith('v2w013')){
        const trace=page.waitForEvent('download',{timeout:12000});
        await page.keyboard.press('k');
        await (await trace).saveAs(dir+'/'+theme+'-flight.json');
        await page.keyboard.press('p');
        await page.waitForSelector('html[data-photo="tidal"]',{timeout:5000});
        if(theme.endsWith('-o16')){
          await page.keyboard.press('j');
          assert.ok(Number(await page.locator('html').getAttribute('data-review-tick'))>0);
        }
        for(let k=0;k<7;k++)await page.keyboard.press('ArrowLeft');
        await page.keyboard.press('Equal');
        const photo=page.waitForEvent('download',{timeout:10000});
        await page.keyboard.press('Enter');
        await (await photo).saveAs(dir+'/'+theme+'-photo.png');
        await page.keyboard.press('p');
        await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
      }
      const data=await page.evaluate(()=>{
        const s=window.__SKIMMER_SCRAPER__.snapshot();
        const {motion,theme,streaming,dynamicStructures,runTime,position,impacts}=s;
        const gl=document.querySelector('#game-canvas').getContext('webgl2');
        const info=gl.getExtension('WEBGL_debug_renderer_info');
        return {theme,step:document.documentElement.dataset.motionEngine,engine:motion.engine,streaming,dynamicStructures,
          runTime,position,impacts,renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'unknown'};
      });
      const report={browser:browser.version(),sourceCommit,dirty,seed,...data,errors};
      await writeFile(dir+'/'+theme+'.json',JSON.stringify(report,null,2)+'\n');
      console.log(theme,data.engine,data.runTime,data.streaming.activeChunks,data.dynamicStructures?.length,errors);
      assert.equal(data.theme,theme);
      assert.equal(data.engine,theme.startsWith('v2w013')?'jielliuq/0.10.0-dev.2':'jielliuq/0.7.0');
      assert.equal(data.step,data.engine);
      assert.equal(data.streaming.bvhCount,data.streaming.activeChunks);
      assert.equal(data.dynamicStructures.length,theme.startsWith('v2w013')?3:0);
      assert.deepEqual(errors,[]);
    }finally{
      await page.screenshot({path:dir+'/'+theme+'.jpg',quality:86});
      console.log(errors);
      await page.close();
    }
  }
}finally{ await browser.close();await server?.close() }
