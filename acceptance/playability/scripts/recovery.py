from pathlib import Path
import json,math
p=Path(__file__).resolve().parent
def pos(s):return [s[a] for a in 'xyz']
def distance(a,b):return math.dist(pos(a),pos(b))
def measure(rows,i):
 def get(r):
    return (r['p'],r['impacts']) if i<0 else (r['wings'][i]['p'],r['wings'][i]['i'])
 def dt(a,b):return round(b['t']-a['t'],3)
 hits=[r for a,r in zip(rows,rows[1:]) if get(r)[1]>get(a)[1]]
 linger=[];wait=[];openHits=[]
 for r in hits:
    others=[s for s in rows if s['t']>r['t']]
    first=next((s for s in others if distance(get(r)[0],get(s)[0])>=30),None)
    if first: wait.append(dt(r,first))
    else:openHits.append([r['t'],dt(r,rows[-1])])
    ring=[s['t'] for s in hits if 0<=dt(r,s)<=5 and distance(get(r)[0],get(s)[0])<30]
    if len(ring)>=3:linger.append(ring)
 return dict(hits=get(rows[-1])[1],impactsFollowedByAnotherWithin1s=sum(dt(a,b)<=1 for a,b in zip(hits,hits[1:])),clustersOf3Within30mAnd5s=linger,
          maxTimeTo30mAfterHit=max(wait,default=None),truncatedAtEnd=openHits)
res={}
for folder in ['before-survey','after-survey','holdout','holdout2-keys','holdout3','holdout4','near']:
 for f in sorted((p/folder).glob('*.json')):
    d=json.loads(f.read_text('utf-8-sig')); key=folder+'/'+f.stem
    z=res[key]=[measure(d['rows'],i) for i in range(-1,d['count'])]
    print(key,[(a['hits'],a['impactsFollowedByAnotherWithin1s'],len(a['clustersOf3Within30mAnd5s']),a['maxTimeTo30mAfterHit'],len(a['truncatedAtEnd'])) for a in z])
(p/'recovery.json').write_text(json.dumps(res,indent=2)+'\n')
