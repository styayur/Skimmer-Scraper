import { t } from '../i18n';
import type { WorldLibrary } from '../platform/worldLibrary';
import { partnerWorlds } from '../platform/partnerWorlds';
import { libraryPacks, nativePacksAvailable } from '../platform/worldPacks';
import { districts, type District } from '../world/hybrid/districts';

const generated = [
  ['city','ui.sakuraMegacity'],['kinetic-city','ui.kineticCity'],
  ['dragonspine','ui.dragonspine'],['worldforge','ui.worldforge'],
  ['silk-expanse','ui.silk'],['luminous-subterra','ui.subterra'],['celestial-archipelago','ui.celestial'],
] as const;
type Theme = typeof generated[number][0];
interface Entry {
  id:string;
  name:string;
  preview:string;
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

  visit(id:string,name=''){
    this.active=id;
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
    this.favorite.setAttribute('aria-pressed',String(this.history.favorites.includes(this.active)));
    try{localStorage.setItem(historyKey,JSON.stringify(this.history));}catch{}
  }

  /** Called immediately after drawing a saved local world, while WebGL's buffer is valid. */
  capture(canvas:HTMLCanvasElement){
    if(!this.active.startsWith('local:'))return;
    try{
      const thumb=document.createElement('canvas');
      thumb.width=440;thumb.height=174;
      const scale=Math.max(thumb.width/canvas.width,thumb.height/canvas.height);
      const w=canvas.width*scale,h=canvas.height*scale;
      thumb.getContext('2d')!.drawImage(canvas,(440-w)/2,(174-h)/2,w,h);
      localStorage.setItem(thumbKey(this.active),thumb.toDataURL('image/jpeg',.78));
    }catch{}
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
