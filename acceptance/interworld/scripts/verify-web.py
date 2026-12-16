"""Read back every resource served from a new extraction of the offline Web archive."""
import hashlib,json,subprocess,sys,tempfile,urllib.request,urllib.parse,zipfile
from pathlib import Path
p=Path(__file__).resolve().parent
arch=p/'RC3/Interworld-Web-offline.zip'
with tempfile.TemporaryDirectory(prefix='Interworld 离线 ',dir=p) as work:
 with zipfile.ZipFile(arch) as pack:
  assert not pack.testzip()
  pack.extractall(work)
 work=Path(work)
 server=subprocess.Popen([sys.executable,'run-web.py','--no-open','--port','0'],cwd=work,stdout=subprocess.PIPE,stderr=subprocess.PIPE,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
 try:
  launch=server.stdout.readline().strip().decode('ascii')
  assert launch.startswith('http://127.0.0.1:') and 'theme=silk-expanse' in launch
  static=next(work.glob('*static.zip'))
  n=0
  with zipfile.ZipFile(static) as z:
   for f in z.namelist():
    if f.endswith('/'):continue
    url=launch if f=='index.html' else urllib.parse.urljoin(launch,urllib.parse.quote(f))
    with urllib.request.urlopen(url,timeout=5) as r:assert r.status==200 and r.read()==z.read(f)
    n+=1
   b=json.loads(z.read('build-info.json'))
   assert b['sourceCommit']=='60bb8a0366fa4685911db4e665a35b777b5b5797' and not b['dirty']
   row=dict(files=n,build=b,archive=hashlib.sha256(arch.read_bytes()).hexdigest(),static=hashlib.sha256(static.read_bytes()).hexdigest())
   print(row)
   (p/'web-check.json').write_text(json.dumps(row,indent=2)+'\n')
 finally:
  server.terminate()
  server.wait(timeout=6)
