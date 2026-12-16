from pathlib import Path
import json,math,itertools,statistics,hashlib,gzip
root=Path(__file__).resolve().parent
def read(p):return json.loads(p.read_text('utf-8-sig'))
def pos(v):return [v[a] for a in 'xyz']
def longest(it):
    return max([len(list(v)) for k,v in itertools.groupby(it) if k]+[0])
def summarize(d):
    r=d['rows']
    end=r[-1]
    stats=[f['stats'] for f in r if f.get('stats')]
    ds=[f['d'] for f in r]
    gl=[f for f in r if f['phase']=='GLIDING']
    entries=[f['t'] for i,f in enumerate(r) if f['phase']=='GLIDING' and (i==0 or r[i-1]['phase']!='GLIDING')]
    non=[f for f in gl if f.get('contact') and f.get('logical')!=f['contact']]
    path=[pos(f['p']) for f in r]
    layout={k:l for t in stats for k,l in t['layouts']}
    stats1=[x['geo'] for x in stats]
    sizes=[statistics.median(stats1[i*len(stats1)//3:(i+1)*len(stats1)//3]) for i in range(3)]
    result=dict(seed=d['seed'],game=d['build']['sourceCommit'],count=d['count'],seconds=round(end['t'],3),
        pathM=round(sum(math.dist(a,b) for a,b in itertools.pairwise(path))),
        rangeM=round(max(math.dist([110,109,192],v) for v in path)),h=[round(min(a[1] for a in path)),round(max(a[1] for a in path))],
        speed=[round(min(f['v'] for f in r),1),round(max(f['v'] for f in r),1)],impacts=end['impacts'],wing=[w['i'] for w in end['wings']],
        maxIdleNearImpactSec=max([0]+[.25*longest(math.dist(pos(a['wings'][i]['p']),pos(b['wings'][i]['p']))<1 for a,b in itertools.pairwise(r)) for i in range(d['count'])]),
        maxWingDistanceM=[round(max(s['wings'][i]['gap'] for s in r)) for i in range(d['count'])],
        endWingDistanceM=[round(w['gap']) for w in end['wings']],missingWingSamples=sum(not w['active'] for s in r for w in s['wings']),buffered=sum(s['buffer'] for s in r),
        requests=sum(s['requested']=='capture' for s in r),releases=sum(s['requested']=='release' for s in r),
        glideStarts=[round(t,2) for t in entries],maxGlideSpeed=round(max([s['v'] for s in gl]+[0]),1),glideSeconds=.25*len(gl),
        invertedSeconds=.25*sum(f.get('normal',{}).get('y',0)<-.6 for f in gl),
        nearestDisagrees=[round(f['t'],2) for f in non],
        transfer=[round(b['t'],2) for a,b in itertools.pairwise(r) if a['phase']==b['phase']=='GLIDING' and a.get('logical')!=b.get('logical')],
        farFromSurfaceSeconds=.25*longest(x is None or x>60 for x in ds),
        layouts=sorted(set(layout.values())),activated=len(layout),resident=max(t['chunks'] for t in stats),bvh=max(t['bvh'] for t in stats),geometriesThirds=sizes,textures=max(t['tex'] for t in stats),retired=stats[-1]['retired'],errors=d['errors'])
    return result
results={}
for folder in ['before-survey','after-survey','holdout','holdout2-keys','holdout3','holdout4','near']:
    results[folder]={}
    for p in sorted((root/folder).glob('*.json')):
        res=summarize(read(p))
        results[folder][p.stem]=res
        print(folder,p.stem,*[res[k] for k in ['pathM','h','impacts','wing','maxIdleNearImpactSec','missingWingSamples','buffered','maxGlideSpeed','glideSeconds','invertedSeconds','nearestDisagrees','transfer','farFromSurfaceSeconds','geometriesThirds']])
for folder in ['pre-long','after-long']:
    results[folder]={}
    for d in read(root/folder/'flight.json')['runs']:
        t=d['trace']
        v=dict(seed=d['seed'],ticks=t[-1]['tick'],impacts=t[-1]['impacts'],wings=[w[1] for w in t[-1]['wings']],endY=t[-1]['p']['y'],revisit=d['revisit'],buffered=sum(s['buffering'] for s in t),uncovered=sum(not w[3] for s in t for w in s['wings']),maxFarSec=3*longest(s['d']==None or s['d']>60 for s in t))
        results[folder][d['id']]=v
        print(folder,d['id'],v['ticks'],v['impacts'],v['wings'],round(v['endY']),v['maxFarSec'],v['uncovered'])
for folder in ['pre-panel','after-panel']:
    results[folder]={}
    for d in read(root/folder/'panel.json')['runs']:
        t=d['frames']
        results[folder][d['id']]=dict(seconds=round(t[-1]['t'],3),impacts=t[-1]['impacts'],wings=[w[1] for w in t[-1]['wings']],cameras=sorted(set(s['view'] for s in t)))
old=read(root/'pre-panel/panel.json')['runs']
new=read(root/'after-panel/panel.json')['runs']
print('panel input equality',[all(a['input']==b['input'] for a,b in zip(v['frames'],w['frames'])) for v,w in zip(old,new)])
(root/'movement.json').write_text(json.dumps(results,indent=2)+'\n',encoding='utf8')
