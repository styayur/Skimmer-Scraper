from pathlib import Path
import json, itertools
p=Path(__file__).resolve().parent
out={}
for group in ('before-survey','after-survey','near'):
 for f in sorted((p/group).glob('*.json')):
    d=json.loads(f.read_bytes()); rows=d['rows']
    assert len(rows)==1320
    segments=[]
    for start,end in ((0,30),(30,130),(130,230),(230,330)):
        data=rows[start*4:end*4]
        hits=data[-1]['impacts']-(rows[start*4-1]['impacts'] if start else 0)
        contact=[r for r in data if r['phase']=='GLIDING']
        surfaces=list(dict.fromkeys(r['logical'].split('.')[2] for r in contact if r.get('logical')))
        seconds=round(len(contact)*.25,2)
        hh=[round(e(r['p']['y'] for r in data)) for e in [min,max]]
        near=sum(.25 for r in data if r.get('d')!=None and r['d']<=60)
        segments.append(dict(start=start,end=end,hits=hits,requests=sum(r['requested']=='capture' for r in data),glideSeconds=seconds,roles=surfaces,altitudeM=hh,near60mSeconds=near))
    out[group+'/'+d['id']]={'build':d['build']['sourceCommit'],'seed':d['seed'],'slices':segments}
    print(group,d['id'],[(v['glideSeconds'],v['roles'],v['hits'],v['near60mSeconds']) for v in segments])
(p/'explore.json').write_text(json.dumps(out,indent=2)+'\n')
