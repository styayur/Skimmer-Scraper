import type {TidalRun} from '../game/tidalRun';
import {tidalRevision,type Study} from '../game/tidalRevision';
import {selectedLocale} from '../i18n';

const zh=selectedLocale==='zh-CN';

export function openTidalStudy(run:TidalRun,close:()=>void){
  const trace=run.diagnostic();
  const revised='repair' in trace && !!trace.repair;
  const panel=document.createElement('aside');
  panel.id='tidal-study';
  const label=document.createElement('small'),heading=document.createElement('h2');
  const body=document.createElement('p'),actions=document.createElement('div');
  const back=document.createElement('button');
  back.type='button';
  back.textContent=zh?'继续飞行   Esc':'Resume   Esc';
  back.onclick=close;
  actions.append(back);
  label.textContent=(zh?'航线检查':'Flight review')+(revised?(zh?' · 局部修订':' · Revised'):'')+'   /   '+trace.seed+'   /   '+((trace.positions.length-1)/120).toFixed(2)+' s';
  heading.textContent=zh?'正在回读航迹…':'Checking the flight…';
  body.textContent=zh?'在本机逐段复查碰撞。':'Rechecking each recorded segment on this device.';
  heading.id='tidal-study-title';
  panel.setAttribute('aria-labelledby',heading.id);
  panel.setAttribute('aria-live','polite');
  panel.append(label,heading,body,actions);
  document.body.append(panel);
  back.focus({preventScroll:true});
  let worker:Worker|undefined,deadline=0;
  function release(){
    clearTimeout(deadline);
    worker?.terminate();
    worker=undefined;
  }
  function finish(report:Study|null){
    release();
    if(!panel.isConnected)return;
    const first=report?.trials[0];
    if(!report||!first||first.status==='UNKNOWN'||trace.truncated){
      panel.dataset.result='unknown';
      heading.textContent=zh?'保留当前航线':'Keep this route';
      body.textContent=trace.truncated?
        (zh?'航迹仅记录首分钟。重新起飞后可在一分钟内检查。':'The log holds one minute. Retry within the first minute of a flight.'):
        (zh?'航迹超出支持范围或接触证据不足。':'The route is outside coverage or contact evidence is incomplete.');
      return;
    }
    if(first.status==='NO_CONTACT'){
      panel.dataset.result='clear';
      heading.textContent=zh?'本段没有检测到碰撞':'No contact on this segment';
      body.textContent=zh?'已复查记录中的 '+first.ticks+' 段运动。前方仍需自行判断。':
        'Checked '+first.ticks+' recorded segments. The path ahead remains untested.';
      return;
    }
    if(revised){
      panel.dataset.result='hold';
      heading.textContent=zh?'修订后仍有接触':'Contact on the revised route';
      body.textContent=zh?'导出本次航迹，在编辑器中检查碰撞位置。':'Export this flight and inspect the contact in the editor.';
      return;
    }
    const route=tidalRevision(trace,report);
    const seconds=(first.tick/120).toFixed(2)+' s';
    heading.textContent=seconds+'   ·   '+(first.editable?(zh?'触碰拱肋':'Arch contact'):(zh?'触碰其他表面':'Surface contact'));
    if(!route){
      panel.dataset.result='hold';
      body.textContent=zh?'没有可验证的加宽方案。保留当前航线。':'No wider opening cleared the checks. Keep this route.';
      return;
    }
    panel.dataset.result='revision';
    body.textContent=zh?'每侧加宽 '+route.delta+' 米后，记录中的轨迹通过复查。新航线保留原种子，需要重新起飞。':
      'Opening each side by '+route.delta+' m cleared the recorded path. Start a new flight with the same seed.';
    const link=document.createElement('a');
    link.href=route.search;
    link.textContent=zh?'试飞新航线':'Fly the wider route';
    actions.prepend(link);
  }
  if(trace.truncated||trace.positions.length<2)finish(null);
  else try{
    worker=new Worker(new URL('../game/tidalStudy.worker.ts',import.meta.url),{type:'module'});
    worker.onmessage=({data}:MessageEvent<Study|null>)=>finish(data);
    worker.onerror=()=>finish(null);
    worker.onmessageerror=()=>finish(null);
    deadline=window.setTimeout(()=>finish(null),20000);
    worker.postMessage(trace);
  }catch{finish(null)}
  return ()=>{release();panel.remove()};
}
