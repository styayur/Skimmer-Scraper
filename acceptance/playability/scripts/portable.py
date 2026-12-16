from pathlib import Path
import zipfile,hashlib,json
p=Path(__file__).resolve().parent
c=p/'candidate'
assert hashlib.sha256((c/'windows/skimmer-scraper.exe').read_bytes()).hexdigest()==json.loads((p/'windows-source.json').read_text('utf-8-sig'))['exe']
cmd=c/'Play-Windows.cmd'
cmd.write_bytes(cmd.read_text(encoding='ascii').replace('\n','\r\n').encode('ascii'))
out=c/'Morphogenesis-Windows-portable.zip'
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for f in [cmd,c/'真人试飞.md',c/'立即体验.md',*sorted((c/'windows').rglob('*'))]:
    if f.is_file():z.write(f,f.relative_to(c).as_posix())
with zipfile.ZipFile(out) as z:
 assert z.testzip()==None
 assert z.read(cmd.name)==cmd.read_bytes()
 print(out.name,len(z.namelist()),hashlib.sha256(out.read_bytes()).hexdigest())
