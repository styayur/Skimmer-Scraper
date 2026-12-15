"""Verify all web bytes from a freshly extracted user package over loopback."""
from pathlib import Path
from urllib.request import urlopen
from urllib.error import HTTPError
from urllib.parse import quote,urlsplit
import sys,subprocess,hashlib,zipfile,tempfile,json
base=Path(__file__).resolve().parent
target=base/'candidate'
with tempfile.TemporaryDirectory(dir=base) as folder:
 root=Path(folder)
 with zipfile.ZipFile(target/'Morphogenesis-web-offline.zip') as packet:
    assert packet.testzip() is None
    packet.extractall(root)
 static=next(root.glob('*static.zip'))
 tag=json.loads((root/'release-manifest.json').read_text('utf8'))['sourceCommit']
 assert tag=='c6a0d70b62e172e5d0e41104fd00014853b23d2c'
 assert hashlib.sha256(static.read_bytes()).hexdigest()=='2646cb349574ff828050e1101d3f6afde588ddbf3898f010c04db796066e26d4'
 proc=subprocess.Popen([sys.executable,'run-web.py','--no-open','--port','0'],cwd=root,stdout=subprocess.PIPE,text=True)
 try:
    url=proc.stdout.readline().strip()
    baseUrl=url.split('?')[0]
    assert urlsplit(url).hostname=='127.0.0.1'
    with zipfile.ZipFile(static) as package:
        assert urlopen(url,timeout=10).read()==package.read('index.html')
        n=0
        for f in package.namelist():
            if f.endswith('/'):continue
            with urlopen(baseUrl+quote(f),timeout=10) as r:
                assert r.status==200 and r.read()==package.read(f)
                if f.endswith('.js'):assert 'javascript' in r.headers['Content-Type']
                n+=1
    assert n==126
    for rel in ['../run-web.py','%2e%2e%2frun-web.py','run-web.py','package.json']:
        try: urlopen(baseUrl+rel,timeout=5)
        except HTTPError as e:assert e.code==404
        else:raise AssertionError(rel)
    assets=json.loads((root/'optional-worlds/manifest.json').read_text('utf8'))
    for item in assets:
        blob=root/'optional-worlds'/item['name']
        assert blob.stat().st_size==item['size']
        assert hashlib.sha256(blob.read_bytes()).hexdigest()==item['sha256']
        assert (blob.parent/item['license']).exists()
    out=dict(source=tag,verifiedHttpFiles=n,static=static.name,server='127.0.0.1',outsideZipNotServed=True,localGlbs=len(assets))
    (base/'records-c6/portable.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf8')
    print(out)
 finally:
    proc.terminate();proc.wait(timeout=10)
