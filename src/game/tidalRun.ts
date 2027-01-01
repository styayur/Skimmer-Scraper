import type { TidalRepair } from '#v2w-mnemosyne/repair-tile';
import { tidalRoute, tidalVersion } from '#v2w-tidal/tidal';
import type { Vec3, Attitude } from '../core/math';

export interface CameraSample {tick:number;position:Vec3;attitude:Attitude}
interface Attempt {target:Vec3;envelope:'shield'|'hull'}
const capacity=481;
export class TidalRun {
  private readonly frames:(CameraSample|undefined)[]=new Array(capacity);
  get tick(){return this.ticks;}
  frame(tick:number):CameraSample|null {
    if(!Number.isSafeInteger(tick)||tick<0||tick>this.ticks)return null;
    const entry=this.frames[tick%capacity];
    return entry?.tick===tick?structuredClone(entry):null;
  }
  private readonly gates;
  private readonly positions:Vec3[]=[];
  private readonly events:{id:string;tick:number;offset:number;passed:boolean}[]=[];
  private readonly impacts:number[]=[];
  private readonly attempts:(Attempt & {tick:number})[]=[];
  private previous:Vec3;
  private ticks=0;
  private score=0;

  constructor(private readonly theme:'estuary'|'snowmelt',private readonly seed:number,
              private readonly engine:string,spawn:Vec3,private readonly opening:0|8|16|24=0,private readonly repair?:TidalRepair){
    this.gates=tidalRoute(theme,seed);
    this.previous={...spawn};
    this.positions.push(this.previous);
  }
  step(position:Vec3,impact:boolean,attitude?:Attitude,attempt?:Attempt){
    const a=this.previous,b=position;
    this.ticks++;
    this.previous={...b};
    if(attitude)this.frames[this.ticks%capacity]={tick:this.ticks,position:this.previous,attitude:{...attitude}};
    if(this.ticks<=7200){
      this.positions.push(this.previous);
      if(impact){
        // Keep a bounded prefix. Every later impact is still reported even
        // when replay must abstain for lack of a pre-recovery endpoint.
        if(attempt&&this.attempts.length===this.impacts.length&&this.attempts.length<256)
          this.attempts.push({tick:this.ticks,target:{...attempt.target},envelope:attempt.envelope});
        this.impacts.push(this.ticks);
      }
    }
    const gate=this.gates[this.events.length];
    if(!gate||a.z<=gate.position.z||b.z>gate.position.z)return;
    const u=(a.z-gate.position.z)/(a.z-b.z);
    const offset=Math.hypot(a.x+u*(b.x-a.x)-gate.position.x,a.y+u*(b.y-a.y)-gate.position.y);
    const passed=offset<=gate.radius&&!impact;
    if(passed)this.score++;
    this.events.push({id:gate.id,tick:this.ticks,offset,passed});
    return {passed,score:this.score,count:this.events.length,total:this.gates.length,
      seconds:(this.ticks-1+u)/120,offset};
  }
  diagnostic(){
    return structuredClone({world:tidalVersion,
      ...(this.repair ? {format:'v2w-tidal-flight/2',generator:'v2w-stream/0.15.0',repair:this.repair}
        : {format:'v2w-tidal-flight/1',generator:'v2w-stream/0.13.0'}),
      engine:this.engine,hz:120,seed:this.seed,theme:this.theme,opening:this.opening,positions:this.positions,impacts:this.impacts,attempts:this.attempts,
      events:this.events.filter(e=>e.tick<=7200),truncated:this.ticks>7200});
  }
}
