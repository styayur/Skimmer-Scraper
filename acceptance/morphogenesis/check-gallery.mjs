import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(resolve('package.json'))('@playwright/test');
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:1440,height:980}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('requestfailed',r=>{if(!r.url().includes('.mp4'))errors.push(r.url())});
 await page.goto(pathToFileURL(resolve('../candidate/gallery.html')).href);
 const result=await page.evaluate(async()=>{
   const videos=[...document.querySelectorAll('video')];
   const images=[...document.querySelectorAll('img')];
   const data={images:[],videos:[]};
   for (const image of images) {
     image.loading='eager';
     await image.decode();data.images.push([image.getAttribute('src'),image.naturalWidth,image.naturalHeight]);
   }
   for (const v of videos) {
     if(v.readyState<1) await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve;v.onerror=reject;v.load()});
     await new Promise((resolve,reject)=>{v.onseeked=resolve;v.onerror=reject;v.currentTime=5.8});
     data.videos.push([v.getAttribute('src')||v.currentSrc.split('/').pop(),v.videoWidth,v.videoHeight,v.duration,v.readyState]);
   }
   return data;
 });
 await page.screenshot({path:resolve('../gallery-check.png')});
 await page.setViewportSize({width:390,height:840});
 const mobile=await page.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth]);
 await writeFile('../gallery-check.json',JSON.stringify({...result,mobile,errors},null,2));
 console.log(result.videos.length,result.images.length,mobile,errors);
 assert.equal(result.videos.length,13);assert.equal(result.images.length,116);
 assert(result.videos.every(([,w,h,s])=>w===1152&&h===648&&s>=5.95));
 assert.equal(mobile[0],mobile[1]);assert.deepEqual(errors,[]);
}finally{await browser.close()}
