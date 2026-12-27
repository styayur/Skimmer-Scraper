import {expect,it,vi} from 'vitest';
import {BufferAttribute,BufferGeometry} from 'three';
import {generateOutlook} from '../../src/world/integration';
import {surveyNormals} from '../../src/world/surveyNormals';
import {surveyPacket,type SurveyRequest} from '../../src/world/surveyPacket';
import {packGeometry} from '../../src/world/packedGeometry';
import {predictRim,TidalSurvey,type SurveyReply} from '../../src/world/tidalSurvey';

it('prepares the exact missing cells for each order of a diagonal crossing',()=>{
  const x=-3,z=5;
  for(const dx of [-1,0,1])for(const dz of [-1,0,1]){
    const cells=predictRim(x,z,dx,dz,5),expected=new Set<string>();
    for(const a of [0,dx])for(const b of [0,dz]){
      for(let i=a-5;i<=a+5;i++)for(let j=b-5;j<=b+5;j++){
        if(Math.max(Math.abs(i),Math.abs(j))>5)expected.add((x+i)+':'+(z+j));
      }
    }
    expect(new Set(cells.keys())).toEqual(expected);
    expect(cells.size).toBeLessThanOrEqual(23);
  }
});
it('retains all vertex, index, normal, colour and sphere bytes on both valleys',()=>{
  for(const [theme,seed] of [['v2w013-estuary',8207],['v2w013-snowmelt-o16',8131]] as const){
    for(const [x,z] of predictRim(0,0,0,-1,5).values()){
      const far=generateOutlook(theme,seed,x,z);
      const geometry=new BufferGeometry().setAttribute('position',new BufferAttribute(far.positions,3))
        .setAttribute('color',new BufferAttribute(far.colors,3));
      surveyNormals(geometry);
      const raw=packGeometry(geometry);
      const packet=surveyPacket({theme,seed,x,z});
      expect(packet.sphere).toEqual(raw.sphere);
      expect(packet.attributes.map(a=>a.name)).toEqual(raw.attributes.map(a=>a.name));
      expect(packet.attributes.length).toBe(3);
      for(const [i,a] of packet.attributes.entries())
        expect(Buffer.compare(Buffer.from(a.array.buffer),Buffer.from(raw.attributes[i].array.buffer))).toBe(0);
      expect(packet.index?.constructor).toBe(raw.index?.constructor);
      if(raw.index)expect(Buffer.compare(Buffer.from(packet.index!.buffer),Buffer.from(raw.index.buffer))).toBe(0);
    }
  }
});
it('keeps one job, drops obsolete rows and owns no resources after cancellation',()=>{
  const jobs:SurveyRequest[]=[];
  const fake={postMessage:(job:SurveyRequest)=>jobs.push(job),terminate:vi.fn(),
    onmessage:undefined as undefined|((e:{data:SurveyReply})=>void)};
  const queue=new TidalSurvey('v2w013-snowmelt',8131,5,()=>fake as unknown as Worker);
  const p={x:110,y:30,z:110};
  for(const z of [-90,-90,90])queue.anticipate(p,{x:0,y:0,z});
  const done=(job:SurveyRequest)=>fake.onmessage!({data:{...job,packet:surveyPacket(job)}});
  expect(jobs).toHaveLength(1);
  expect(jobs[0].z).toBe(-6);
  done(jobs[0]);
  expect(queue.take('-5:-6')).toBeUndefined();
  expect(jobs).toHaveLength(2);
  expect(jobs[1].z).toBe(6);
  done(jobs[1]);
  expect(queue.take('-5:6')).toBeDefined();
  expect(queue.take('-5:6')).toBeUndefined();
  queue.dispose();
  done(jobs[2]);
  queue.anticipate(p,{x:-90,y:0,z:0});
  expect(jobs).toHaveLength(3);
  expect(fake.terminate).toHaveBeenCalledTimes(1);
});
it('preserves the synchronous fallback when workers are unavailable',()=>{
  const queue=new TidalSurvey('v2w013-estuary',8207,5,()=>{throw Error('offline')});
  queue.anticipate({x:100,y:0,z:120},{x:0,y:0,z:-110});
  expect(queue.take('0:-6')).toBeUndefined();
  queue.dispose();
});
