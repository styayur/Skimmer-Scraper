from pathlib import Path
import hashlib,json,zipfile,re,sys
p=Path(__file__).resolve().parent
c=p/'candidate'
def read(file):return json.loads(file.read_text('utf-8-sig'))
def sha(f):
 with open(f,'rb') as h:return hashlib.file_digest(h,'sha256').hexdigest()
def dump(f,d):f.write_text(json.dumps(d,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
sv='8c6444b1e469ec296dc82334b327d63e2b32a764'
vv='026a924bce9fa4560ad7454dbaa5f6091351c9d9'
jv='bd5e2acda08452c635a0095d88233fcc51474dc2'
win=read(p/'windows-source.json')
release=read(c/'release-manifest.json')
assert sv==release['sourceCommit']==win['build']['sourceCommit']
assert sha(c/win['file'])==win['installer'] and sha(c/'windows/skimmer-scraper.exe')==win['exe']
assert win['signature']=='NotSigned'
for line in (c/'SHA256SUMS.txt').read_text().splitlines():
 h,name=line.split('  ',1);assert h==sha(c/name)
proof=read(p/'report-checks.json')
packages=proof['pins']
for f in c.glob('*.tgz'):assert packages[f.name]==sha(f)
assets={}
for a in read(c/'optional-worlds/manifest.json'):
 f=c/'optional-worlds'/a['name']
 assert sha(f)==a['sha256'] and (f.parent/a['license']).is_file()
 assets[f.name]=a
with zipfile.ZipFile(next(c.glob('skimmer*source.zip'))) as z:
 assert read(c/'release-manifest.json')['sourceCommit']==json.loads(z.read('SOURCE_REVISION.json'))['sourceCommit']
 for name,h in packages.items():assert hashlib.sha256(z.read('vendor/'+name)).hexdigest()==h
with zipfile.ZipFile(next(c.glob('skimmer*static.zip'))) as z:
 worlds={f:hashlib.sha256(z.read(f)).hexdigest() for f in z.namelist() if f.startswith('worlds/') and not f.endswith('/')}
 assert len(worlds)>=14
 for name,h in worlds.items():
  if 'assets/' in name: assert Path(name).stem==h
 assert json.loads(z.read('build-info.json'))['sourceCommit']==sv
 assert len(z.namelist())==126
for f in c.glob('*.zip'):
 if f.name=='acceptance-playability.zip':continue
 with zipfile.ZipFile(f) as z:
    assert z.testzip()==None,f.name
    if f.name.startswith('Morphogenesis-'):
       for n in z.namelist():assert not n.startswith('/') and '..' not in Path(n).parts and hashlib.sha256(z.read(n)).hexdigest()==sha(c/n),(f,n)
    print(f.name,len(z.namelist()))
skip={'acceptance-playability.zip','SHA256SUMS-ALL.txt','candidate-manifest.json','SHA256SUMS-DELIVERY.txt','施工与发行报告.md'}
def files():return sorted(f for f in c.rglob('*') if f.is_file() and f.relative_to(c).as_posix() not in skip and not f.is_relative_to(c/'acceptance'))
rows=[dict(path=f.relative_to(c).as_posix(),bytes=f.stat().st_size,sha256=sha(f)) for f in files()]
manifest=dict(edition='Morphogenesis Phase III',release='local RC only',stableAuthorized=False,
 commits={'Skimmer-Scraper':{'version':'0.14.0-rc.2','sha':sv,'pr':121},'V2Wpro':{'version':'0.7.0-rc.2','sha':vv,'pr':18,'package':'v2w-stream-0.7.0-rc.2.tgz'},'Jielliuq':{'version':'0.6.0-rc.1','sha':jv,'pr':10,'reused':True,'package':'jielliuq-0.6.0-rc.1.tgz'}},
 gameSources={'rc1':'c6a0d70b62e172e5d0e41104fd00014853b23d2c','rc2-before-crossing-fix':'307aaefcffe50ea9dafee32401c8d3b1e7ae0456','rc2-final':sv},
 web=release,windows=win,allVendoredPackages=packages,optionalPartners=assets,licensedDistrictAssets=worlds,
 scope='All listed paths are relative to the candidate root. The evidence archive and signed-off human feedback are outside this inventory. No human ratings have been supplied.',
 files=rows)
dump(c/'candidate-manifest.json',manifest)
checks=''.join(row['sha256']+'  '+row['path']+'\n' for row in rows)+sha(c/'candidate-manifest.json')+'  candidate-manifest.json\n'
(c/'SHA256SUMS-ALL.txt').write_bytes(checks.encode('utf8'))
for f in ['candidate-manifest.json','SHA256SUMS-ALL.txt']:(p/f).write_bytes((c/f).read_bytes())
print(len(rows),'verified delivery files',len(worlds),'district assets')
