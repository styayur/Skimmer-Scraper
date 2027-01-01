// A separate codec pass keeps WebM encoding off the control and telemetry path.
import { execFileSync } from 'node:child_process';
import { unlink } from 'node:fs/promises';

export const browserOptions={
  channel:'chromium', executablePath:process.env.CHROME_BIN,
  args:[...(process.platform==='win32'?['--use-angle=d3d11']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']),
    '--enable-webgl','--ignore-gpu-blocklist'],
};

export async function record(page, file, size){
  const raw=file+'.mp4';
  await page.screencast.start({path:raw,size,fps:25});
  return async()=>{
    await page.screencast.stop();
    await page.context().close();
    execFileSync(process.env.FFMPEG||'ffmpeg',['-nostdin','-n','-v','error','-xerror','-i',raw,
      '-map','0:v:0','-an','-c:v','libvpx-vp9','-deadline','realtime','-row-mt','1','-threads','3',
      '-cpu-used','6','-crf','19','-b:v','0',
      // Retain every frame including adjacent fragments with the same timestamp.
      '-vf',"settb=1/1000,setpts='if(isnan(PREV_OUTPTS),0,max(PTS-STARTPTS,PREV_OUTPTS+1))'",
      '-enc_time_base:v','1:1000','-fps_mode','passthrough','-lag-in-frames','0',file],
      {timeout:600000,stdio:'inherit'});
    const count=path=>Number(execFileSync(process.env.FFPROBE||'ffprobe',['-v','error','-count_frames',
      '-select_streams','v:0','-show_entries','stream=nb_read_frames','-of','csv=p=0',path],
      {timeout:300000}).toString().trim());
    const source=count(raw);
    if(!(source>10 && source===count(file)))throw Error('Frame loss in '+file);
    await unlink(raw);
  };
}

// Playwright's normal execution timeout does not cover a hung page.evaluate.
// A frozen renderer cannot run an in-page timeout either. Check independent
// host time against observed simulation and spatial progress. Allow at most
// ten real seconds per earned second, with a finite start and route budget.
export function flightDeadline(limit) {
  let previous=0, progressAt, position;
  return (ms,t,p)=>{
    if(!Number.isFinite(t)||t<previous-1e-6||!p||![p.x,p.y,p.z].every(Number.isFinite))
      return 'invalid flight clock or position';
    // The first useful frame can follow compilation of the entire flight
    // shader set. Bound that stage separately, before timing the pilot.
    if(progressAt===undefined){
      if(ms>60000)return 'no running frame for 60 seconds';
      if(!t)return;
      progressAt=ms;
    }
    if(ms-progressAt>35000)return 'no flight progress for 35 seconds';
    if(ms>60000+10000*Math.min(previous,limit))return 'flight below minimum sustained rate';
    if(!position)position=p;
    if(t-previous>=.25 && Math.hypot(p.x-position.x,p.y-position.y,p.z-position.z)>1){
      previous=t;
      progressAt=ms;
      position=p;
    }
  };
}

export async function watchFlight(page,name,limit,run){
  const start=performance.now();
  const check=flightDeadline(limit);
  let last={t:0,p:{x:0,y:0,z:0},mode:'starting'},nextLog=0;
  let interval,fail;
  const failure=new Promise((_,reject)=>{fail=reject});
  const observe=()=>{
    const ms=performance.now()-start;
    const reason=check(ms,last.t,last.p);
    if(reason)fail(Error(name+': '+reason+' after '+Math.round(ms)+' ms. Last snapshot '+JSON.stringify(last)));
    if(ms>=nextLog){
      console.log(name,Math.round(ms/1000)+'s',JSON.stringify(last));
      nextLog=ms+15000;
    }
  };
  const listen=msg=>{
    const text=msg.text();
    if(msg.type()==='debug'&&text.startsWith('flight-progress ')){
      try{last=JSON.parse(text.slice('flight-progress '.length));observe()}
      catch(e){fail(e)}
    }
  };
  page.on('console',listen);
  try {
    interval=setInterval(observe,1000);
    return await Promise.race([run(),failure]);
  } finally {
    clearInterval(interval);
    page.off('console',listen);
  }
}
