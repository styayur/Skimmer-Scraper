import {patchFromFile,patchUrl} from '../world/tidalPatch';
import type {TidalRepair} from '#v2w-mnemosyne/repair-tile';
import type {SampleReview} from '../world/tidalSamples';
import {t} from '../i18n';

export function bindPatchPanel(active:TidalRepair|undefined,notify:(message:string)=>void,clearVisit:()=>void) {
  const file=document.querySelector<HTMLInputElement>('#tidal-import')!;
  const original=document.querySelector<HTMLAnchorElement>('#tidal-original')!;
  const retry=document.querySelector<HTMLAnchorElement>('#tidal-retry')!;
  const sampleRetry=document.querySelector<HTMLAnchorElement>('#tidal-sample-retry')!;
  bindSamples(sampleRetry);
  // A second edit or a rollback can differ only in the fragment. The browser
  // then skips boot, leaving the previous collision world behind the new URL.
  // Cover ordinary links and history navigation, including a pasted revision.
  window.addEventListener('hashchange',event=>{
    if(![event.oldURL,event.newURL].some(url=>new URL(url).hash.startsWith('#repair=')))return;
    // A saved GLB visit may be bound to the URL we are returning to.
    // Discard only its reload hint. The local library remains unchanged.
    clearVisit();
    location.reload();
  });
  retry.onclick=sampleRetry.onclick=event=>{
    const link=event.currentTarget as HTMLAnchorElement;
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.href!==location.href)return;
    // Reopening an identical plan produces no hashchange event.
    event.preventDefault();
    clearVisit();
    location.reload();
  };
  if(active){
    original.href=patchUrl(location.href,active,true);
    original.hidden=false;
  }
  file.onchange=async()=>{
    const input=file.files?.[0];
    retry.hidden=true;
    retry.removeAttribute('href');
    if(!input)return;
    try{
      if(input.size>16384)throw Error('Excessive patch');
      const plan=patchFromFile(JSON.parse(await input.text()));
      if(file.files?.[0]!==input)return;
      retry.textContent=t('continuum.retry')+' · '+plan.theme+' / '+plan.seed+' · '+plan.edits.length;
      retry.href=patchUrl(location.href,plan);
      retry.hidden=false;
    }catch{notify(t('continuum.badPatch'))}
    finally{if(file.files?.[0]===input)file.value=''}
  };
}

function bindSamples(retry:HTMLAnchorElement) {
  const panel=document.getElementById('advanced-panel')!;
  const group=document.getElementById('tidal-samples')!;
  const toggle=document.querySelector<HTMLButtonElement>('#tidal-compare')!;
  const input=document.querySelector<HTMLInputElement>('#tidal-files')!;
  const margin=document.querySelector<HTMLSelectElement>('#tidal-margin')!;
  const solve=document.querySelector<HTMLButtonElement>('#tidal-solve')!;
  const save=document.querySelector<HTMLButtonElement>('#tidal-save')!;
  const summary=document.getElementById('tidal-evaluation')!;
  let worker:Worker|undefined,deadline=0,plan:TidalRepair|undefined;
  function reset(){
    clearTimeout(deadline);
    worker?.terminate();
    worker=undefined;
    solve.disabled=false;
    summary.textContent='';
    plan=undefined;
    save.hidden=retry.hidden=true;
    retry.removeAttribute('href');
  }
  function close(){
    reset();
    input.value='';
    group.hidden=true;
    toggle.setAttribute('aria-expanded','false');
  }
  toggle.onclick=()=>{
    if(!group.hidden)return close();
    group.hidden=false;
    toggle.setAttribute('aria-expanded','true');
  };
  panel.addEventListener('skimmer:close',close);
  panel.addEventListener('skimmer:suspend',close);
  document.getElementById('coast-options')!.addEventListener('toggle',event=>{
    if(!(event.currentTarget as HTMLDetailsElement).open)close();
  });
  input.onchange=margin.onchange=reset;
  solve.onclick=()=>{
    reset();
    const files=Array.from(input.files??[]);
    if(files.length<2||files.length>6||files.some(f=>f.size>3_000_000)){
      summary.textContent=t('tidal.files');
      return;
    }
    const fail=()=>{reset();summary.textContent=t('tidal.failed')};
    try{
      const task=new Worker(new URL('../world/tidalSamples.worker.ts',import.meta.url),{type:'module'});
      worker=task;
      solve.disabled=true;
      summary.textContent=t('tidal.working');
      task.onmessage=({data}:MessageEvent<SampleReview>)=>{
        if(task!==worker)return;
        reset();
        if(typeof data==='string'){
          summary.textContent=t(data==='invalid'?'tidal.invalid':data==='structure'?'tidal.structure':'tidal.unresolved');
          return;
        }
        try{
          plan=patchFromFile(data.repair);
          const shift=Math.max(...plan.edits.map(e=>Math.abs(e.shift))).toFixed(3);
          summary.textContent=t('tidal.result',{valley:t(`ui.${plan.theme}`),seed:plan.seed,margin:data.margin.toFixed(2),
            count:plan.edits.length,shift,observed:data.observed,projected:data.projected})+
            (data.vegetation?' '+t('tidal.vegetation'):'')+(data.sensitive?' '+t('tidal.sensitive'):'');
          retry.href=patchUrl(location.href,plan);
          save.hidden=retry.hidden=false;
        }catch{fail()}
      };
      task.onerror=task.onmessageerror=()=>{if(task===worker)fail()};
      deadline=window.setTimeout(fail,60_000);
      task.postMessage({files,margin:margin.value==='preserve'?'preserve':Number(margin.value)});
    }catch{fail()}
  };
  save.onclick=()=>{
    if(!plan)return;
    const link=document.createElement('a');
    link.download='tidal-'+plan.theme+'-'+plan.seed+'-repair.json';
    link.href=URL.createObjectURL(new Blob([JSON.stringify(plan)],{type:'application/json'}));
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30_000);
  };
}
