import {expect,it,vi} from 'vitest';
import {KeyboardInputSource} from '../../src/flight/input';
import {FixedStepRunner} from '../../src/core/fixedStep';

it('keeps a short pulse during a missed frame for a single accepted flight tick',()=>{
  vi.stubGlobal('Element',class {});
  try{
    const win=new EventTarget();
    const keys=new KeyboardInputSource(win as Window);
    const press=(key:string,down:boolean)=>win.dispatchEvent(Object.assign(
      new Event(down?'keydown':'keyup',{cancelable:true}),{code:key,repeat:false}));
    const tap=(key:string)=>{press(key,true);press(key,false)};
    tap('ShiftLeft');
    expect(keys.sample().boost).toBe(false);
    keys.setTapCapture(true);
    tap('ShiftLeft');
    expect(keys.peek().boost).toBe(true);
    expect(keys.peek().boost).toBe(true);
    keys.accept();
    expect(keys.peek().boost).toBe(false);
    const sim=new FixedStepRunner(1/120,12);
    for(const gap of [1/120,.05,.25,3]){
      sim.reset();
      tap('ShiftLeft');tap('KeyA');
      const observations:Array<[boolean,number]>=[];
      const result=sim.advance(gap,()=>{
        const {boost,roll}=keys.sample();
        observations.push([boost,roll]);
      });
      expect(result.steps).toBeLessThanOrEqual(12);
      expect(observations[0]).toEqual([true,1]);
      expect(observations.filter(([boost])=>boost)).toHaveLength(1);
      expect(keys.sample().roll).toBe(0);
    }
    press('KeyQ',true);
    expect(keys.sample().yaw).toBe(1);
    expect(keys.sample().yaw).toBe(1);
    press('KeyQ',false);
    expect(keys.sample().yaw).toBe(0);
    tap('ShiftLeft');win.dispatchEvent(new Event('blur'));
    expect(keys.sample().boost).toBe(false);
    tap('KeyW');keys.setEnabled(false);keys.setEnabled(true);
    expect(keys.sample().pitch).toBe(0);
    tap('KeyD');keys.setTapCapture(false);
    expect(keys.sample().roll).toBe(0);
  }finally{vi.unstubAllGlobals()}
});
