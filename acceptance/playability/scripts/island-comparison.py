from pathlib import Path
import json,math
p=Path(__file__).resolve().parent
before=p.parent/'playability-final'
def load(f):return json.loads(f.read_bytes())
results={}
for stage in ('near','after-survey'):
 x,y=[load(d/stage/'celestial-archipelago-3.json') for d in (before,p)]
 assert x['build']['sourceCommit']=='28ef4091073081258763e65193896cc946cf7efd' and y['build']['sourceCommit']=='8c6444b1e469ec296dc82334b327d63e2b32a764'
 assert x['seed']==y['seed']==507816 and len(x['rows'])==len(y['rows'])==1320
 assert all(a['input']==b['input'] and a['p']==b['p'] and a['v']==b['v'] and a['impacts']==b['impacts'] for a,b in zip(x['rows'],y['rows']))
 data=results[stage]={'sameInputsAndPlayerSamples':1320}
 for d in [x,y]:
  rows=d['rows']
  wing=[r['wings'][1] for r in rows]
  assert all(not r['buffer'] and all(w['active'] for w in r['wings']) for r in rows)
  data[d['build']['sourceCommit']]=dict(player=rows[-1]['impacts'],team=[w['i'] for w in rows[-1]['wings']],peakGap=max(w['gap'] for w in wing),
     wing2Impacts90to110=wing[439]['i']-wing[359]['i'],samples=[{'t':(j+1)/4,'wing2':w['i'],'gap':round(w['gap'],2),'task':w['task']} for j,w in enumerate(wing) if 89.99<=(j+1)/4<=145])
  print(stage,d['build']['sourceCommit'][:7],{k:v for k,v in data[d['build']['sourceCommit']].items() if k!='samples'})
for w in ['celestial-archipelago','silk-expanse','luminous-subterra']:
 for group in ['near','after-survey']:
  rows=load(p/group/(w+'-3.json'))['rows']; gl=[r for r in rows if r['phase']=='GLIDING']
  print(w,group,sum(r['requested']=='capture' for r in rows),len(gl)/4,sum(r['t']>130.001 for r in gl)/4,rows[-1]['impacts'],sum(w['i'] for w in rows[-1]['wings']))
(p/'island-comparison.json').write_text(json.dumps(results,indent=2)+'\n')
