from pathlib import Path
import hashlib,zipfile,sys
P=Path(__file__).resolve().parent
c=P/'RC3'
def package(name,files):
 out=c/('Interworld-'+name+'.zip')
 with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_STORED) as z:
  for f in files:
   z.write(f,f.relative_to(c).as_posix())
 with zipfile.ZipFile(out) as z:
  assert not z.testzip()
  with out.open('rb') as fp:
   print(out.name,len(z.namelist()),hashlib.file_digest(fp,'sha256').hexdigest())
if 'web' in sys.argv:
 cmd=c/'Play-Web.cmd'
 cmd.write_bytes(cmd.read_text(encoding='ascii').replace('\n','\r\n').encode('ascii'))
 package('Web-offline',[cmd,c/'run-web.py',*c.glob('skimmer*static.zip'),c/'立即体验.md',c/'真人试飞.md'])
if 'gallery' in sys.argv:
 package('gallery',[c/'gallery.html',*sorted((c/'media').glob('*')),c/'真人试飞.md',c/'立即体验.md'])
