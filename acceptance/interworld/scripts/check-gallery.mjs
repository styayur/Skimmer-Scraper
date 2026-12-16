import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(process.cwd()+'/package.json')('playwright');
const b=await chromium.launch({channel:'chrome',args:['--disable-gpu']});
const report={browser:b.version(),issues:[],clips:[],widths:[]};
const base=new URL('RC3/gallery.html',import.meta.url);
try{
const p=await b.newPage({viewport:{width:1440,height:940},locale:'zh-CN'});
p.on('pageerror',e=>report.issues.push(e.message));
await p.route(/^https?:/,r=>{report.issues.push(r.request().url());return r.abort()});
await p.goto(base.href);
await p.waitForFunction(()=>document.images.length===9 && Array.from(document.images).every(img=>img.naturalWidth));
await p.screenshot({path:new URL('gallery-screen.jpg',import.meta.url).pathname.slice(1),quality:90});
for(let i=0;i<9;i++){
 await p.locator('button').nth(i).click();
 await p.waitForFunction(()=>{const v=document.querySelector('video');return v.readyState>=3&&v.currentTime>.08&&v.src===v.currentSrc&&!v.paused});
 const info=await p.evaluate(()=>{const v=document.querySelector('video');v.pause();return [v.src.split('/').at(-1),v.duration,v.videoWidth,v.videoHeight,v.src===document.querySelector('#direct').href,document.querySelectorAll('button[aria-pressed=true]').length]});
 assert(info[1]>8&&info[2]>=1280&&info[4]&&info[5]===1);
 report.clips.push(info);
}
for(const width of [1440,1280,950,768,390,320]){
 await p.setViewportSize({width,height:820});
 const sw=await p.evaluate(()=>document.documentElement.scrollWidth);
 report.widths.push([width,sw]);
 if(sw>width)report.issues.push('overflow@'+width);
}
assert.equal(report.issues.length,0);
}finally{
await b.close();
await fs.writeFile(new URL('gallery-check.json',import.meta.url),JSON.stringify(report,null,2));
console.log(report)}
