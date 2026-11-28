import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
const {chromium}=createRequire(path.resolve('candidate/package.json'))('@playwright/test');
const index=Number(process.env.WORLD);
const seeds=[334458,479568308,501763084];
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{cwd:path.resolve('candidate'),stdio:'inherit'});
const url='http://127.0.0.1:4173/?seed=334458&world=stable&gen=4&preset=city';
let browser,page;
const errors=[];
const save=(key,obj)=>fs.writeFileSync('out/'+key+'.json',JSON.stringify(obj,null,2));
try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await wait(150);}
  browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
  const context=await browser.newContext({viewport:{width:960,height:540},deviceScaleFactor:1,locale:'en-US'});
  await context.addInitScript(()=>{
    let hold=false;const queue=new Map();let serial=0;const native=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=cb=>{const id=++serial;queue.set(id,cb);if(!hold)native(t=>{if(!hold&&queue.delete(id))cb(t);});return id;};
    window.cancelAnimationFrame=id=>queue.delete(id);
    window.__delivery={hold(){hold=true;},pulse(){for(const [id,cb] of [...queue])if(queue.delete(id))cb(1);}};
  });
  page=await context.newPage();page.on('pageerror',e=>errors.push(String(e.stack||e)));
  await page.goto(url);await page.waitForFunction(()=>!!window.__SKIMMER_SCRAPER__?.snapshot()?.ready,undefined,{polling:100,timeout:60000});
  await page.keyboard.press('f');await page.locator('#advanced-flight-settings > summary').click();await page.locator('#comfort-settings > summary').click();
  const quality=page.locator('#quality-button');if(/balanced/i.test(await quality.textContent()))await quality.click();
  assert.match(await quality.textContent(),/high/i);
  await page.locator('#rules-close').click();
  const arrivals=await page.evaluate(async({index,seeds})=>{
    window.__delivery.hold();const g=window.__SKIMMER_SCRAPER__;await g.start();const data=[];
    for(let w=1;w<=index;w++){
      await g.setPose({x:0,y:390,z:120},{yaw:0,roll:0,pitch:0});await g.advance(.15);
      await g.setPose({x:0,y:519,z:120},{yaw:0,roll:0,pitch:1.15});let s=g.snapshot();
      for(let n=0;n<100&&s.journey.crossings<w;n++)s=await g.advance(.1);
      if(s.seed!==seeds[w]||s.journey.crossings!==w||s.journey.phase!=='ASCENT')throw Error('wrong journey arrival '+JSON.stringify(s.journey));
      data.push({index:w,seed:s.seed,release:s.worldReleases.at(-1)});
    }
    await g.setPose({x:0,y:390,z:120},{yaw:0,roll:0,pitch:0});await g.advance(2);
    await g.setPose({x:0,y:390,z:120},{yaw:0,roll:0,pitch:0});
    return data;
  },{index,seeds});
  await page.keyboard.down('q');await page.keyboard.down('Shift');
  const all=[];
  for(const [stage,advance] of [[1,1],[6,5]]) {
    await page.evaluate(async t=>{await window.__SKIMMER_SCRAPER__.advance(t);},advance);
    for(const [width,height] of [[960,540],[1920,1080]]) {
      await page.setViewportSize({width,height});
      const snap=await page.evaluate(async({width,height})=>{
        const g=window.__SKIMMER_SCRAPER__,until=performance.now()+50000;
        let stable=0,prev='';
        while(performance.now()<until){
          window.__delivery.pulse();
          await new Promise(r=>setTimeout(r,70));
          const s=g.snapshot(),st=s.streaming,canvas=document.getElementById('game-canvas');
          const key=JSON.stringify(s.chunkStates.map(c=>[c.key,c.state,c.fingerprint]).sort());
          if(canvas.width===width&&canvas.height===height&&!st.generatingChunks&&!st.queuedChunks&&key===prev)stable++;else stable=0;
          if(stable===3)return {seed:s.seed,index:s.journey.worldIndex,phase:s.journey.phase,position:s.position,attitude:s.attitude,velocity:s.velocity,camera:s.cameraPosition,
            mode:s.mode,rules:s.rules,companions:s.companions.map(a=>[a.id,a.deployed,!a.uncovered,a.position]),settings:s.companionSettings,
            glide:s.glide.phase,music:s.music,debugInput:s.debugInput,fingerprint:s.worldFingerprint,impacts:s.shieldImpacts,streaming:s.streaming};
          prev=key;
        }
        throw Error('not settled '+JSON.stringify(g.snapshot().streaming));
      },{width,height});
      assert.equal(snap.mode,'running');assert.equal(snap.seed,seeds[index]);assert.equal(snap.index,index);assert.equal(snap.phase,'ASCENT');
      assert.equal(snap.rules.mode,'free');assert.equal(snap.rules.shield,true);assert.equal(snap.glide,'FLIGHT');assert.equal(snap.debugInput,false);
      assert.equal(snap.settings.count,3);assert.equal(snap.settings.behavior,'formation');assert(snap.companions.every(a=>a[1]&&a[2]));
      assert.equal(snap.music.enabled,true);
      const output=await page.evaluate(async want=>{const api=window.__indexTrial();try{return await api.run(want);}finally{api.dispose();}},stage===1&&width===960);
      const key=[index,stage,width].join('-');
      for(const [label,data] of Object.entries(output.images))fs.writeFileSync('out/'+key+'-'+label+'.png',Buffer.from(data,'base64'));
      delete output.images;
      save(key,{...output,snap,arrivals,source:execFileSync('git',['-C','candidate','rev-parse','HEAD'],{encoding:'utf8'}).trim(),
        base:'67a568705cd0cabe18d467f465ae745e784aa245',browser:browser.version(),errors});
      assert.deepEqual(output.stats.baseline.frame,output.stats.indexed.frame);
      assert(output.stats.baseline.totals.scene.draws>5&&output.stats.baseline.totals.shadow.draws>0);
      assert.equal(output.pixelDiff.pixels,0,'pixel differences');assert.equal(output.repeatDiff.pixels,0,'unstable control');
      assert(output.negativeImageControl.pixels>100,'empty-world control must change the picture');
      assert.deepEqual(output.buffer,[width,height]);assert.deepEqual(errors,[]);
      all.push(key);console.log('verified',key,output.pixelDiff,output.stats.baseline.frame);
    }
  }
  save('complete',{all,run:process.env.GITHUB_RUN_ID,index});
} catch(e) {
  save('failure',{error:String(e.stack||e),errors});throw e;
} finally {await browser?.close();server.kill();}
