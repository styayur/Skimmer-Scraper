import {expect,it} from 'vitest';
import {tidalRevision,type RecordedFlight,type Study} from '../../src/game/tidalRevision';
import {tidalSpawn} from '#v2w-tidal/tidal';
import {TidalRun} from '../../src/game/tidalRun';

const spawn=tidalSpawn('snowmelt',8131).position;
const run=new TidalRun('snowmelt',8131,'jielliuq/0.10.0-dev.2',spawn);
run.step(spawn,true,undefined,{target:spawn,envelope:'shield'});
const trace=run.diagnostic();
const hit={opening:0,status:'HIT',tick:1,fraction:.1,surface:'0,0',chord:'attempted',feature:'snowmelt.8131.tidal.0.1.0',editable:true} as const;
const clear={opening:8,status:'NO_CONTACT',ticks:1} as const;
const study:Study={format:'v2w-tidal-study/1',world:'v2w-tidal/1',theme:'snowmelt',seed:8131,scope:'recorded chords',
  startCell:-1,endCell:1,trials:[hit,clear],impactAudit:{reported:1,reproduced:1,unresolved:[]},
  revision:{theme:'v2w013-snowmelt-o8',seed:8131},recommendation:8,interior:'UNKNOWN',coverageOutsideCorridor:'UNKNOWN'};
it('only offers a separate same-seed route when the entire attempt cleared',()=>{
  expect(tidalRevision(trace,study)).toEqual({search:'?autostart=1&gen=4&theme=v2w013-snowmelt-o8&seed=8131',tick:1,delta:8});
  const rejected=(s:Partial<Study>,t:Partial<RecordedFlight>={})=>expect(tidalRevision({...trace,...t},{...study,...s})).toBeNull();
  rejected({revision:null});
  rejected({seed:100});
  rejected({trials:[{...hit,editable:false},clear]});
  rejected({trials:[hit,{...clear,ticks:0}]});
  rejected({revision:{theme:'v2w013-estuary-o8',seed:8131}});
  rejected({revision:{theme:'v2w013-snowmelt-o16',seed:8131}});
  rejected({trials:[hit]});
  rejected({impactAudit:{reported:1,reproduced:0,unresolved:[1]}});
  rejected({},{truncated:true});
  rejected({},{impacts:[]});
  rejected({},{opening:8});
});
