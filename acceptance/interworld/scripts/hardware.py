"""Summarise entire flight windows, with separate OS observations. Run beside hardware/."""
from pathlib import Path
import json,gzip,sys
p=Path(__file__).resolve().parent
def read(f):return json.loads(f.read_text('utf-8-sig'))
def fg(r):return r['foregroundKnown'] and r['foregroundProcess'] and r['foregroundWindow'] and r['visible'] and not r['minimized']
def delta(s,c):return round((c/s-1)*100,3)
runs=[]
pairs=[]
for path in sorted((p/'hardware').glob('*/*/result.json')):
 d=path.parent
 item=d.name
 series=d.parent.name
 extra={}
 group=item
 if item.startswith('final-'):
  _,s,world,n,tag=item.split('-')
  group='sakura' if world=='sakura' else 'legacy'
  extra=dict(world=world,order=int(n),tag=tag)
 os=d.parent/('os-'+group+'.json')
 if not os.exists():continue
 obs=read(os)
 result=read(path)
 perf=result.get('performance',{})
 if not perf:
  print(item,result.get('error'));continue
 frames=read(d/'samples.json')['frames']
 ok=sum(1 for r in obs if fg(r))
 qualified=(len(obs)>0 and len(obs)==ok and result['status']=='MEASURED')
 row=dict(series=series,item=item,sha=result['sha'],seconds=result['seconds'],query=result['query'],browser=result['browserVersion'],renderer=result['identity']['gpu'],osFile=os.name,foreground=ok,observed=len(obs),qualified=qualified,**extra,**perf,maxMs=round(max(frames),2),over50=sum(v>50 for v in frames),errors=result['consoleErrors'],external=result['externalRequests'])
 runs.append(row)
 print(series,item,str(ok)+'/'+str(len(obs)),round(perf['meanFps'],2),round(perf['p95Ms'],1),row['over50'],row['maxMs'])
 if 'lifecycle' in result:
  life=result['lifecycle']
  row['retired']=life['released']
  row['skylineDisabled']=[[r['geometries'],r['textures']] for r in read(d/'skyline-cycles.json') if r.get('enabled') is False]
for series in sorted(set(x['series'] for x in runs)):
 for world in ['sakura','dragonspine','worldforge']:
  parts=[r for r in runs if r['series']==series and r.get('world')==world]
  for x,y in zip(parts[::2],parts[1::2]):
   s,c=(x,y) if x['tag']=='stable' else (y,x)
   assert s['tag']=='stable' and c['tag']=='candidate'
   fps=delta(s['meanFps'],c['meanFps'])
   p95=delta(s['p95Ms'],c['p95Ms'])
   pair=dict(series=series,world=world,order=[x['item'],y['item']],deltaFpsPercent=fps,deltaP95Percent=p95,qualified=s['qualified'] and c['qualified'],withinBudget=fps>=-5 and p95<=10)
   pairs.append(pair)
   print('pair',series,world,fps,p95,pair['qualified'],pair['withinBudget'])
report=dict(hardware=read(p/'hardware/chrome1/gpu.json'),runs=runs,pairs=pairs)
(p/'performance.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
if '--archive' in sys.argv:
 for f in sorted((p/'hardware').rglob('*.json')):
  data=f.read_bytes()
  assert all(x not in data for x in [b'Users\\',b'codex\\',b'GitHub\\',b'AppData\\',b'/Users/',b'/codex/']),f
  t=p/'RC3/evidence'/f.relative_to(p)
  t.parent.mkdir(parents=True,exist_ok=True)
  t.with_suffix('.json.gz').write_bytes(gzip.compress(data,compresslevel=6,mtime=0))
