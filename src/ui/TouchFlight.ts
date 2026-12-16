import { NEUTRAL_INPUT } from '../flight/flightModel';

/** Each thumb owns its own pointer until release, including outside the pad. */
export class TouchFlight {
  private readonly input={...NEUTRAL_INPUT};
  private readonly release:(()=>void)[]=[];

  constructor(){
    for(const key of ['stick','rudder','boost'] as const){
      const pad=document.getElementById('touch-'+key)!;
      let owner:number|undefined;
      const move=(e:PointerEvent)=>{
        if(e.pointerId!==owner||key==='boost')return;
        const {x,y,width,height}=pad.getBoundingClientRect();
        const axis=(p:number)=>Math.min(1,Math.max(-1,p));
        const dx=axis((e.clientX-x-width/2)/(width*.34));
        const dy=key==='stick'?axis((e.clientY-y-height/2)/(height*.34)):0;
        if(key==='stick'){
          this.input.pitch=dy;
          this.input.roll=-dx;
        }else this.input.yaw=-dx;
        pad.style.setProperty('--x',dx*width*.34+'px');
        pad.style.setProperty('--y',dy*height*.34+'px');
      };
      const clear=()=>{
        if(owner===undefined)return;
        owner=undefined;
        if(key==='stick')this.input.pitch=this.input.roll=0;
        else if(key==='rudder')this.input.yaw=0;
        else this.input.boost=false;
        pad.removeAttribute('data-held');
        pad.style.removeProperty('--x');
        pad.style.removeProperty('--y');
      };
      pad.addEventListener('pointerdown',e=>{
        if(owner!==undefined)return;
        e.preventDefault();
        owner=e.pointerId;
        pad.setPointerCapture(owner);
        pad.dataset.held='';
        if(key==='boost')this.input.boost=true;
        move(e);
      });
      pad.addEventListener('pointermove',move);
      for(const event of ['lostpointercapture','pointerup','pointercancel'] as const)
        pad.addEventListener(event,e=>{if(owner===e.pointerId)clear();});
      this.release.push(clear);
    }
    window.addEventListener('blur',()=>this.reset());
  }
  reset(){for(const clear of this.release)clear();}
  sample(){return this.input;}
}
