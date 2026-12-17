import { t } from '../i18n';
import { survey, type PilotChart } from '../world/survey';
import { distance, type Vec3 } from '../core/math';

interface Pin { point:Vec3; label:string; owner:string }
const owner=(s:PilotChart)=>s.world+'.'+s.settings.seed+'.'+s.settings.generatorVersion;
const element=<K extends keyof HTMLElementTagNameMap>(tag:K,text:string)=>{
  const node=document.createElement(tag);node.textContent=text;return node;
};

// The map is sampled only on demand. It never preloads or evicts a tile.
// Horizontal distance is isotropic. A distant point expands the field of view.
function relief(state:PilotChart,point:Vec3,ground:ReturnType<typeof survey>){
  const canvas=document.createElement('canvas');
  const w=960,h=328;
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d')!;
  const p=state.position;
  const scale=Math.max(3.35,Math.abs(point.x-p.x)/416,Math.abs(point.z-p.z)/126);
  const x=(u:number)=>(u-p.x)/scale+w/2;
  const y=(v:number)=>(v-p.z)/scale+h/2;
  const values:number[]=[];
  let lo=Infinity,hi=-Infinity;
  const step=4;
  for(let j=0;j<h;j+=step)for(let i=0;i<w;i+=step){
    const height=ground.height(p.x+(i-w/2)*scale,p.z+(j-h/2)*scale);
    values.push(height);lo=Math.min(lo,height);hi=Math.max(hi,height);
  }
  for(let k=0;k<values.length;k++){
    const i=k*step%w,j=Math.floor(k*step/w)*step;
    const v=(values[k]-lo)/Math.max(1,hi-lo);
    const band=(z:number)=>Math.floor((values[z]-lo)/Math.max(1,hi-lo)*9);
    const line=(i&&band(k)!==band(k-1))||(j&&band(k)!==band(k-w/step));
    const d=line ? .3 : 0;
    ctx.fillStyle='rgb('+[12+43*v+26*d,32+73*v+94*d,43+62*v+94*d].map(Math.round).join(',')+')';
    ctx.fillRect(i,j,step,step);
  }
  for(const [a,b,width,depth,height] of ground.lots??[]){
    ctx.fillStyle='rgba(103,203,187,'+Math.min(.96,.27+height/440)+')';
    ctx.fillRect(x(a)-width/(2*scale),y(b)-depth/(2*scale),width/scale,depth/scale);
  }
  ctx.lineWidth=1;ctx.strokeStyle='#c0ffed29';
  for(let i=-8;i<=8;i++){
    const shift=i*440/scale;
    ctx.beginPath();ctx.moveTo(w/2+shift,0);ctx.lineTo(w/2+shift,h);
    ctx.moveTo(0,h/2+shift);ctx.lineTo(w,h/2+shift);ctx.stroke();
  }
  ctx.save();
  ctx.strokeStyle='#ffd08e';ctx.lineWidth=3;
  ctx.beginPath();ctx.setLineDash([8,8]);
  ctx.moveTo(w/2,h/2);ctx.lineTo(x(point.x),y(point.z));ctx.stroke();
  ctx.setLineDash([]);ctx.beginPath();
  ctx.arc(x(point.x),y(point.z),15,0,2*Math.PI);ctx.stroke();
  ctx.fillStyle='#fff2c4';ctx.beginPath();ctx.arc(x(point.x),y(point.z),6,0,2*Math.PI);ctx.fill();
  ctx.translate(w/2,h/2);ctx.rotate(-state.yaw);
  ctx.beginPath();ctx.moveTo(0,-21);ctx.lineTo(15,17);ctx.lineTo(0,10);ctx.lineTo(-15,17);ctx.closePath();
  ctx.fillStyle='#fff';ctx.strokeStyle='#09242b';ctx.lineWidth=5;ctx.stroke();ctx.fill();ctx.restore();
  ctx.fillStyle='#f7eed5';ctx.font='600 24px sans-serif';ctx.fillText('↑ N',22,37);
  ctx.fillRect(22,h-23,440/scale,3);ctx.fillText('440 m',22,h-34);
  return canvas;
}

export class PilotMap {
  private readonly indicator=document.getElementById('bearing')!;
  private target?:Pin;
  constructor(private readonly current:()=>PilotChart|undefined){}

  render(host:HTMLElement,record?:Pin['point']){
    const s=this.current();
    if(!s)return;
    const ground=survey(s);
    const existing=this.target;
    if(!record&&existing?.owner===owner(s)&&existing.label===t('map.previous'))record=existing.point;
    const point=record??ground.mark;
    const label=record?t('map.previous'):t(`map.${s.world}`);
    const canvas=relief(s,point,ground);
    const delta=distance(point,s.position);
    const controls=element('div','');
    const text=label+'   ·   '+Math.round(delta)+' m   ·   Y '+Math.round(point.y)+' m';
    canvas.setAttribute('aria-label',text);
    const toggle=element('button','');
    toggle.type='button';toggle.id='pin-mark';
    const update=()=>{
      const selected=this.target?.owner===owner(s)&&distance(point,this.target.point)<.001;
      toggle.textContent=t(selected?'map.clear':'map.pin');
      toggle.setAttribute('aria-pressed',String(selected));
      toggle.onclick=()=>{
        this.target=selected?undefined:{owner:owner(s),point,label};
        update();
      };
    };
    update();
    controls.append(element('strong',text),toggle);
    host.replaceChildren(canvas,controls,element('small',t('map.scope')));
  }
  update(flying:boolean){
    const pin=this.target;
    const s=flying && pin ? this.current():undefined;
    if(!pin || !s || owner(s)!==pin.owner){
      if(!this.indicator.hidden)this.indicator.hidden=true;
      return;
    }
    const p=s.position,q=pin.point;
    const d=distance(p,q);
    const angle=Math.atan2(q.x-p.x,p.z-q.z)+s.yaw;
    const delta=Math.round(q.y-p.y);
    const message=pin.label+'  ·  '+Math.round(d)+' m  '+(delta>0?'↑ ':delta<0?'↓ ':'')+Math.abs(delta)+' m';
    const arrow=this.indicator.firstElementChild as HTMLElement;
    arrow.style.transform='rotate('+angle+'rad)';
    if(this.indicator.lastElementChild!.textContent!==message)this.indicator.lastElementChild!.textContent=message;
    if(this.indicator.hidden)this.indicator.hidden=false;
    if(d<25)this.target=undefined;
  }
}
