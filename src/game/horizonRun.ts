import {cosmosPath,cosmosRoute,type CosmosTheme} from '#v2w-cosmo/cosmos';
import {atlasPath,atlasRoute,type Atlas} from '#v2w-mnemosyne/memory';
import {planSurfaceRoute} from '#jielliuq-dynamis';
import {ChannelGuide} from '../flight/channelGuide';
import type {FlightState} from '../flight/flightModel';
import type {Vec3} from '../core/math';

export class HorizonRun {
  readonly guide;
  private readonly gates;
  private crossed=0;
  private passed=0;
  private bestStreak=0;
  private streak=0;
  following=false;
  speedCap?:number;

  constructor(theme:CosmosTheme,seed:number,readonly optionalAssist:boolean,atlas?:Atlas) {
    this.guide=atlas ? new ChannelGuide(atlasPath(atlas),planSurfaceRoute,atlas.rules.designSpeed)
      : new ChannelGuide(cosmosPath(theme,seed));
    this.gates=atlas ? atlasRoute(atlas) : cosmosRoute(theme,seed);
  }

  toggle(flight:FlightState) {
    this.following=!this.following && this.optionalAssist && this.guide.canJoin(flight);
    this.speedCap=undefined;
    return this.following;
  }

  // Called only after the host accepts a covered step. A shield bounce
  // cannot collect a marker, even if the corrected endpoint crosses it.
  step(from:Vec3,to:Vec3,impact:boolean,cap?:number) {
    this.following=this.following && cap!==undefined && !impact;
    this.speedCap=this.following?cap:undefined;
    if(impact)this.streak=0;
    const gate=this.gates[this.crossed];
    if(!gate||from.z<=gate.position.z||to.z>gate.position.z)return;
    const u=(from.z-gate.position.z)/(from.z-to.z);
    const offset=Math.hypot(from.x+u*(to.x-from.x)-gate.position.x,from.y+u*(to.y-from.y)-gate.position.y);
    const through=!impact && offset<=gate.radius;
    this.crossed++;
    if(through)this.passed++;
    this.streak=through?this.streak+1:0;
    this.bestStreak=Math.max(this.bestStreak,this.streak);
    return {...this.snapshot(),through,offset};
  }

  snapshot(){
    return {crossed:this.crossed,passed:this.passed,total:this.gates.length,bestStreak:this.bestStreak,
      following:this.following,speedCap:this.speedCap};
  }
}
