import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {writeFile,readdir,access} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(resolve('package.json'))('@playwright/test');
const root=resolve(process.argv[2]);
const browser=await chromium.launch({channel:'chrome',args:['--disable-gpu']});
const data={browser:browser.version(),errors:[],network:[],video:{},screens:[]};
try{
const page=await browser.newPage({viewport:{width:1280,height:810}});
page.on('pageerror',e=>data.errors.push(e.message));
page.on('request',r=>{if(/^https?:/.test(r.url()))data.network.push(r.url())});
await page.goto(pathToFileURL(join(root,'candidate/gallery.html')).href);
await page.screenshot({path:join(root,'desktop-gallery.jpg'),quality:86});
for(const [width,height] of [[1280,810],[390,844],[320,690]]){
 await page.setViewportSize({width,height});
 if(width===390)await page.screenshot({path:join(root,'mobile-gallery.jpg'),quality:86});
 for(const key of ['silk','cave','sky']){
   for(const id of ['worlds','cameraWorld','longWorld'])await page.locator('#'+id+' button[data-key='+key+']').click();
   assert(await page.evaluate(async()=>{
     await Promise.all([...document.images].map(img=>{img.loading='eager';return img.decode()}));
     return document.documentElement.scrollWidth<=window.innerWidth;
   }),String(width)+key);
 }
 data.screens.push(width);
}
await page.locator('#slice').focus();await page.keyboard.press('ArrowRight');assert.equal(await page.locator('#slice').inputValue(),'51');
await page.locator('#seek').click();
await page.waitForFunction(()=>document.querySelector('#minute').currentTime>40);
await page.keyboard.press('Escape');
for(const id of ['pairs','bridge','shaft','crossing','escape','retry']){
 await page.locator('button[data-pair='+id+']').click();
 await page.waitForFunction(id=>[...document.querySelectorAll('#'+id+' video')].every(v=>v.currentTime>0.1),id);
}
await page.locator('#marks button').last().click();
await page.waitForFunction(()=>document.querySelector('#long').currentTime>280);
await page.evaluate(()=>document.querySelectorAll('video').forEach(v=>v.pause()));
const files=await readdir(join(root,'candidate/media'));
for(const f of files.filter(f=>f.endsWith('.mp4'))){
 const v=await page.evaluate(f=>new Promise((resolve,reject)=>{
 const video=document.createElement('video');video.muted=true;
 video.onloadedmetadata=()=>{const result=[video.videoWidth,video.videoHeight,video.duration];video.removeAttribute('src');video.onerror=null;resolve(result)};
 video.onerror=()=>reject(Error(f));video.src='media/'+f;video.load();
 }),f);
 assert.deepEqual(v.slice(0,2),[1152,648]);data.video[f]=v[2];
 if(!f.includes('retry'))assert.equal(v[2],f.includes('cross')?3:/^(hold|neutral|rise)/.test(f)?8:f.includes('long')?330:f.includes('minute')?60:f.includes('test')?(f.includes('sky')?4.75:7.75):21)
}
data.images=files.filter(f=>f.endsWith('.jpg')).length;
await access(join(root,'candidate/真人试飞.md'));
assert.deepEqual(data.errors,[]);assert.deepEqual(data.network,[]);
console.log(data);
}finally{await writeFile(join(root,'gallery-check.json'),JSON.stringify(data,null,2));await browser.close()}
