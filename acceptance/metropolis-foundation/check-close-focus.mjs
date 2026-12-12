// Reproduce rapid close → Space on the offline district using Chromium keyboard events.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
const [game, output, url='http://127.0.0.1:8765/', chrome='C:/Program Files/Google/Chrome/Application/chrome.exe'] = process.argv.slice(2);
assert(game && output, 'Supply game checkout and fresh JSON output path');
assert(['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname));
const {chromium} = createRequire(path.resolve(game,'package.json'))('@playwright/test');
const browser=await chromium.launch({executablePath: chrome,headless:false});
const results={browser:browser.version(),events:[],trials:[]};
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  await page.goto(new URL('?district=vertical-core&visual=mesh',url).href);
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().localWorld);
  results.build=await page.evaluate(async()=> (await fetch('./build-info.json')).json());
  await page.locator('#start-button').click();
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().runTime>.2);
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().glide.phase==='GLIDING');
  await page.evaluate(()=>{
    window.inputs=[];
    for (const name of ['click','keydown','keyup']) window.addEventListener(name,e=>{
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      window.inputs.push({event:e.type,key:e.code,detail:e.detail,ms:performance.now(),mode:s.mode,flight:s.glide.phase,
        target:e.target.id||e.target.tagName,hidden:!!e.target.closest('[hidden]'),trusted:e.isTrusted});
    },true);
  });
  for(let i=0;i<12;i++) {
    await page.keyboard.press('g');
    const close=page.locator('#world-close');
    await close.waitFor({state:'visible',timeout:3000});
    await close.click();
    await page.keyboard.press('Space');
    const snapshot=await page.evaluate(()=>{
      const s=window.__SKIMMER_SCRAPER__.snapshot();
      return {mode:s.mode,runTime:s.runTime,flight:s.glide.phase,menu:!!document.querySelector('#pause-resume').getClientRects().length};
    });
    results.trials.push(snapshot);
    if (snapshot.mode==='paused') break;
  }
  results.events=await page.evaluate(()=>window.inputs);
  results.hiddenClicks=results.events.filter(e=>e.event==='click' && e.hidden);
  console.log(JSON.stringify({hiddenClicks:results.hiddenClicks,count:results.trials.length,last:results.trials.at(-1)}));
  assert.deepEqual(results.hiddenClicks,[]);
  assert.equal(results.trials.length,12);
  assert(results.trials.every(t=>t.mode==='running'&&!t.menu));
} finally {
  await browser.close();
  await writeFile(output,JSON.stringify(results,null,2)+'\n',{flag:'wx'});
}
