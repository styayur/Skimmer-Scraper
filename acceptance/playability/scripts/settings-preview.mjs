import { createRequire } from 'node:module';
import {resolve} from 'node:path';
import {writeFile,readFile} from 'node:fs/promises';
const req=createRequire(resolve('package.json'));
const {chromium}=req('@playwright/test'),{preview}=req('vite');
const [dist,out]=process.argv.slice(2);
const server=await preview({build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},locale:'zh-CN'});
 await page.addInitScript(()=>{
    const draw=WebGL2RenderingContext.prototype.drawElements;
    window.draws=0;WebGL2RenderingContext.prototype.drawElements=function(...args){window.draws++;return draw.apply(this,args)};
 });
 await page.goto(server.resolvedUrls.local[0]);
 await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
 const doc={build:JSON.parse(await readFile(resolve(dist,'build-info.json'))),browser:browser.version(),snapshots:[]};
 const mark=async name=>doc.snapshots.push({name,...await page.evaluate(()=>({ms:performance.now(),draws:window.draws,phase:window.__SKIMMER_SCRAPER__.snapshot().mode}))});
 await page.keyboard.press('f');
 await page.locator('#rules-panel').waitFor({state:'visible'});
 await mark('settings');
 await page.locator('#advanced-flight-settings > summary').click();
 await page.locator('.voice-settings > summary').click();
 await page.locator('#voice-output').selectOption('local');
 await mark('ready');
 await page.locator('#voice-preview').click();
 await mark('clicked');
 await page.waitForTimeout(2800);
 await mark('idle');
 await page.keyboard.press('Escape');
 await page.locator('#rules-panel').waitFor({state:'hidden'});
 await mark('closed');
 await page.waitForTimeout(1500);
 await mark('title');
 console.log(doc.snapshots);await writeFile(out,JSON.stringify(doc,null,2));
} finally {await browser.close();await new Promise(done=>server.httpServer.close(done))}
