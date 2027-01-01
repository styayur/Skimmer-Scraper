import assert from 'node:assert/strict';
import { chromium } from '../game/node_modules/playwright/index.mjs';
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { browserOptions } from '../game/scripts/qualification/flight-recording.mjs';
import { checkFrame } from '../game/scripts/qualification/visible-frame.mjs';
const root='https://styayur.github.io/Skimmer-Scraper/';
const site=JSON.parse(await readFile('stage/web/build-info.json'));
const historical=site.version==='0.23.0'?'v2w014-':'v2w013-';
const contemporary=site.version==='0.23.0'?'v2w015-':'v2w014-';
const names=['shipyard','strait','highport'];
const routes=names.map((name,i)=>[historical+(historical==='v2w013-'?['snowmelt','estuary','snowmelt-o8'][i]:name),contemporary+name]);
const seeds=[8131,8207,334458],shots=[],logs=[];
const browser=await chromium.launch(browserOptions);
await mkdir('live/browser',{recursive:true});
try{
  for(const [i,pair] of routes.entries())for(const [j,theme] of pair.entries()){
    const p=await browser.newPage({viewport:{width:960,height:528},locale:'en-US'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240));});
    const url=root+'?theme='+theme+'&gen=4&seed='+seeds[i];
    await p.goto(url,{timeout:120000});
    await p.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{timeout:120000});
    assert.deepEqual(await p.evaluate(async()=>await (await fetch('build-info.json',{cache:'no-store'})).json()),site);
    await p.click('#start-button');
    await p.waitForFunction(()=>{
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      return s.mode==='running'&&!s.buffering&&s.streaming.coverageComplete&&s.runTime>=1.1;
    },null,{timeout:120000});
    if(j)await p.keyboard.press('j');
    await p.waitForFunction(contemporary=>{
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      return s.runTime>=2&&(!contemporary||(s.horizons?.following&&s.horizons.passed>=1));
    },Boolean(j),{timeout:90000});
    const sample=await p.evaluate(()=>{
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      const gl=document.querySelector('#game-canvas').getContext('webgl2');
      return {theme:s.theme,seed:s.seed,time:s.runTime,engine:s.motion.engine,coverage:s.streaming.coverageComplete,
        active:s.streaming.activeChunks,trees:s.streaming.bvhCount,impacts:s.shieldImpacts,
        mode:s.mode,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        fingerprint:s.worldFingerprint,debug:s.debugInput,boats:s.dynamicStructures?.length,channel:s.horizons};
    });
    assert.equal(sample.theme,theme);
    assert.equal(sample.seed,seeds[i]);
    const binding=theme.startsWith('v2w013-')?'tidal':theme.startsWith('v2w014-')?'horizons':'continuum';
    assert.equal(sample.engine,site[binding].engine);
    assert(!sample.debug && sample.coverage && sample.active>0 && sample.active===sample.trees &&
      sample.active<=41 && sample.mode==='running' && sample.impacts===0,JSON.stringify(sample));
    if(j)assert.equal(sample.boats,binding==='continuum'?6:3);
    const label=theme+' · '+seeds[i];
    const image=await p.screenshot({type:'jpeg',quality:92,path:'live/browser/'+theme+'.jpg'});
    const visible=await checkFrame(p,image,label);
    if(j){
      assert(sample.channel.following&&sample.channel.passed>=1);
      await p.keyboard.down('q');
      try{
        await p.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().horizons?.following===false);
        sample.manual=await p.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().horizons);
      }finally{await p.keyboard.up('q')}
      assert.equal(sample.manual.following,false);
    }
    assert.deepEqual(errors,[]);
    logs.push({url,...sample,visible,errors});
    shots.push({label,data:'data:image/jpeg;base64,'+image.toString('base64')});
    await p.close();
    console.log(sample);
  }
  await writeFile('live/browser/report.json',JSON.stringify({site,logs},null,2));
  const p=await browser.newPage({viewport:{width:1648,height:1610},deviceScaleFactor:1});
  await p.setContent('<style>body{margin:0;padding:22px 24px;color:#e8f1f4;background:#0d1f29;font:24px Arial}main{display:grid;grid-template-columns:1fr 1fr;gap:20px}header{margin:6px 0 22px 0;font-size:32px}article{color:#98dddb;font:22px monospace}img{display:block;width:100%;margin:10px 0 0}footer{color:#bbd1db;font:18px monospace;margin:18px 0 0}</style><header>Skimmer-Scraper · '+site.version+' &nbsp; / &nbsp; Preserved routes and new coastlines</header><main></main><footer>Chromium · SwiftShader &nbsp; '+site.sourceCommit+'</footer>');
  await p.evaluate(async shots=>{
    for(const shot of shots){
      const el=document.createElement('article'),pic=new Image();
      el.textContent=shot.label;pic.src=shot.data;el.appendChild(pic);
      document.querySelector('main').appendChild(el);await pic.decode();
    }
  },shots);
  const output=await p.screenshot({path:'live/visual-comparison.jpg',type:'jpeg',fullPage:true,quality:93});
  console.log('Compared six production routes',createHash('sha256').update(output).digest('hex'));
}finally{await browser.close()}
