import {patchFromFile,patchUrl} from '../world/tidalPatch';
import type {TidalRepair} from '#v2w-mnemosyne/repair-tile';
import {t} from '../i18n';

export function bindPatchPanel(active:TidalRepair|undefined,notify:(message:string)=>void,clearVisit:()=>void) {
  const file=document.querySelector<HTMLInputElement>('#tidal-import')!;
  const original=document.querySelector<HTMLAnchorElement>('#tidal-original')!;
  const retry=document.querySelector<HTMLAnchorElement>('#tidal-retry')!;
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
  retry.onclick=event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||retry.href!==location.href)return;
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
