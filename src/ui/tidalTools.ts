import {openTidalStudy} from './tidalStudy';
import type { TidalRun, CameraSample } from '../game/tidalRun';
import type { GameRenderer } from '../render/GameRenderer';
import { selectedLocale } from '../i18n';

const zh=selectedLocale==='zh-CN';
const save=(blob:Blob,file:string)=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=file;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};

export const tidalGuide=zh?'沿金边飞越十二道潮门　·　P 摄影　J / L 回看　I 查航线　K 导出':
  'Follow the gold edge through twelve arches   ·   P Photo   J / L Replay   I Inspect   K Log';

export function tidalMessage(result:NonNullable<ReturnType<TidalRun['step']>>){
  const {passed,count,total,offset,seconds,score}=result;
  if(count===total)return (zh?'潮门航线　':'Tidal run   ')+score+' / '+total+'   ·   '+seconds.toFixed(2)+' s';
  if(count!==1&&count%3!==0)return;
  const title=passed?(zh?'穿越　':'Through   '):(zh?'掠过　':'Wide   ');
  return title+score+' / '+count+'   ·   '+offset.toFixed(1)+' m';
}

export function bindTidalTools(host:{
  active:()=>TidalRun|null; renderer:()=>GameRenderer|null;
  preview:(frame:CameraSample|null)=>CameraSample|null;
  running:()=>boolean;pause:()=>boolean;resume:()=>boolean;
}){
  let photo:GameRenderer|null=null;
  let yaw=0,pitch=0,zoom=1;
  let frame:CameraSample|undefined;
  let raf=0;
  let dismissStudy:(()=>void)|undefined;
  function show(){
    if(frame)document.documentElement.dataset.reviewTick=String(frame.tick);
    else delete document.documentElement.dataset.reviewTick;
    photo?.setPhoto({yaw,pitch,zoom,frame});
  }
  function seek(run:TidalRun,tick:number){
    const request=run.frame(tick);
    if(!request)return false;
    const sample=host.preview(request);
    if(!sample)return false;
    frame=sample;
    show();
    return true;
  }
  function stop(){
    if(raf)cancelAnimationFrame(raf);
    raf=0;
  }
  function play(run:TidalRun){
    const first=frame?.tick??run.tick;
    const start=performance.now();
    function update(now:number){
      raf=0;
      if(!photo||run!==host.active())return;
      // Recorded 120 Hz poses at half speed. No simulation ticks are consumed.
      const at=Math.min(run.tick,first+Math.floor(Math.max(0,now-start)*.06));
      if(!seek(run,at)||at===run.tick)return;
      raf=requestAnimationFrame(update);
    }
    raf=requestAnimationFrame(update);
  }
  function close(){
    if(!photo)return;
    stop();
    dismissStudy?.();
    dismissStudy=undefined;
    frame=undefined;
    host.preview(null);
    delete document.documentElement.dataset.reviewTick;
    photo.setPhoto(null);
    document.documentElement.removeAttribute('data-photo');
    photo=null;
    host.resume();
  }
  window.addEventListener('blur',close);
  window.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.defaultPrevented||
       (event.target instanceof Element&&event.target.closest('input,select,textarea,[contenteditable]')))return;
    const run=host.active(),renderer=host.renderer();
    if(!photo&&(!run||!renderer||!host.running()||!['KeyP','KeyK','KeyI'].includes(event.code)))return;
    const key=event.code;
    if(dismissStudy){
      if(key==='Tab'||key==='Enter'||key==='Space')return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if(!event.repeat&&['KeyI','Escape','KeyP'].includes(key))close();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if(event.repeat&&!key.startsWith('Arrow')&&!['Minus','Equal'].includes(key))return;
    if(!photo){
      if(key==='KeyK'&&run){
        const record=run.diagnostic();
        save(new Blob([JSON.stringify(record)],{type:'application/json'}),'tidal-'+record.theme+'-'+record.seed+'.json');
        return;
      }
      if(!renderer||!host.pause())return;
      photo=renderer;
      yaw=pitch=0;zoom=1;
      document.documentElement.dataset.photo='tidal';
      if(key==='KeyI'&&run)dismissStudy=openTidalStudy(run,close);
    }else if(key==='KeyP'||key==='Escape'){close();return}
    else if(key==='ArrowLeft')yaw-=.045;
    else if(key==='ArrowRight')yaw+=.045;
    else if(key==='ArrowUp')pitch=Math.min(1.2,pitch+.04);
    else if(key==='ArrowDown')pitch=Math.max(-1.2,pitch-.04);
    else if(key==='Equal')zoom=Math.min(3,zoom+.1);
    else if(key==='Minus')zoom=Math.max(.6,zoom-.1);
    else if((key==='KeyJ'||key==='KeyL'||key==='Space')&&run){
      const playing=!!raf;
      stop();
      if(key==='Space'){
        if(!playing){
          if(!frame||frame.tick===run.tick){
            for(let i=Math.max(1,run.tick-480);i<run.tick;i+=12)if(seek(run,i))break;
          }
          if(frame)play(run);
        }
      }else{
        const from=frame?.tick??run.tick;
        seek(run,Math.min(run.tick,Math.max(1,from+(key==='KeyJ'?-12:12))));
      }
      return;
    }
    else if(key==='Enter'){
      stop();
      photo.savePhoto(blob=>save(blob,'tidal.png'));
      return;
    }
    show();
  },true);
}
