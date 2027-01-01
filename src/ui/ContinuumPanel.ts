import { atlasKey, type Atlas } from '#v2w-mnemosyne/memory';
import { ContinuumLibrary, maximumAtlasBytes } from '../platform/continuumLibrary';
import { t } from '../i18n';

const key='skimmer-scraper.coast-director.v1';
// Two imported copies can have the same theme, seed and revision.
const copyTag=(id:string)=>/^[0-9a-f]{32}$/.test(id)?' #'+id.slice(0,6):'';

export function bindContinuum(library:ContinuumLibrary,host:{
  current:()=>Atlas|undefined;
  open:(theme:string,seed?:number,slot?:string)=>void;
  notify:(message:string)=>void;
}) {
  const select=document.querySelector<HTMLSelectElement>('#coast-director')!;
  const pilot=document.querySelector<HTMLInputElement>('#coast-pilot')!;
  const file=document.querySelector<HTMLInputElement>('#coast-import')!;
  const save=document.querySelector<HTMLButtonElement>('#coast-export')!;
  const vary=document.querySelector<HTMLButtonElement>('#coast-vary')!;
  const resume=document.querySelector<HTMLButtonElement>('#coast-resume')!;
  const recent=document.querySelector<HTMLSelectElement>('#coast-recent')!;
  const summary=document.getElementById('coast-summary')!;
  try{
    const saved=JSON.parse(localStorage.getItem(key)??'{}');
    if(['0','0.45','1'].includes(saved.level))select.value=saved.level;
    pilot.checked=saved.pilot===true;
  }catch{}
  let strength=Number(select.value),policy=pilot.checked,hasPass=false;
  select.onchange=pilot.onchange=()=>{
    strength=Number(select.value);
    policy=pilot.checked;
    pilot.disabled=!strength||!hasPass;
    try{localStorage.setItem(key,JSON.stringify({level:select.value,pilot:pilot.checked}))}catch{}
  };
  document.querySelectorAll<HTMLButtonElement>('[data-coast]').forEach(button=>{
    button.onclick=()=>host.open(button.dataset.coast!);
  });
  function refresh(){
    const active=host.current();
    vary.disabled=save.disabled=!active;
    summary.textContent=active?t('continuum.summary',{name:t(`continuum.${active.theme}`)+copyTag(library.currentSlot),cells:active.visits.length,
      flights:active.archive.length}):t('continuum.scope');
    const list=library.list();
    recent.replaceChildren(...list.map(({id,atlas:a})=>new Option(
      t(`continuum.${a.theme}`)+copyTag(id)+'  ·  '+a.seed+'  /  '+a.revision,id,false,id===library.currentSlot)));
    recent.disabled=resume.disabled=!list.length;
    recent.parentElement!.hidden=resume.hidden=!list.length;
    hasPass=!!active?.archive.some(f=>f.pilot&&!f.impacts&&f.pilot.speed<=active.rules.designSpeed);
    pilot.disabled=!strength||!hasPass;
  }
  const panel=document.getElementById('advanced-panel')!;
  let pending:Worker|undefined;
  function cancel(){
    pending?.terminate();
    pending=undefined;
    vary.removeAttribute('aria-busy');
    vary.textContent=t('continuum.vary');
    vary.disabled=save.disabled;
  }
  panel.addEventListener('skimmer:open',refresh);
  panel.addEventListener('skimmer:close',cancel);
  panel.addEventListener('skimmer:suspend',cancel);
  refresh();
  function open({id,atlas}:{id:string;atlas:Atlas}){
    host.open(atlasKey(atlas.theme),atlas.seed,id);
  }
  file.onchange=async()=>{
    const input=file.files?.[0];
    if(!input)return;
    try{
      if(input.size>maximumAtlasBytes)throw Error('Oversize atlas');
      const text=await input.text();
      if(file.files?.[0]!==input||document.getElementById('advanced-panel')!.hidden)return;
      open(library.add(JSON.parse(text)));
    }catch{host.notify(t('continuum.invalid'))}
    finally{file.value=''}
  };
  resume.onclick=()=>{
    const row=library.list().find(e=>e.id===recent.value);
    if(row)open(row);
  };
  vary.onclick=()=>{
    const a=host.current();
    if(!a||pending)return;
    const fail=()=>{cancel();host.notify(t('continuum.full'))};
    try{
      const worker=new Worker(new URL('../game/coastRemix.worker.ts',import.meta.url),{type:'module'});
      pending=worker;
      vary.disabled=true;
      vary.setAttribute('aria-busy','true');
      vary.textContent=t('continuum.planning');
      worker.onmessage=({data}:MessageEvent<Atlas|null>)=>{
        if(pending!==worker)return;
        cancel();
        if(panel.hidden)return;
        if(!data)return fail();
        try{
          // A first visit can be remixed on the title screen before any flight.
          library.save(a);
          open(library.add(data));
        }catch{fail()}
      };
      worker.onmessageerror=worker.onerror=()=>{if(pending===worker)fail()};
      worker.postMessage(a);
    }catch{fail()}
  };
  save.onclick=()=>{
    const a=host.current();
    if(!a)return;
    const link=document.createElement('a');
    link.download='coast-'+a.theme+'-'+a.seed+'-'+a.revision+'.json';
    link.href=URL.createObjectURL(new Blob([JSON.stringify(a)],{type:'application/json'}));
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  return {get level(){return strength},get pilot(){return policy}};
}
