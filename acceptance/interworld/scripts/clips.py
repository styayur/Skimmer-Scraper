"""Check the delivered MP4 video stream, decode the audio and preserve real-game recording receipts."""
import json,subprocess,re,hashlib
from pathlib import Path
p=Path(__file__).resolve().parent
media=p/'RC3/media'
clips={}
for clip in sorted(media.glob('*.mp4')):
 r=subprocess.run(['ffmpeg','-nostdin','-hide_banner','-nostats','-xerror','-i',str(clip),'-map','0:a:0','-af','volumedetect','-f','null','-'],stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,check=True).stderr.decode('utf-8','replace')
 assert 'Video: h264' in r and 'Audio: aac' in r
 stamp=re.search(r'Duration: ([\d:.]+)',r)[1]
 width,height=map(int,re.search(r'Video: [^\n]*? (\d{3,4})x(\d{3,4})',r).groups())
 levels={k:float(x) for k,x in re.findall(r'(mean_volume|max_volume): ([-.\d]+) dB',r)}
 assert width>=1280 and height>=540 and levels['max_volume']>-47,(clip,levels)
 with clip.open('rb') as fp: sha=hashlib.file_digest(fp,'sha256').hexdigest()
 out=dict(filename=clip.name,sha256=sha,duration=stamp,codec='H.264 / AAC',dBFS=levels,size=[width,height])
 clips[clip.stem]=out
 print(clip.name,stamp,width,height,levels)
 if clip.stem=='compare':continue
 c=json.loads((p/'capture'/(clip.stem+'.json')).read_text())
 assert not c['errors']
 assert c['build']['sourceCommit']==('8c6444b1e469ec296dc82334b327d63e2b32a764' if clip.stem=='boost2' else '60bb8a0366fa4685911db4e665a35b777b5b5797')
 rows=c['log']
 out.update(build=c['build'],browser=c['browser'],inputFrames=c['frames'],outputFrames=c['encoded'],audioOffsetMs=c['audioOffsetMs'],skies=list(dict.fromkeys(row.get('sky') for row in rows)),end=rows[-1])
 if clip.stem=='drift':
  assert rows[-1]['real']>180 and rows[-1]['hops']==0 and rows[-1]['impact']>=1
 if clip.stem=='song':assert any(row['song'] and row.get('dest')=='verdant-abyss' for row in rows)
 if clip.stem=='route':assert len(out['skies'])==9 and rows[-1]['hops']==9 and rows[-1]['sky']=='city'
assert len(clips)==9
(p/'clips.json').write_text(json.dumps(clips,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
