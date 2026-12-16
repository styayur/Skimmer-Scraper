// Real-time capture. No simulation overrides or pose changes. Launch from game root.
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(process.cwd()+'/package.json')('playwright');
const dir=fileURLToPath(new URL('.',import.meta.url)).replaceAll('\\','/');
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const enc=(args)=>spawn(process.env.FFMPEG??'ffmpeg',['-nostdin','-loglevel','error','-y',...args],{windowsHide:true,stdio:['pipe','ignore','inherit']});
const act={high:'city',boost2:'silk-expanse',boost3:'silk-expanse',route:'city',song:'silk-expanse',atlas:'city',drift:'silk-expanse',air:'celestial-archipelago'};
async function film(name) {
  const page=await browser.newPage({viewport:{width:1280,height:720},locale:'zh-CN'});
  const base=dir+'capture/'+name, receipt={name,browser:browser.version(),log:[],errors:[],keys:[],frames:0,encoded:0};
  page.on('pageerror',e=>{receipt.errors.push(e.message);console.error(e.message)});
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,r=>{receipt.errors.push(r.request().url());return r.abort()});
  await page.addInitScript(()=>{
    // Tap only the game's own synth output, no microphone/system audio.
    localStorage.setItem('skimmer.music.v1',JSON.stringify({enabled:false,volume:.35}));
    const orig=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(to,...rest){
      if(!window.sound && this instanceof GainNode && to===this.context.destination){
        const dest=this.context.createMediaStreamDestination();
        orig.call(this,dest);
        const rec=new MediaRecorder(dest.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});
        const data=[];
        rec.ondataavailable=e=>data.push(e.data);
        let done;
        const blob=new Promise(r=>{done=r});
        rec.onstop=()=>{const f=new FileReader(); f.onload=()=>done(f.result.split(',')[1]);f.readAsDataURL(new Blob(data))};
        const start=Date.now();
        rec.start();
        window.sound=async()=>{rec.stop();return [start,await blob]};
      }
      return orig.call(this,to,...rest);
    };
  });
  await page.goto('http://127.0.0.1:'+(name==='boost2'?4412:process.env.INTERWORLD_PORT||8138)+'/?theme='+act[name]+'&gen=4&seed=507816');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
  receipt.build=await page.evaluate(()=>fetch('/build-info.json').then(r=>r.json()));
  const session=await page.context().newCDPSession(page);
  const video=enc(['-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-crf','17','-preset','veryfast','-threads','5','-pix_fmt','yuv420p',base+'.mp4']);
  const done=once(video,'close');
  let first=0,last,frame=0,stamp=-1;
  session.on('Page.screencastFrame',e=>{
    session.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});
    const now=e.metadata.timestamp*1000;
    if(!first)first=now;
    const tick=Math.round((now-first)*.03);
    receipt.frames++;
    if(tick<frame)return;
    const img=Buffer.from(e.data,'base64');
    for(;frame<tick;frame++)video.stdin.write(last||img);
    video.stdin.write(img);frame++;last=img;
    const shot=Math.floor((now-first)/(name==='drift'?2500:500));
    if(stamp!==shot){stamp=shot;fs.writeFileSync(base+'-'+shot+'.jpg',img)}
  });
  await session.send('Page.startScreencast',{format:'jpeg',quality:91,maxWidth:1280,maxHeight:720,everyNthFrame:1});
  const start=Date.now();
  const key=async(k,v='press')=>{receipt.keys.push([(Date.now()-start)/1000,k,v]);await page.keyboard[v](k)};
  const hold=async(k,ms)=>{await key(k,'down');await wait(ms);await key(k,'up')};
  const read=async()=>{const row=await page.evaluate(()=>{
    const s=window.__SKIMMER_SCRAPER__.snapshot(),i=s.interworld;
    return {t:s.runTime,mode:s.mode,p:s.position,v:s.speed,angle:s.attitude,impact:s.shieldImpacts,view:s.cameraMode,phase:s.glide.phase,
    sky:i?.sky,armed:i?.gate?.armed,dest:i?.gate?.destination,age:i?.gate?.age,hops:i?.crossings,song:i?.chords,notes:i?.gate?.struck,near:s.surfaceDistance,w:s.companions.map(w=>w.deployed)};
  });row.real=(Date.now()-start)/1000;receipt.log.push(row);return row};
  await wait(350);
  if(name==='atlas'){
    await key('g');await wait(1250);await key('ArrowRight');await wait(680);await key('ArrowRight');await wait(700);
    await key('ArrowDown');await wait(780);await key('Enter');await wait(2750);await read();
    await key('g');await wait(1200);await page.locator('[data-sky="silk-expanse"]').click();await wait(1900);await read();
    await key('Shift','down');await wait(1400);
  }else {
    await page.locator('#start-button').click();
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().mode==='running');
    let s=await read();
    async function until(t){
      while(s.t<t && s.real<t+15){await wait(45);s=await read()}
    }
    if(name.startsWith('boost')){
      await until(1.45);await key('Shift','down');await until(4.78);await key('Shift','up');await until(6.8);
      await key('Space');await until(8.6);await key('Space');await until(9.6);
    }else if(name==='route'){
      let used=-1;
      while(s.real<63 && s.hops<9){
        if(s.hops!==used && s.age>.63){await key('j'); used=s.hops;console.log(name,s.sky,s.t,s.dest)}
        if(s.age>1.55 && !s.armed && used===s.hops)break;
        await wait(90);s=await read();
      }
      await wait(1400);
    }else if(name==='high'){
      let used=-1,raised=-1;
      while(s.real<60 && s.hops<9){
        const spacing=({city:345,'verdant-abyss':258,dragonspine:216,'kinetic-city':216})[s.sky]??310;
        if(s.hops!==used && s.age>.58){
          await key('j');used=s.hops;
          console.log('start',s.sky,s.hops,s.song,s.angle.pitch,s.v);
        }
        if(s.hops!==raised && s.age>=.407*spacing/66){
          await hold('s',Math.round(18400/spacing));
          raised=s.hops;
        }
        if(s.age>1.3 && !s.armed && used===s.hops)break;
        if(s.hops!==s.song&&s.age>.85*spacing/66)console.log('changed',s.dest,s.angle.pitch);
        await wait(32); s=await read();
      }
      await wait(2000);
    }else if(name==='song'){
      await until(1.96);await hold('s',66);await until(6.1);await key('Shift','down');await until(9);await key('Shift','up');await until(12);
    }else if(name==='air'){
      await until(.8);await key('Space');await until(2.8);await key('Shift','down');await key('Space');
      await hold('s',170);await until(5.2);await hold('q',440);await hold('w',220);await until(8.5);await key('Shift','up');await key('Space');await until(13);
    }else if(name==='drift'){
      const held=new Set();
      for(let i=0;s.real<181;i++){
        const t=s.t, p=s.p, a=s.angle;
        // Gentle manual axes via keys. Stay near the weave, climb over the
        // odd junction and take long oblique crossings between ribbons.
        const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
        const bearing=(t<8?0:.71*Math.sin(t*.16)+.36*Math.sin(t*.33)+.55*Math.sin(t*.074));
        const level=t<4?111:130+34*Math.sin(t*.32)+24*Math.sin(t*.19);
        const yaw=wrap(bearing-a.yaw), pitch=Math.max(-.35,Math.min(.36,(level-p.y)/90))-a.pitch;
        const keys={q:yaw>.08,e:yaw<-.08,w:pitch<-.11,s:pitch>.11,Shift:t%18>7&&t%18<14};
        for(const [k,v] of Object.entries(keys))if(held.has(k)!==v){await key(k,v?'down':'up');if(v)held.add(k);else held.delete(k)}
        if(i%300===100||i%300===145)await key('c');
        if(s.near!==null && s.near<10 && s.phase==='FLIGHT' && t%16<2 && i%7===0)await key('Space');
        if(s.phase==='GLIDING' && t%16>=4)await key('Space');
        if(i%150===0)console.log(name,s.real,t,s.sky,s.impact,s.p);
        await wait(90);s=await read();
      }
    }
  }
  await read();await session.send('Page.stopScreencast');
  const sound=await page.evaluate(()=>window.sound?.());
  video.stdin.end();
  if((await done)[0]!==0)throw Error('video');
  receipt.encoded=frame;
  if(!sound)throw Error('no synth');
  fs.writeFileSync(base+'.webm',Buffer.from(sound[1],'base64'));
  receipt.audioOffsetMs=Math.max(0,Math.round(sound[0]-first));
  const mux=enc(['-i',base+'.mp4','-i',base+'.webm','-af','adelay='+receipt.audioOffsetMs+':all=1,volume=4,alimiter=limit=0.90,apad','-c:v','copy','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',dir+(name==='high'?'':'RC3/media/')+name+'.mp4']);
  if((await once(mux,'close'))[0]!==0)throw Error('mux');
  fs.writeFileSync(base+'.json',JSON.stringify(receipt,null,2));
  console.log(name,'dur',frame/30,'source fps',receipt.frames*30/frame,'errors',receipt.errors,'last',receipt.log.at(-1));
  await page.close();
}
try {for(const n of process.argv.slice(2))await film(n)}finally{await browser.close()}
