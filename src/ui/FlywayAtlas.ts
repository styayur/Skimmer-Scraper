import type { PilotMap } from './PilotMap';
import { t } from '../i18n';
import { climbHeight, turnAngle, trailKey, type Discovery, type Migration } from '../game/migration';
import { skies, type Branch, type Habitat } from '../world/migration';
import type { RouteWorld } from '../world/spatialTopology';

const storageKey='skimmer-scraper.flyways.v1';
const habitats=[0,1,2] as const;
const branches=['climb','turn'] as const;
const name=(world:RouteWorld,h:Habitat)=>t(`habitat.${world}.${h}`);
type View=ReturnType<Migration['snapshot']>;
type RecordEntry={world:RouteWorld; habitat:Habitat; branch:Branch; to:RouteWorld; seed:number; x:number; y:number; z:number};
const keyOf=(r:RecordEntry)=>[r.world,r.habitat,r.branch].join('.');

function read():Map<string,RecordEntry> {
  const out=new Map<string,RecordEntry>();
  try{
    const data=JSON.parse(localStorage.getItem(storageKey)??'{}');
    if(Array.isArray(data.routes))for(const r of data.routes.slice(0,54)){
      if(r && skies.includes(r.world) && habitats.includes(r.habitat) && branches.includes(r.branch)
        && skies.includes(r.to) && r.seed===(r.seed>>>0) && [r.x,r.y,r.z].every(Number.isSafeInteger))
        out.set(keyOf(r),r);
    }
  }catch{ /* A blocked or unreadable save does not prevent flight. */ }
  return out;
}

const node=<K extends keyof HTMLElementTagNameMap>(tag:K,label='')=>{
  const item=document.createElement(tag);
  item.textContent=label;
  return item;
};

export class FlywayAtlas {
  private readonly records=read();
  private readonly toggle=document.getElementById('atlas-toggle')!;
  private readonly sheet=document.getElementById('flyway-atlas')!;
  private readonly cue=document.getElementById('flock-cue')!;
  private readonly mark=document.getElementById('flock-mark')!;
  private readonly hint=document.getElementById('flock-hint')!;
  private readonly join=document.getElementById('join-flock')!;
  private sessionOnly=false;
  constructor(private readonly title:(id:RouteWorld)=>string, private readonly current:()=>RouteWorld,
    private readonly map:PilotMap,private readonly seed:()=>number){
    const panel=document.getElementById('world-panel')!;
    panel.addEventListener('skimmer:open',()=>{
      this.setOpen(false);
      document.getElementById('atlas-count')!.textContent=this.records.size+' / 54';
    });
    this.toggle.addEventListener('click',()=>{
      this.setOpen(!!this.sheet.hidden);
      if(!this.sheet.hidden)this.show(this.current());
    });
  }
  private setOpen(open:boolean){
    this.toggle.setAttribute('aria-expanded',String(open));
    this.sheet.hidden=!open;
    document.getElementById('world-cards')!.hidden=open;
  }
  private show(world:RouteWorld){
    const grid=node('div');
    grid.className='atlas-skies';
    for(const id of skies){
      const button=node('button');
      button.type='button';
      const count=[...this.records.values()].filter(entry=>entry.world===id).length;
      button.append(node('span',this.title(id)),node('small',count+' / 6'));
      button.setAttribute('aria-pressed',String(id===world));
      button.onclick=()=>{
        this.show(id);
        this.sheet.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({preventScroll:true});
      };
      grid.append(button);
    }
    const map=node('div');
    map.className='atlas-region';
    map.style.backgroundImage='linear-gradient(90deg,#131622ef, #131622aa),url("./previews/'+world+'.jpg")';
    map.append(node('strong',this.title(world)),node('b',t('flock.climb')),node('b',t('flock.turn')));
    const chart=node('section');
    chart.className='pilot-chart';
    if(world===this.current())this.map.render(chart);
    const log=node('p',t('flock.instructions'));
    for(const h of habitats){
      map.append(node('span',name(world,h)));
      for(const b of branches){
        const r=this.records.get([world,h,b].join('.'));
        if(!r){map.append(node('span','· · ·'));continue;}
        const route=node('button','↗ '+this.title(r.to));
        route.type='button';
        route.onclick=()=>{
          if(world===this.current()&&this.seed()===r.seed){
            this.map.render(chart,r);
            chart.scrollIntoView({block:'nearest'});
          }
          log.textContent=name(world,h)+'  →  '+this.title(r.to)+'   ·   '+t('flock.seed',{seed:r.seed})+
            '   ·   X '+r.x+'   Y '+r.y+'   Z '+r.z+' m';
        };
        map.append(route);
      }
    }
    this.sheet.replaceChildren(grid,chart,map,log,node('p',t(this.sessionOnly?'flock.session':'flock.region')));
  }

  remember(d:Discovery){
    const {world,habitat,branch,seed,point:{x,y,z}}=d;
    this.records.set(trailKey(d),{world,habitat,branch,to:d[branch],seed,x:Math.round(x),y:Math.round(y),z:Math.round(z)});
    try{
      localStorage.setItem(storageKey,JSON.stringify({routes:[...this.records.values()]}));
    }catch{this.sessionOnly=true;}
  }

  update(view:View|undefined,pad:boolean){
    const f=view?.flock;
    if(this.cue.hidden===Boolean(f))this.cue.hidden=!f;
    if(!view||!f)return;
    const ready=!!view.destination;
    const label=name(f.world,f.habitat);
    const instruction=ready
      ? '→  '+this.title(view.destination!)+'   ·   '+Math.ceil(view.remaining/10)*10+' m'
      : t('flock.figure',{rise:Math.max(0,Math.ceil(climbHeight-view.height)),angle:Math.max(0,Math.ceil(turnAngle-view.turn))});
    if(this.mark.textContent!==label)this.mark.textContent=label;
    if(this.hint.textContent!==instruction)this.hint.textContent=instruction;
    if(this.join.hidden===ready)this.join.hidden=!ready;
    const action=pad?t('flock.confirm'):t('flock.join');
    if(this.join.textContent!==action)this.join.textContent=action;
  }
}
