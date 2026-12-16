from pathlib import Path
import hashlib,json,math,gzip,statistics
p=Path(__file__).resolve().parent
def load(f):return json.loads((p/f).read_text('utf-8-sig'))
def eq(f):return f['build']['sourceCommit']
rc1='c6a0d70b62e172e5d0e41104fd00014853b23d2c'
rc2='8c6444b1e469ec296dc82334b327d63e2b32a764'
old='288af9e231c0ee920affed94e190a123352479df'
verify={'panel':{},'native':{},'films':{},'holdout':{},'desktopGameBuild':load('windows-source.json')['build'],'webGameBuild':load('after-panel/panel.json')['build']}
for folder,file,tag in [('panel','panel','frames'),('native','windows','rows'),('film','flight','trace')]:
 a=load('pre-'+folder+'/'+file+'.json')
 b=load('after-'+folder+'/'+file+'.json')
 assert eq(a)==(old if folder=='native' else rc1) and eq(b)==rc2
 assert not a['build']['dirty'] and not b['build']['dirty']
 assert len(a['runs'])==len(b['runs'])==(3 if folder=='film' else 9)
 if folder=='native':
  assert b['exe']==load('windows-source.json')['exe']
  assert a['exe']=='1782aeee67e19ffaa74763809081b19f26e51ccf7dcca83935a5591a6d74d71f'
 for i,(c,d) in enumerate(zip(a['runs'],b['runs'])):
  assert c['id']==d['id']
  x,y=c[tag],d[tag]
  assert len(x)==len(y)
  metric={'inputDisagreements':sum(f['input']!=g['input'] for f,g in zip(x,y)),
          'motionDifferences':sum(f['p']!=g['p'] or f['v']!=g['v'] for f,g in zip(x,y)),
          'samples':len(x),'beforeHits':x[-1]['impacts'],'afterHits':y[-1]['impacts']}
  if i>=3:assert not metric['motionDifferences'] and not metric['inputDisagreements'],(c['id'],metric)
  verify['films' if folder=='film' else folder][c['id']]=metric
for sub,kind in [('holdout','hold1'),('holdout2-keys','hold2'),('holdout3','hold3'),('holdout4','hold4')]:
 for f in (p/sub).glob('*.json'):
  d=load(f)
  seed=int.from_bytes(hashlib.sha256(('Morphogenesis III | '+kind+' | '+d['id']+' | '+str(d['count'])).encode()).digest()[:4],'big')
  assert d['seed']==seed and eq(d)==rc2 and len(d['rows'])==400 and not d['errors']
  verify['holdout'][sub+'/'+f.stem]=seed
assert len(verify['holdout'])==24
for world in ['celestial-archipelago','silk-expanse','luminous-subterra']:
 s=load('after-survey/'+world+'-3.json')
 archive=load('survey-films/flight.json')
 tr=next(d['trace'] for d in archive['runs'] if d['id']==world)
 assert eq(s)==eq(archive)==rc2 and len(s['rows'])==len(tr)==1320
 dev=max(math.dist(x['p'].values(),y['p'].values()) for x,y in zip(s['rows'],tr))
 assert dev<.001
 verify['films'][world]['longMaxDeviation']=dev
 if world=='silk-expanse':
  m=load('silk-minute/flight.json')
  assert eq(m)==rc2 and len(m['runs'][0]['trace'])==1200
  dev=max(math.dist(x['p'].values(),y['p'].values()) for x,y in zip(s['rows'],m['runs'][0]['trace'][4::5]))
  assert dev<.001
  verify['films'][world]['minuteMaxDeviation']=dev
for id,path in [('celestial-archipelago','jump2'),('luminous-subterra','landmarks')]:
 x=next(d for d in load('old-jump2/flight.json')['runs'] if d['id']==id)
 y=next(d for d in load(path+'/flight.json')['runs'] if d['id']==id)
 assert [s['input'] for s in x['trace']]==[s['input'] for s in y['trace']] and x.get('probe')==y.get('probe')
 verify['films'][id]['targetedSameInput']=True
verify['pins']={}
for f in sorted(Path('vendor').glob('*.tgz')):
 verify['pins'][f.name]=hashlib.sha256(f.read_bytes()).hexdigest()
 if (p/'candidate'/f.name).is_file():assert f.read_bytes()==(p/'candidate'/f.name).read_bytes()
for r in load('partners/partner.json')['runs']:
 assert not r['errors'] and r['hash']==hashlib.sha256((p/'candidate/optional-worlds'/(r['id']+'.glb')).read_bytes()).hexdigest()
if (p/'final-probe.json').is_file():
 result=load('final-probe.json')
 old=json.loads(gzip.decompress((p.parent.parent/'morphogenesis-acceptance/Skimmer-Scraper/acceptance/morphogenesis/motion-5100.json.gz').read_bytes()))
 assert result['commit']==rc2 and result['seeds']==old['seeds'] and len(result['rows'])==len(old['rows'])==5100
 verify['motion']={label:{'samples':len(x['rows']),'failures':sum(not r['pass'] for r in x['rows']),'marginMin':min(r['margin'] for r in x['rows'])} for label,x in [('before',old),('after',result)]}
for folder,version in [('cross-old','307aaef'),('cross-new','8c6444b')]:
 t=load(folder+'/clip.json')
 assert t['build']['sourceCommit'].startswith(version) and not t['build']['dirty'] and len(t['samples'])==360
 if folder=='cross-new':
    assert all(row['id']=='silk-expanse.507816.warp.3' and row['phase']=='GLIDING' for row in t['samples'][1:])
 else:assert any(row.get('id')=='silk-expanse.507816.weft.-10' for row in t['samples'])
assert all(f['impacts']==0 for d in load('cross-flight/runs.json')['runs'] if d['sign']==-1 for f in d['rows'])
verify['pairs']={}
runs=load('run1-device.json')['runs']
for name,x,y in [('sakura',1,2),('sakura',4,3),('dragonspine',1,2),('worldforge',2,1)]:
 a=runs['final-run1-'+name+'-'+str(x)+'-stable']
 b=runs['final-run1-'+name+'-'+str(y)+'-candidate']
 entry=verify['pairs'][name+'-'+str(x)]={'fpsPct':100*(b['meanFps']/a['meanFps']-1),'p95Pct':100*(b['p95Ms']/a['p95Ms']-1),'os':[a['status'],b['status']]}
 print(name,entry)
if (p/'reverse1-device.json').is_file():
 rev=load('reverse1-device.json')['runs']
 for x,y in [(1,2),(4,3)]:
    a=rev[f'final-reverse1-worldforge-{x}-stable']
    b=rev[f'final-reverse1-worldforge-{y}-candidate']
    assert a['sha']==runs['final-run1-worldforge-2-stable']['sha'] and b['sha']==rc2
    assert a['seconds']==b['seconds']==45 and a['query']==b['query']==runs['final-run1-worldforge-2-stable']['query']
    entry=verify['pairs']['worldforge-repeat-'+str(x)]={'fpsPct':100*(b['meanFps']/a['meanFps']-1),'p95Pct':100*(b['p95Ms']/a['p95Ms']-1),'os':[a['status'],b['status']]}
    print('worldforge repeat',entry)
print('comparison checked',verify['films'],verify.get('motion'))
(p/'report-checks.json').write_text(json.dumps(verify,indent=2)+'\n')
