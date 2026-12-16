from pathlib import Path
import json, itertools
p=Path(__file__).resolve().parent
out={}
for r in sorted((p/'hardware').glob('*/*/result.json')):
 result=json.loads(r.read_bytes())
 if result['status']!='MEASURED':continue
 d=json.loads((r.parent/'samples.json').read_bytes())
 raw=list(itertools.pairwise(d['callbacks']))
 frames=[(x,y) for x,y in raw if y-x>50]
 if not frames:continue
 rec=[]
 for start,end in frames:
    l=max((s for s in d['samples'] if s['elapsedMs']<=start),key=lambda q:q['elapsedMs'],default=None)
    h=next((s for s in d['samples'] if s['elapsedMs']>=end),None)
    def state(s):
        if not s:return None
        return dict(elapsed=s['elapsedMs'],gpu=s['render'].get('gpuMs'),geometries=s['render']['geometries'],textures=s['render']['textures'],triangles=s['render']['triangles'],**{k:s['streaming'][k] for k in ('generatedTotal','retiredTotal','activationP95Ms','workerBuildP95Ms','coverageComplete') if s.get('streaming') and k in s['streaming']})
    rec.append(dict(elapsed=start,span=end-start,prior=state(l),following=state(h)))
 a=out[str(r.parent.relative_to(p/'hardware').as_posix())]=dict(sha=result['sha'],slow=rec)
 for w in rec[:5]:
    fmt=lambda q: [round(v,2) if isinstance(v,float) else v for v in (w[q] or {}).values()]
    print(r.parent.name,round(w['elapsed']),round(w['span'],1),fmt('prior'),fmt('following'))
(p/'frame-check.json').write_text(json.dumps(out,indent=2)+'\n')
