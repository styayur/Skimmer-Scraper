from pathlib import Path
import hashlib, io, json, zipfile, subprocess
p=Path(__file__).resolve().parent
ident=json.loads((p/'windows-source.json').read_text('utf-8-sig'))
art=p/'migration';art.mkdir(exist_ok=True)
run=49735604227
def get(res):return subprocess.check_output(['gh','api','repos/styayur/Skimmer-Scraper/actions/'+res])
data=json.loads(get('runs/'+str(run)+'/artifacts'))['artifacts']
records=[]
for v in sorted(data,key=lambda v:v['name']):
 if not v['name'].startswith('lifecycle-'):continue
 f=art/(str(v['id'])+'.zip')
 if not f.exists():f.write_bytes(get('artifacts/'+str(v['id'])+'/zip'))
 assert v['digest']=='sha256:'+hashlib.sha256(f.read_bytes()).hexdigest()
 with zipfile.ZipFile(f) as z:
    files=z.namelist()
    receipt=[json.loads(z.read(a)) for a in files if a.endswith('.json')]
    d,=[a for a in receipt if 'stages' in a]
    assert [r['step'] for r in d['stages']]==['original','upgrade','rollback','reupgrade']
    print(d['from'],d['target'],d['rollback'],d['scope'],d['passed'])
    assert d['passed'] is True and d['scope']=='preview-rehearsal-only' and d['target']=='0.14.0-rc.2' and d['rollback']=='0.13.0'
    assert str(d['run'])==str(run) and d['harness']=='025aff087943cc1e325d3a925e7327fb443ee65c'
    out={k:d[k] for k in ['from','target','rollback','scope','passed','harness','run','attempt']}
    out.update(artifact=v['id'],sha256=v['digest'].split(':')[1],steps=[])
    for row in d['stages']:
        o={k:v for k,v in row.items() if isinstance(v,(bool,int)) or (isinstance(v,str) and (k in ['step','version','source'] or len(v)==64))}
        o['install']={k:v for k,v in row['install'].items() if k!='installLocation'}
        assert row['install']['exitCode']==0 and row['install']['displayVersion']==row['version']
        out['steps'].append(o)
        if row.get('version')==d['target']:
            assert ident['installer'] in str(row).lower() and ident['exe'] in str(row).lower()
    records.append(out)
assert len(records)==7 and len({o['from'] for o in records})==7
(p/'migration.json').write_text(json.dumps(records,indent=2)+'\n')
print(len(records))
