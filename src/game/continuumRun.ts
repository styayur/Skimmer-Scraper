import { atlasSurvey, pilotTarget, proposeAtlas, readAtlas, reviseAtlas, type Atlas, type Flight, type Style } from '#v2w-mnemosyne/memory';
import { clamp, damp, distance, type Vec3 } from '../core/math';
import type { FlightInput, FlightState } from '../flight/flightModel';
import { sighting } from '../flight/continuumProbe';
import { CHUNK_SIZE } from '../world/worldConfig';

const unit=(x:number)=>clamp(x,0,1);
const period=1/8;
const size=CHUNK_SIZE;
const empty={acceleration:0,jerk:0,snap:0,curvature:0};

/** Least-squares cubic on seven uniformly spaced velocity samples. Derivatives
 * are simultaneous at the centre of the window. The 375 ms delay is for
 * presentation only. A shield correction starts a fresh window. */
export function motionLoad(v:readonly Vec3[]) {
  if(v.length!==7)return empty;
  function derivative(c:number[],denominator:number){
    const s={x:0,y:0,z:0};
    for(let i=0;i<7;i++){
      s.x+=c[i]*v[i].x/denominator;
      s.y+=c[i]*v[i].y/denominator;
      s.z+=c[i]*v[i].z/denominator;
    }
    return s;
  }
  const a=derivative([22,-67,-58,0,58,67,-22],252*period);
  const j=derivative([5,0,-3,-4,-3,0,5],42*period**2);
  const s=derivative([-1,1,1,0,-1,-1,1],6*period**3);
  const {x,y,z}=v[3];
  const curvature=Math.hypot(y*a.z-z*a.y,z*a.x-x*a.z,x*a.y-y*a.x)/Math.max(1,Math.hypot(x,y,z)**3);
  return {acceleration:Math.hypot(a.x,a.y,a.z),jerk:Math.hypot(j.x,j.y,j.z),snap:Math.hypot(s.x,s.y,s.z),curvature};
}

type Scene='water'|'ridge'|'harbour'|'estuary';
interface Vista {
  position:Vec3;
  scene:Scene;
  openness:number;
  novelty:number;
  score:number;
}
export interface CoastView {
  emphasis:number;
  reveal:number;
  focus:Vista|null;
  cue:Vec3|null;
}

// Freeze the eye pose and world memory at the start of a scan. Spread
// twenty-five survey calls across simulation ticks, independent of frame rate.
function* views(atlas:Atlas,p:Vec3,yaw:number,speed:number,previous:Scene|undefined,relief:number) {
  const range=clamp(speed*6,300,610);
  const candidates:Vista[]=[];
  for(const delta of [0,-.33,.33,-.67,.67]){
    const dx=-Math.sin(yaw+delta)*range,dz=-Math.cos(yaw+delta)*range;
    const x=p.x+dx,z=p.z+dz;
    const s=atlasSurvey(atlas,x,z);
    yield;
    const scene=s.height>68?'ridge':s.height<0?'water':s.runoff>.25?'estuary':'harbour';
    const y=Math.max(8,s.height+14+36*s.pressure);
    let visible=0;
    // Terrain occlusion proxy. The depth buffer additionally hides the
    // visual marker behind actual structures. This is no passage test.
    for(const t of [.2,.4,.6,.8]){
      const h=atlasSurvey(atlas,p.x+t*dx,p.z+t*dz);
      yield;
      visible+=unit((p.y+(y-p.y)*t-h.height-22*h.pressure+10)/35)/4;
    }
    const visit=atlas.visits.find(v=>v.x===Math.floor(x/size)&&v.z===Math.floor(z/size));
    const novelty=(previous===scene ? .45 : 1)/Math.sqrt(1+(visit?.count??0));
    const open=visible*(1-.42*s.pressure);
    const turn=Math.abs(delta);
    const score=.36*visible+.28*novelty+.36*(1-Math.abs(open-relief))-(.08+.32*relief)*turn;
    candidates.push({position:{x,y,z},scene,openness:open,novelty,score});
  }
  const best=candidates.reduce((a,b)=>a.score>=b.score?a:b);
  return {best,openness:candidates.reduce((sum,x)=>sum+x.openness,0)/candidates.length};
}

/** Consume accepted 120 Hz observations only. This class cannot replace
 * tiles, command the pilot or alter the physics clock. */
export class ContinuumRun {
  private memory:Atlas;
  private readonly pilot;
  private tick=0;
  private cell='';
  private dwell=0;
  private near=0;
  private speedSum=0;
  private totalDistance=0;
  private height=-Infinity;
  private bank=0;
  private guided=0;
  private gliding=0;
  private impacts=0;
  private passed=0;
  private corrections=0;
  private lastImpact=-100;
  private lastControl?:FlightInput;
  private velocities:Vec3[]=[];
  private load=empty;
  private fast=0;
  private slow=0;
  private strain=0;
  private eyesight=1;
  private abundance=0;
  private event=0;
  private recovery=0;
  private scan?:ReturnType<typeof views>;
  private nextScan=0;
  private streak=0;
  private readonly view:CoastView={emphasis:0,reveal:0,focus:null,cue:null};
  constructor(private readonly base:Atlas,private readonly free:boolean,history:Atlas=base) {
    this.memory=readAtlas(history);
    this.pilot=this.memory.archive.filter(f=>f.pilot&&!f.impacts&&f.pilot.speed<=base.rules.designSpeed)
      .sort((a,b)=>b.passed-a.passed||b.distance-a.distance)[0]?.pilot;
    const attempts=this.memory.archive.filter(f=>f.distance>20);
    this.strain=attempts.filter(f=>f.impacts>0).length/(attempts.length+2);
  }

  observe(from:Vec3,state:FlightState,input:FlightInput,range:number|null,hit:boolean,passed:number,
    guiding:boolean,gliding:boolean,level:number,showPilot:boolean,world:Parameters<typeof sighting>[0]) {
    const {position:p,speed}=state;
    this.tick++;
    this.near+=Number(range!==null&&range<=24);
    this.speedSum+=speed;
    this.totalDistance+=distance(p,from);
    this.height=Math.max(this.height,p.y);
    this.bank=Math.max(this.bank,Math.abs(state.attitude.roll));
    this.guided+=Number(guiding);
    this.gliding+=Number(gliding);
    if(hit){
      if(this.tick-this.lastImpact>24){
        this.impacts++;
        this.streak=Math.min(-1,this.streak-1);
        this.recovery=Math.min(1,this.recovery+.73);
      }
      this.lastImpact=this.tick;
      this.velocities.length=0;
      this.view.cue=null;
    }
    if(passed>this.passed){
      this.event=1;
      this.streak=Math.max(1,this.streak+1);
    }
    this.passed=passed;
    const old=this.lastControl;
    if(old)this.corrections+=Math.hypot(input.pitch-old.pitch,input.yaw-old.yaw,input.roll-old.roll)+.35*Number(input.boost!==old.boost);
    this.lastControl={...input};
    const strength=this.free?unit(level):0;
    const view=this.view;
    view.emphasis=strength;
    const canSuggest=showPilot&&!guiding&&!gliding&&this.tick-this.lastImpact>=60
      &&p.z<=180&&p.z>=-1140&&state.velocity.z<-.9*speed;
    if(!canSuggest)view.cue=null;
    if(!strength){
      view.reveal=0;
      view.cue=view.focus=null;
      this.scan=undefined;
      this.nextScan=0;
    }else if(this.scan){
      const sample=this.scan.next();
      if(sample.done){
        this.scan=undefined;
        const {openness,best}=sample.value;
        this.eyesight=openness;
        const ahead=(at:Vec3)=>((at.x-p.x)*state.velocity.x+(at.z-p.z)*state.velocity.z)/Math.max(1,speed);
        const active=view.focus;
        // A hard turn or arrival ends a reveal. Reject a stale choice if
        // the pilot left its field of view while the scan was in flight.
        if(active){
          const d=distance(active.position,p);
          if(d<135||ahead(active.position)<.58*d)view.focus=null;
        }
        if(ahead(best.position)>.58*distance(best.position,p)&&
          (!view.focus||best.score>view.focus.score+.19))view.focus=best;
        this.abundance=view.focus?.novelty??0;
      }
    }
    if(this.tick%15!==0)return;
    const x=Math.floor(p.x/size),z=Math.floor(p.z/size);
    if(this.cell!==x+','+z){
      this.cell=x+','+z;
      this.dwell=0;
      this.memory=reviseAtlas(this.memory,{kind:'visit',x,z,tick:Math.max(this.memory.tick,this.base.tick+this.tick)});
    }
    this.dwell+=period;
    this.velocities.push({...state.velocity});
    if(this.velocities.length>7)this.velocities.shift();
    this.load=motionLoad(this.velocities);
    const m=this.load;
    const physical=.1*unit(speed/100)+.1*unit(m.acceleration/45)+.1*unit(m.jerk/135)
      +.07*unit(m.snap/620)+.13*unit(m.curvature*speed/.62);
    const burden=physical+.18*unit(this.corrections/.8)+.16*unit(1-(range??90)/22)
      +.1*(1-this.eyesight)+.06*unit(1-p.y/90);
    this.corrections=0;
    this.fast=damp(this.fast,burden,1/1.5,period);
    this.slow=damp(this.slow,this.fast,1/15,period);
    this.recovery*=Math.exp(-period/8);
    this.event*=Math.exp(-period/3);
    if(!strength)return;
    const rhythm=.5-.5*Math.cos(this.totalDistance/440);
    const relief=unit(.15+.55*this.fast+.52*this.slow+.45*this.strain
      +this.recovery+.22*this.event+.14*rhythm-.18*unit(this.dwell/12)-.12*Math.tanh(this.streak/3));
    if(this.tick>=this.nextScan){
      this.scan=views(this.memory,{...p},state.attitude.yaw,speed,view.focus?.scene,relief);
      this.nextScan=this.tick+120;
    }
    view.reveal=damp(view.reveal,strength*clamp((relief-.45)*1.7+.25*this.abundance,-.4,1),1/3.4,period);
    if(this.tick%60===0&&canSuggest&&this.pilot){
      const z=p.z-this.pilot.lead*this.pilot.speed;
      const [x,y]=pilotTarget(this.base,z,this.pilot);
      // Convert the editor's variable look-ahead to a one-second local
      // reference. Dynamis may find a different acceleration or refuse.
      view.cue=sighting(world,state,{x,y,z:p.z+state.velocity.z});
    }
  }

  direction(){return this.view}
  snapshot(){
    return {tick:this.tick,visits:this.memory.visits.length,impacts:this.impacts,streak:this.streak,history:this.strain,
      recent:this.fast,sustained:this.slow,load:{...this.load},openness:this.eyesight,
      dwell:this.dwell,hasPilot:!!this.pilot,wing:this.pilot?.wing??null,...this.view};
  }
  export(){
    if(!this.tick)return this.memory;
    const {theme,seed,traffic}=this.base;
    const flight:Flight={theme,seed,strategy:this.gliding>this.tick/2?'glide':this.guided>this.tick/2?'guide':'manual',
      samples:this.tick,elapsed:this.tick/120,distance:this.totalDistance,meanSpeed:this.speedSum/this.tick,
      peakBank:this.bank,nearFraction:this.near/this.tick,impacts:this.impacts,passed:this.passed,peakHeight:this.height};
    const result=reviseAtlas(this.memory,{kind:'clock',tick:Math.max(this.memory.tick,this.base.tick+this.tick),traffic});
    return reviseAtlas(result,{kind:'flight',flight});
  }
}

/** Only the explicit "remix a copy" action may call this. Mnemosyne
 * proposes a direction. Evaluate it on the actual shores before choosing
 * where to put the new brush. Every candidate preserves the editor's
 * existing owners and is one undo away from the original geography. */
export function remixCoast(a:Atlas) {
  if(a.styles.length===48)throw RangeError('Atlas full');
  const proposal=proposeAtlas(a);
  const recovery=proposal.reason==='recovery';
  const brush=proposal.atlas.styles.find(b=>!a.styles.some(s=>s.x===b.x&&s.z===b.z&&
    JSON.stringify(s)===JSON.stringify(b)));
  // Retain the pilot's actual east/west displacement after a turn or
  // render-origin change. A one-off launch at the deck carries no signal.
  // Prioritise repeated visits, then the most recent district. Keep the
  // lighted route as a fallback for maps with no inland history.
  const travelled=a.visits.filter(v=>!(Math.abs(v.x)<=1&&Math.abs(v.z)<=1&&v.count===1)
    &&Math.max(Math.abs(v.x),Math.abs(v.z))<49999998)
    .sort((a,b)=>b.count-a.count||b.tick-a.tick);
  const defaults=Array.from({length:17},(_,i)=>({x:0,z:-2-i,count:0}));
  defaults.sort((a,b)=>Math.abs(a.z-(brush?.z??-5))-Math.abs(b.z-(brush?.z??-5)));
  const target=recovery ? .18 : .58;
  function evaluate(style:Style,column:number,count:number){
    const atlas=reviseAtlas(a,{kind:'style',...style});
    const {z}=style;
    let mean=0,contrast=0,change=0;
    for(const sign of [-1,1]){
      const X=size*(column+.5)+sign*174,Z=size*(z+.5);
      const pre=atlasSurvey(a,X,Z),post=atlasSurvey(atlas,X,Z);
      const density=.7*post.pressure+.3*unit(post.height/110);
      mean+=density/2;
      contrast+=sign*density;
      change+=.32*Math.abs(post.pressure-pre.pressure)+.18*unit(Math.abs(post.height-pre.height)/64);
    }
    const fit=1-Math.abs(mean-target);
    const repeat=1-1/Math.sqrt(1+count);
    const score=.55*fit+.38*repeat+.15*change+.1*Math.abs(contrast);
    return {atlas,score,mean,station:z,column,style};
  }
  const options:ReturnType<typeof evaluate>[]=[];
  for(const {x:column,z,count} of [...travelled,...defaults]){
    if(options.some(o=>o.column===column&&o.station===z))continue;
    const x=[column,column-1,column+1].find(x=>!a.styles.some(s=>s.x===x&&s.z===z));
    if(x===undefined)continue;
    options.push(evaluate({...brush,x,z,radius:brush?.radius??4,
      verticality:recovery ? .72 : 1.23,watershed:1,season:recovery ? .28 : .81},column,count));
    if(options.length===4)break;
  }
  const selected=options.reduce((a,b)=>a.score>=b.score?a:b);
  // A centre ray often samples a freight cutting or a delta. Integrate the
  // two strips outside the protected channel with two Gauss points on each
  // axis. Dividing by the strip area leaves equal weights. This integrates
  // every bicubic exactly, without assuming the clipped terrain is smooth.
  function measure(style:Style){
    const atlas=reviseAtlas(a,{kind:'style',...style});
    let mean=0;
    const q=1/Math.sqrt(3);
    for(const side of [-1,1])for(const u of [-q,q])for(const v of [-q,q]){
      const x=size*(selected.column+.5+side*(.75+.25*u)),z=size*(style.z+.5+.5*v);
      const p=atlasSurvey(atlas,x,z);
      mean+=(.7*p.pressure+.3*unit(p.height/110))/8;
    }
    return {...selected,atlas,style,mean};
  }
  const site=measure(selected.style);
  // Pressure clips at dense ports and an explicit district can override
  // the brush. Estimate the local response with one bounded secant, then
  // resample. Every trial starts from the same parent to preserve undo.
  const [lo,hi]=recovery ? [.02,.4] : [.4,1];
  const {industry}=site.style;
  const error=target-site.mean;
  let chosen=site;
  if(industry!==undefined&&Math.abs(error)>.01){
    const limit=error<0 ? lo : hi;
    const edge=measure({...site.style,industry:limit});
    const response=edge.mean-site.mean;
    if(Math.abs(response)>1e-6&&response*error>0){
      const ratio=unit(error/response);
      const corrected=ratio===1 ? edge : measure({...site.style,industry:industry+ratio*(limit-industry)});
      if(Math.abs(target-corrected.mean)+.01<Math.abs(error))chosen=corrected;
    }
  }
  const terrain=chosen;
  let saturated=false;
  // At saturation, test the opposite intervention on the same site.
  // Omit the terrain controls to keep the local watershed, then vary
  // architecture and weather. Every candidate starts at the same parent.
  const limit=terrain.mean<target ? hi : lo;
  if(terrain.style.industry===limit&&Math.abs(terrain.mean-target)>.01){
    saturated=true;
    const light={...terrain.style};
    delete light.watershed;
    delete light.season;
    delete light.uplift;
    const alternative=measure({...light});
    if(Math.abs(alternative.mean-target)+.01<Math.abs(chosen.mean-target))chosen=alternative;
    delete light.industry;
    const unchanged=measure(light);
    if(Math.abs(unchanged.mean-target)+.01<Math.abs(chosen.mean-target))chosen=unchanged;
  }
  return {...proposal,...chosen,initial:site.atlas,terrain:terrain.atlas,saturated};
}
