"""Add the deployment receipt only after comparing the public inventory to the CI build."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess as sp
import zipfile

def read(path):
    return json.loads(Path(path).read_bytes())

def put(path, obj):
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False)+'\n')

def digest(path):
    with path.open('rb') as src:
        return hashlib.file_digest(src,'sha256').hexdigest()

cfg = read('.delivery/stage.json')
call = read('.delivery/site.json')
stage = Path('stage/release')
report_path = next(stage.glob('v0.*.json'))
report = read(report_path)
manifest_path = stage / 'release-manifest.json'
manifest = read(manifest_path)
live = Path('live')
proof = read(live / 'live-proof.json')
site = report['web']
assert proof['workflow']['id'] == call['pages']
assert site == proof['build'] == read(live / 'browser/report.json')['site']
assert site['sourceCommit'] == cfg['sha'] == call['sha']
file = next(stage.glob('*-static.zip'))
with zipfile.ZipFile(file) as archive:
    files = {path: hashlib.sha256(archive.read(path)).hexdigest()
             for path in sorted(archive.namelist()) if not path.endswith('/')}
assert files == proof['files'] == {f: r['sha256'] for f,r in proof['servedFiles'].items()}
tree = hashlib.sha256(json.dumps(files, separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
report['deployment'] = dict(url=proof['url'], workflow=proof['workflow'], verifiedFiles=len(files), treeSha256=tree)
report['lifecycleRun'] = 'https://github.com/styayur/Skimmer-Scraper/actions/runs/'+str(cfg['lifecycle'])
report['flightEvidenceRuns'] = cfg['flights']
report['releaseFlightSamples'] = read(live / 'browser/report.json')['logs']
put(live / 'web-inventory.json',dict(files=files, treeSha256=tree, source=cfg['sha']))
visual = stage / 'visual-comparison.jpg'
shutil.copyfile(live / visual.name, visual)
report['visualComparisonSha256'] = digest(visual)
put(report_path, report)
output = stage / ('skimmer-scraper-v'+site['version']+'-verification.zip')
with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED) as z:
    for f in ('build-info.json','LICENSE','CREDITS.md','licenses/PROJECT-MIT-v0.2.0.txt'):
        z.write(Path('stage/web')/f,f)
    z.write(live / 'web-inventory.json','web-inventory.json')
    for f in ('public-files.json','live-proof.json'):
        z.write(live / f,'live/'+f)
    for path in sorted((live / 'browser').iterdir()):
        z.write(path,path.as_posix())
    for f in ('stage.json','site.json','live.mjs','finish.py','stage.py'):
        z.write(Path('.delivery')/f,'inspection/'+f)
    z.write('rebuild.json','rebuild.json')
manifest['assets'].append(dict(kind='deployment-evidence',name=output.name,bytes=output.stat().st_size,sha256=digest(output)))
put(manifest_path, manifest)
checks = [a['name'] for a in manifest['assets']]+[report_path.name,manifest_path.name,visual.name]
assert len(checks)==9 and set(checks) | {'SHA256SUMS.txt'} == {p.name for p in stage.iterdir()}
(stage/'SHA256SUMS.txt').write_text(''.join(digest(stage/name)+'  '+name+'\n' for name in sorted(checks)))
sp.run(['python','game/scripts/verify-release-package.py',str(stage),'--published'],check=True)
