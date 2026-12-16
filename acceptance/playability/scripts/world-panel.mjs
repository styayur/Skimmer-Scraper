// Run from the clean game checkout with dist built. No pose changes in this panel.
import { createRequire } from 'node:module';
import {resolve,join} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(resolve('package.json'));
const {chromium}=require('@playwright/test'),{preview}=require('vite');
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
const out=resolve(process.argv[2]??'../panel');
await mkdir(out,{recursive:true});
const doc={build:require(resolve('dist/build-info.json')),browser:browser.version(),origin:'game, fixed 120Hz steps, 3 aircraft, normal controls, no pose replacement',runs:[],errors:[]};
const save=async()=>writeFile(join(out,'panel.json'),JSON.stringify(doc,null,2));
const worlds=['celestial-archipelago','silk-expanse','luminous-subterra','vertical-core','verdant-abyss','city','kinetic-city','dragonspine','worldforge'];
try {
 for(const [index,id] of worlds.entries()) {
    const district=['vertical-core','verdant-abyss'].includes(id);
    const seed=507816;
    const url=server.resolvedUrls.local[0]+'?debug=1&manualClock&'+(district?'district='+id:'theme='+id+'&gen=4&seed='+seed);
    const page=await browser.newPage({viewport:{width:1152,height:648},locale:'zh-CN'});
    page.on('pageerror',e=>{doc.errors.push([id,e.message]);console.error(e.message)});
    await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,route=>{doc.errors.push([id,route.request().url()]);return route.abort()});
    await page.addInitScript(()=>{
      localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free'}));
      localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count:3,formation:'wedge'}));
    });
    await page.goto(url);
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running',null,{timeout:60000});
    const run={id,seed:district?null:seed,frames:[]};doc.runs.push(run);
    for(const [j,view] of ['chase','cockpit','panorama','wing'].entries()){
      if(j) {
        await page.keyboard.press('f');
        await page.locator('#camera-mode').selectOption(view,{timeout:6000});
        await page.keyboard.press('Escape');
        await page.evaluate(()=>{const g=window.__SKIMMER_SCRAPER__;if(g.snapshot().mode==='paused')g.resume()});
      }
      const rows=await page.evaluate(async ({j,sign})=>{
        const g=window.__SKIMMER_SCRAPER__,rows=[];
        for(let n=0;n<20;n++){
          const i=j*20+n, pre=g.snapshot();
          const yaw=sign*(i>=12&&i<22?-.43:i>=30&&i<44?.49:i>=57&&i<64?-.32:0);
          const pitch=i>=14&&i<18?.45:i>=32&&i<38?-.4:i>=49&&i<54?.4:0;
          const input={yaw,pitch,roll:0,boost:j===1||j===2,surface:i===0||i===56?'capture':i===10||i===72?(pre.glide.phase==='FLIGHT'?'none':'release'):'none'};
          const s=await g.advance(.25,{input});
          if(s.mode!=='running')throw Error('Unexpected '+s.mode);
          rows.push({t:s.runTime,p:s.position,v:s.speed,d:s.surfaceDistance,phase:s.glide.phase,view:s.cameraMode,
            input,impacts:s.shieldImpacts,wings:s.companions.map(w=>[w.deployed,w.impacts,w.uncovered]),
            resources:[s.streaming?.loadedChunks,s.streaming?.bvhCount,s.render.geometries,s.render.textures],buffering:s.buffering});
        }
        return rows;
      },{j,sign:index%2?-1:1});
      run.frames.push(...rows);await save();
      assert.equal(rows.at(-1).view,view);
      await page.screenshot({path:join(out,id+'-'+view+'.jpg'),quality:92});
    }
    const end=run.frames.at(-1);
    console.log(id,end.t,end.impacts,end.wings.map(w=>w[1]),run.frames.filter(s=>s.buffering).length);
    await page.close();
 }
 assert.equal(doc.errors.length,0);
}finally{await save();await browser.close();await new Promise(done=>server.httpServer.close(done))}
