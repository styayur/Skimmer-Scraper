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
