// Closed-loop experiment. Browser downloads alone enter the world compiler.
// A side excursion through the second arch tests repair attribution and reflight.
import {chromium} from '@playwright/test';
import {preview} from 'vite';
import {crossingPath} from '#v2w-tidal/flight';
import {readTidalKey,tidalKey} from '#v2w-tidal/tidal';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [compiler,out,external]=process.argv.slice(2);
assert(compiler&&out,'Provide trusted local compiler CLI and a new evidence directory');
const adapter=resolve('vendor/jielliuq-frontier/runtime/dist/three.js');
await mkdir(out);
const standalone=!external||external==='--panel';
const port=Number(standalone?53681:external);
assert(Number.isInteger(port)&&port>1024&&port<65536);
const server=!standalone?null:await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const browser=await chromium.launch({channel:'chromium',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
let sourceCommit,revisionPage;
const pane=process.argv.includes('--panel');
const dump=(file,obj)=>writeFile(file,JSON.stringify(obj,null,2)+'\n');
async function fly(name,seed,key,label,offset){
  const prefix=join(out,name+'-'+label);
  const recipe=readTidalKey(key);
  assert.equal(recipe?.theme,name);
  const navigated=revisionPage;
  revisionPage=undefined;
  const page=navigated??await browser.newPage({viewport:{width:1280,height:720},locale:'zh-CN'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250));});
  try{
    if(!navigated)await page.goto('http://127.0.0.1:'+port+'/?autostart=1&profile=flight&gen=4&theme='+key+'&seed='+seed);
    const identity=await page.evaluate(async()=>await (await fetch('build-info.json')).json());
    sourceCommit??=identity.sourceCommit;
    assert.match(sourceCommit,/^[a-f0-9]{40}$/);
    assert.equal(sourceCommit,identity.sourceCommit);
    assert.equal(identity.dirty,false);
    await page.waitForFunction(()=>{
      const s=window.__SKIMMER_SCRAPER__?.snapshot();
      return s?.mode==='running'&&!s.buffering&&s.streaming.coverageComplete&&s.runTime>.55;
    },null,{timeout:90000});
    const path=crossingPath(name,seed);
    const targets=Array.from({length:600},(_,i)=>{
      const z=200-i,[x,y]=path(z);
      // Start after the first arch. Smoothly reach the right bank by z=-80.
      const u=Math.min(1,Math.max(0,(39-z)/119));
      return [x+offset*u*u*(3-2*u),y+10];
    });
    const result=await page.evaluate(targets=>new Promise((resolve,reject)=>{
      const down=new Set(),events=[],points=[];
      const key=(code,press,t)=>{
        if(down.has(code)===press)return;
        if(press)down.add(code);else down.delete(code);
        window.dispatchEvent(new KeyboardEvent(press?'keydown':'keyup',{code,cancelable:true}));
        events.push([t,code,press]);
      };
      const end=performance.now()+45000;
      let next=0;
      function fly(){
        const s=window.__SKIMMER_SCRAPER__.snapshot();
        if(performance.now()>end||s.mode!=='running')return reject(Error('Flight stopped'));
        if(s.position.z<=-232||s.shieldImpacts>0||s.runTime>9){
          for(const k of down)key(k,false,s.runTime);
          return resolve({events,points,theme:s.theme,engine:s.motion.engine,final:s.position,at:s.runTime,
            covered:s.streaming.coverageComplete,stops:s.bufferingEvents.entries,impacts:s.shieldImpacts});
        }
        if(s.streaming.coverageComplete&&!s.buffering){
          if(s.runTime>=next){points.push([s.runTime,s.position,s.speed]);next=s.runTime+.1;}
          const look=Math.max(36,s.speed*.6);
          const [a,b]=targets[Math.round(200-s.position.z+look)];
          const x=a-s.position.x,y=b-s.position.y;
          const steer=(a,b,e,c,k)=>{
            const residual=e-c*Math.abs(c)*k/10.4;
            key(a,residual>.008,s.runTime);key(b,residual<-.008,s.runTime);
          };
          steer('KeyS','KeyW',Math.atan2(y,Math.hypot(look,x))-s.attitude.pitch,s.control.pitch,1.18);
          steer('KeyQ','KeyE',-Math.atan2(x,look)-s.attitude.yaw,s.control.yaw,.56);
        }
        requestAnimationFrame(fly);
      }
      requestAnimationFrame(fly);
    }),targets);
    const flight=prefix+'-flight.json';
    const dl=page.waitForEvent('download',{timeout:10000});
    await page.keyboard.press('k');
    await (await dl).saveAs(flight);
    let target;
    if(pane){
      await page.keyboard.press('i');
      const panel=page.locator('#tidal-study[data-result]');
      await panel.waitFor({timeout:22000});
      const state=await panel.getAttribute('data-result');
      assert.equal(state,label==='original'?'revision':'clear');
      const link=panel.locator('a');
      target=await link.count()?await link.getAttribute('href'):null;
      await dump(prefix+'-display.json',{state,target,text:await panel.innerText()});
    }
    await page.screenshot({path:prefix+'.jpg',quality:90});
    const bytes=await readFile(flight),trace=JSON.parse(bytes);
    await dump(prefix+'.json',{sourceCommit,dirty:identity.dirty,seed,offset,browser:browser.version(),errors,...result});
    assert.deepEqual(errors,[]);
    assert.equal(result.theme,key);
    assert.equal(trace.opening,recipe.opening);
    assert.equal(trace.seed,seed);
    assert.equal(trace.theme,name);
    assert.equal(trace.truncated,false);
    assert.equal(trace.engine,result.engine);
    assert.ok(result.covered);
    const report=JSON.parse(execFileSync(process.execPath,[resolve(compiler),adapter,flight],{encoding:'utf8'}));
    await dump(prefix+'-audit.json',report);
    assert.equal(report.variant,'flight');
    assert.equal(report.input,createHash('sha256').update(bytes).digest('hex'));
    assert.equal(trace.impacts.length,report.impactAudit.reproduced);
    if(pane&&label==='original'){
      assert.equal(target,'?autostart=1&gen=4&theme='+report.revision.theme+'&seed='+seed);
      await page.locator('#tidal-study a').click();
      await page.waitForURL(url=>url.search===target);
      revisionPage=page;
    }else if(pane){
      assert.equal(target,null);
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot()?.mode==='running');
    }
    console.log(name,label,trace.positions.length-1,trace.impacts,report.trials.map(t=>[t.opening,t.tick,t.status,t.feature]));
    return {key,impacts:trace.impacts,ticks:trace.positions.length-1,end:trace.positions.at(-1),
      openings:report.trials.map(t=>t.opening),first:report.trials[0],revision:report.revision};
  }finally{if(revisionPage!==page)await page.close()}
}
const rows=[];
try{
  for(const [name,seed] of [['snowmelt',8131],['estuary',8207]]){
    const offset=42;
    const before=await fly(name,seed,tidalKey(name),'original',offset);
    assert.equal(before.first.chord,'attempted');
    assert.equal(before.first.editable,true);
    assert.equal(before.first.tick,before.impacts[0]);
    assert.equal(before.revision?.seed,seed);
    const after=await fly(name,seed,before.revision.theme,'revised',offset);
    assert.equal(after.first.status,'NO_CONTACT');
    assert.equal(after.impacts.length,0);
    assert.ok(after.end.z<=-232);
    rows.push({name,seed,offset,before,after});
    await dump(join(out,'repair.json'),{scope:'Headless path-following at fixed offset. Same policy, independent browser inputs. No trace perturbation.',sourceCommit,pane,rows});
  }
}finally{await browser.close();await server?.close()}
