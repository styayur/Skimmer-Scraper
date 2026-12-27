import {expect,it} from 'vitest';
import {BoxGeometry,Matrix4,Vector3} from 'three';
import {DynamicColliderRegistry} from '../../src/world/dynamicColliderRegistry';
import {tidalFleet} from '#v2w-tidal/tidal';

function paired() {
  const full=new DynamicColliderRegistry();
  const fast=new DynamicColliderRegistry();
  for(const world of [full,fast])world.add('test','tidal',new BoxGeometry(35,2,90),new Matrix4(),true);
  return {full,fast};
}
it('translation broad phase preserves exact queries, sweeps, velocity, release and reset',()=>{
  const {full,fast}=paired();
  const position=new Vector3();
  const {pose}=tidalFleet('snowmelt',8131)[0];
  try{
    for(let i=0;i<=120;i++){
      if(i===50)for(const world of [full,fast])world.setTransform('test',new Matrix4().makeRotationX(.1).setPosition(position),1/120);
      const dt=i%61===0?0:1/120;
      position.copy(pose(i*3));
      full.setTransform('test',new Matrix4().makeTranslation(position),dt);
      fast.setTranslation('test',position,dt);
      const a=position.clone().add(new Vector3((i%9-4)*6,12,.1*i));
      const b=a.clone();b.y-=23;
      const hit=full.sweep(a,b,1);
      const observed=fast.sweep(a,b,1);
      expect(!!observed).toBe(!!hit);
      if(hit)expect(observed!.fraction).toBeCloseTo(hit.fraction,10);
      expect(fast.glideChordClear(a,b,1,.01,.08)).toBe(full.glideChordClear(a,b,1,.01,.08));
      for(const offset of [0,.01,.2]){
        const p=full.queryNearest(a,33,false,true,offset),q=fast.queryNearest(a,33,false,true,offset);
        expect(!!q).toBe(!!p);
        if(p)expect(q!.distance).toBeCloseTo(p.distance,10);
      }
    }
    expect(()=>fast.setTranslation('test',new Vector3(NaN,0,0),1/120)).toThrow();
  }finally{full.dispose();fast.dispose()}
});
