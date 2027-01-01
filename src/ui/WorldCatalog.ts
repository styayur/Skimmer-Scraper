import { t, selectedLocale, type MessageKey } from '../i18n';
import { isContinuum } from '../world/continuum';
import { cosmosName, isCoast, type Coast, integrated, isTidal, tidalName, tidalOpening, type Tidal, type Integrated } from '../world/integration';
import type { WorldLibrary } from '../platform/worldLibrary';
import { partnerWorlds } from '../platform/partnerWorlds';
import { libraryPacks, nativePacksAvailable } from '../platform/worldPacks';
import { districts, type District } from '../world/hybrid/districts';

const generated = [
  ['v2w014-shipyard','ui.shipyard'],['v2w014-strait','ui.strait'],['v2w014-highport','ui.highport'],
  ['city','ui.sakuraMegacity'],['kinetic-city','ui.kineticCity'],
  ['dragonspine','ui.dragonspine'],['worldforge','ui.worldforge'],
  ['silk-expanse','ui.silk'],['luminous-subterra','ui.subterra'],['celestial-archipelago','ui.celestial'],
] as const;
// Link-only destinations do not add cards or change the nine-sky atlas.
const versioned = {
  'v2w091-estuary': 'ui.estuary',
  'v2w091-snowmelt': 'ui.snowmelt',
  'v2w091-celestial-archipelago': 'ui.celestial',
  'v2w091-silk-expanse': 'ui.silk',
  'v2w091-luminous-subterra': 'ui.subterra',
} as const satisfies Record<Exclude<Integrated,Tidal|Coast>, MessageKey>;
type Theme = typeof generated[number][0];
interface Entry {
  id:string;
  name:string;
  preview:Theme|District['key']|'';
  open:(current:()=>boolean)=>void|Promise<void>;
}
const historyKey='skimmer-scraper.world-catalog.v1';
const thumbKey=(id:string)=>'skimmer-scraper.preview.'+id;

export class WorldCatalog {
  private readonly panel=document.getElementById('world-panel')!;
  private readonly list=document.getElementById('world-cards')!;
  private readonly favorite=document.getElementById('world-catalog-favorite')!;
  private history:{favorites:string[];recent:string[]}={favorites:[],recent:[]};
  private active='';
  private activeName='';
  private previewPending=false;
  private readonly canvas=document.getElementById('game-canvas') as HTMLCanvasElement;
  private generation=0;
  private request=0;

  constructor(private readonly store:WorldLibrary,
    private readonly saved:(id:string,current:()=>boolean)=>Promise<void>,
    private readonly pack:(id:string)=>Promise<void>,
    private readonly district:(entry:District)=>Promise<void>,
    private readonly generated:(theme:Theme,current:()=>boolean)=>void|Promise<void>,
    private readonly cancel:()=>void,
    private readonly failed:(message:string)=>void){
    try{
      const data=JSON.parse(localStorage.getItem(historyKey)??'null');
      for(const k of ['favorites','recent'] as const)if(Array.isArray(data?.[k]))
        this.history[k]=data[k].filter((id:unknown)=>typeof id==='string'&&id.length<=160).slice(0,64);
    }catch{}
    this.panel.addEventListener('skimmer:open',()=>{void this.refresh();});
    this.panel.addEventListener('skimmer:close',()=>{this.request++;this.generation++;this.cancel();});
    this.favorite.addEventListener('click',()=>{
      const f=this.history.favorites;
      this.history.favorites=f.includes(this.active)?f.filter(id=>id!==this.active):[this.active,...f].slice(0,64);
      this.save();
    });
  }

  visit(id:string,name='',saved=false){
    this.previewPending=saved && id.startsWith('local:');
    this.active=id;
    const label=generated.find(([theme])=>id==='builtin:'+theme)?.[1] ??
      districts.find(item=>id==='district:'+item.key)?.name;
    const key = id.startsWith('builtin:') ? id.slice('builtin:'.length) : '';
    document.getElementById('title-world-name')!.textContent = integrated(key)
      ? isContinuum(key) ? t(`continuum.${cosmosName(key)}`)
      : isCoast(key) ? t(`ui.${cosmosName(key)}`)
      : isTidal(key)
        ? t(tidalName(key)==='estuary'?'ui.estuary':'ui.snowmelt') + (selectedLocale==='zh-CN'?' · 潮门':' · Tidal') +
          (tidalOpening(key)?' +'+tidalOpening(key)+' m':'')
        : t(versioned[key]) + ' · V2Wpro 0.9.1'
      : label ? t(label) : name;
    if(id==='builtin:dragonspine' && nativePacksAvailable())try{
      const key=localStorage.getItem('skimmer-scraper.active-pack');
      if(key && new URLSearchParams(location.search).get('theme')==='dragonspine')
        this.active='pack:'+key;
    }catch{}
    id=this.active;
    this.activeName=name;
    this.history.recent=[id,...this.history.recent.filter(x=>x!==id)].slice(0,32);
    this.save();
  }

  private save(){
    for(const button of document.querySelectorAll<HTMLElement>('[data-coast]')){
      const id='builtin:'+button.dataset.coast;
      button.setAttribute('aria-pressed',String(this.active===id));
      button.toggleAttribute('data-pinned',this.history.favorites.includes(id));
    }
    this.favorite.setAttribute('aria-pressed',String(this.history.favorites.includes(this.active)));
    try{localStorage.setItem(historyKey,JSON.stringify(this.history));}catch{}
  }

  /** Reuse the next title frame instead of forcing an extra draw and synchronous readback on import. */
  captureTitleFrame(){
    if(!this.previewPending)return;
    this.previewPending=false;
    const id=this.active;
    try{
      if(localStorage.getItem(thumbKey(id)))return;
      const {width,height}=this.canvas;
      const scale=Math.max(440/width,174/height);
      const w=Math.round(440/scale),h=Math.round(174/scale);
      // The WebGL buffer is valid here. Resize before the CPU encodes the JPEG.
      void createImageBitmap(this.canvas,Math.floor((width-w)/2),Math.floor((height-h)/2),w,h,
        {resizeWidth:440,resizeHeight:174,resizeQuality:'medium'}).then(async bitmap=>{
        const thumb=document.createElement('canvas');
        thumb.width=440;thumb.height=174;
        try{thumb.getContext('2d')!.drawImage(bitmap,0,0);}finally{bitmap.close();}
        const src=thumb.toDataURL('image/jpeg',.78);
        // The pilot may have removed the world before the resize completed.
        if(!(await this.store.list()).some(m=>'local:'+m.id===id))return;
        localStorage.setItem(thumbKey(id),src);
        for(const card of this.list.querySelectorAll('button')){
          if(card.dataset.worldId===id)card.querySelector('img')!.src=src;
        }
      }).catch(()=>{ /* The gallery keeps its local placeholder if storage or capture fails. */ });
    }catch{ /* The world remains playable even when storage is blocked. */ }
  }

  private async refresh(){
    const generation=++this.generation;
    const entries:Entry[]=generated.map(([theme,key])=>({
      id:'builtin:'+theme,name:t(key),preview:theme,open:current=>this.generated(theme,current)
    }));
    for(const item of districts)entries.push({id:'district:'+item.key,name:t(item.name),
      preview:item.key,open:()=>this.district(item)});
    this.render(entries);
    const [local,packs]=await Promise.allSettled([this.store.list(),nativePacksAvailable()?libraryPacks():Promise.resolve([])]);
    if(generation!==this.generation)return;
    if(local.status==='fulfilled')for(const m of local.value){
      const partner=partnerWorlds.find(item=>item.sha256===m.id);
      entries.push({id:'local:'+m.id,name:partner?t(partner.label):m.name,preview:'',
        open:current=>this.saved(m.id,current)});
    }
    if(this.active.startsWith('local:')&&!entries.some(item=>item.id===this.active))
      entries.push({id:this.active,name:this.activeName,preview:'',open:()=>{}});
    if(packs.status==='fulfilled')for(const item of packs.value)if(item.pack)
      entries.push({id:'pack:'+item.id,name:item.id,preview:'dragonspine',open:()=>this.pack(item.id)});
    if(this.active.startsWith('pack:')&&!entries.some(item=>item.id===this.active))this.active='builtin:dragonspine';
    this.render(entries);
  }

  private render(entries:Entry[]){
    const focused=(document.activeElement as HTMLElement)?.dataset.worldId;
    const fav=(e:Entry)=>e.id===this.active?2:Number(this.history.favorites.includes(e.id));
    entries.sort((a,b)=>fav(b)-fav(a));
    const cards=entries.map(entry=>{
      const card=document.createElement('button'),image=document.createElement('img');
      card.className='destination';
      card.type='button';
      card.dataset.worldId=entry.id;
      card.setAttribute('aria-pressed',String(this.active===entry.id));
      const name=document.createElement('strong');
      name.textContent=entry.name;
      image.alt='';
      image.width=720;image.height=276;
      let local='';
      if(entry.id.startsWith('local:'))try{local=localStorage.getItem(thumbKey(entry.id))??'';}catch{}
      if(local.startsWith('data:image/jpeg;base64,')) image.src=local;
      else if(entry.preview)image.src='./previews/'+entry.preview+'.jpg';
      else image.src='./previews/local.svg';
      card.append(image,name);
      if(entry.preview&&!entry.id.startsWith('pack:')){
        const route=document.createElement('small');
        route.textContent=t(`route.${entry.preview}`);
        card.append(route);
      }
      card.onclick=async()=>{
        const request=++this.request;
        this.cancel();
        this.list.querySelector('[aria-busy]')?.removeAttribute('aria-busy');
        if(this.active===entry.id){document.getElementById('world-close')!.click();return;}
        const current=()=>request===this.request;
        card.setAttribute('aria-busy','true');
        try{await entry.open(current);}
        catch{if(current())this.failed(t(entry.id.startsWith('district:')?'metropolis.failed':'worldImportPanel.couldNotReadTheLocalWorld'));}
        finally{card.removeAttribute('aria-busy');}
      };
      return card;
    });
    this.list.replaceChildren(...cards);
    if(focused)cards.find(card=>card.dataset.worldId===focused)?.focus({preventScroll:true});
  }
}
