from pathlib import Path
import json,base64,zipfile,subprocess,hashlib,shutil,sys
p=Path(__file__).resolve().parent
cache=Path(sys.argv[1])
local=p/'rebuild/cache'
src=p/'rebuild/source'
src.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(next((p/'candidate').glob('skimmer*source*'))) as z:z.extractall(src)
# Reproduce the Windows text checkout used by this exact build.
eol=['src/voice/micWorklet.js', 'index.html', 'CREDITS.md', 'LICENSE', 'licenses/APACHE-2.0.txt', 'licenses/BASIS-UNIVERSAL-NOTICE.txt', 'licenses/CMU-ARCTIC-SLT.txt', 'licenses/HUGGINGFACE-JINJA-MIT.txt', 'licenses/KTX-PARSE-LICENSE.txt', 'licenses/MESHOPTIMIZER-MIT.txt', 'licenses/MZK-MIT.txt', 'licenses/ONNX-RUNTIME-MIT.txt', 'licenses/ONNX-RUNTIME-THIRD-PARTY.txt', 'licenses/PINYIN-PRO-MIT.txt', 'licenses/PROJECT-MIT-v0.2.0.txt', 'licenses/Spark-MIT.txt', 'licenses/THIRD-PARTY-NOTICES.txt', 'licenses/V2Wpro-kinetic-MIT.txt', 'licenses/V2Wpro-MIT.txt', 'licenses/ZSTDDEC-LICENSE.txt', 'public/_headers', 'public/contracts/jielliuq-surface-flow.json', 'public/realms/dragonspine/web/world-pack.json', 'public/favicon.svg']
checkout='from pathlib import Path\nfor name in '+repr(eol)+':\n    f=Path(name)\n    f.write_bytes(f.read_bytes().replace(b"\\r\\n",b"\\n").replace(b"\\n",b"\\r\\n"))\n'
subprocess.run([sys.executable,'-c',checkout],cwd=src,check=True)
items=json.loads((src/'package-lock.json').read_text('utf8'))['packages']
files={}
for k,v in items.items():
 if not k or v.get('resolved','').startswith('file:') or not v.get('integrity'):continue
 algo,d=v['integrity'].split('-',1);d=base64.b64decode(d).hex()
 rel=Path('_cacache/content-v2')/algo/d[:2]/d[2:4]/d[4:]
 f=cache/rel
 if not f.exists():
  assert v.get('optional') and (('win32' not in v.get('os',['win32'])) or 'x64' not in v.get('cpu',['x64']) or k.endswith('fsevents')),k
  continue
 data=f.read_bytes()
 assert hashlib.new(algo,data).hexdigest()==d
 files[rel]=data
 (local/rel).parent.mkdir(parents=True,exist_ok=True)
 (local/rel).write_bytes(data)
print('verified cache entries',len(files),flush=True)
npm=shutil.which('npm.cmd')
subprocess.run([npm,'ci','--offline','--cache',str(local),'--no-audit','--no-fund'],cwd=src,check=True)
subprocess.run([npm,'run','build','--offline','--cache',str(local)],cwd=src,check=True)
with zipfile.ZipFile(next((p/'candidate').glob('skimmer*static*'))) as z:
 diffs=[n for n in z.namelist() if not n.endswith('/') and z.read(n)!=(src/'dist'/n).read_bytes()]
 print('compared',len(z.namelist()),'different',diffs)
 assert not diffs
instructions="""Skimmer 0.14.0-rc.2 · Web 离线构建，Windows x64
需要本机安装 Node 24 和 npm 11。复核使用 Node 24.24.0、npm 11.21.3。
将同版 skimmer-scraper-v0.14.0-rc.2-source.zip 解压到 source，把本包解压到与 source 同级的目录。使用 PowerShell 进入 source，执行
# 仅在解压出的源码副本内执行。把 24 个作为资源直接使用的文本按本次 Windows 工作树还原为 CRLF。
python ../checkout-windows.py
npm ci --offline --cache ../cache --no-audit --no-fund
npm run build --offline --cache ../cache
检查 dist/build-info.json 与原静态包，入口 dist/index.html 需要用本地 HTTP 服务打开。
这里只含本机目标平台锁定的 npm 内容，逐个按 package-lock.json 的 integrity 校验。没有私人配置、令牌和缓存索引。未包含 Rust、MSVC 或 Windows 安装器工具链。"""
with zipfile.ZipFile(p/'candidate/Web-build-cache-win-x64.zip','w',compression=zipfile.ZIP_STORED) as z:
 for rel,b in files.items():z.writestr('cache/'+rel.as_posix(),b)
 z.writestr('checkout-windows.py',checkout)
 z.writestr('README.zh-CN.txt',instructions)
