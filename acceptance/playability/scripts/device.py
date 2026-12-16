from pathlib import Path
import json,itertools,statistics,re
R=Path(__file__).resolve().parent
def read(p): return json.loads(p.read_text('utf-8-sig'))
def mb(o):return {k:round(o[k]/1048576,2) for k in ('summedWorkingSetBytes','gpuProcessDedicatedBytes','gpuProcessSharedBytes') if o.get(k) is not None}
for stage in sorted((R/'hardware').iterdir()):
    name=stage.name
    summary={'gpu':read(stage/'gpu.json'),'foreground':{},'runs':{}}
    for p in stage.glob('os-*.json'):
        h=read(p)
        if len(h)==0: continue
        on=sum(f['foregroundKnown'] and f['foregroundWindow'] and f['foregroundProcess'] and f['visible'] and not f['minimized'] for f in h)
        summary['foreground'][p.stem[3:]]=dict(start=h[0]['utc'],end=h[-1]['utc'],n=len(h),foreground=on,complete=on==len(h))
    for p in sorted(stage.glob('*/result.json')):
        k=p.parent.name;r=read(p)
        pair=k.startswith('final-')
        tracker='sakura' if pair and 'sakura' in k else ('reverse' if 'reverse' in summary['foreground'] else 'legacy') if pair else k
        if r['status']!='MEASURED':
            print(name,k,r['status'],r.get('error','')[:120])
            summary['runs'][k]={'status':r['status'],'error':r.get('error','')[:180]}
            continue
        s=read(p.parent/'samples.json');a=r['identity'];rows=s['samples']
        spans=s['frames']; raw=[v-u for u,v in itertools.pairwise(s['callbacks'])]
        gpu=[d['render']['gpuMs'] for d in rows if d['render'].get('gpuMs')]
        valid=summary['foreground'].get(tracker,{}).get('complete',False)
        assert len(spans)==r['performance']['frames'] and abs(r['performance']['meanFps']-1000*len(spans)/sum(spans))<1e-6
        assert a['build']['sourceCommit']==r['sha'] and not a['build']['dirty']
        assert '780M' in a['gpu'] and 'D3D11' in a['gpu'] and a['buffer']==[1920,1080] and a['dpr']==1 and all(d['glBuffer']==[1920,1080] for d in rows)
        assert not r['consoleErrors'] and not r['externalRequests']
        streams=[d['streaming'] for d in rows if d['streaming']]
        peak=lambda l:max([d[l] for d in streams if d.get(l)!=None],default=None)
        out=dict(status='MEASURED' if valid else 'UNQUALIFIED_FOREGROUND',os=tracker,sha=r['sha'],query=r['query'],seconds=r['seconds'],browser=r['browserVersion'],**r['performance'],
        over50=sum(v>50 for v in spans),over100=sum(v>100 for v in spans),maxMs=max(spans),rawMaxMs=max(raw),rawOver500=sum(v>=500 for v in raw),placements=len(s['placements']),
        gpuMsMedian=statistics.median(gpu) if gpu else None,activationP95Peak=peak('activationP95Ms'),generationP95Peak=peak('generationP95Ms'),
        chunks=peak('loadedChunks'),retired=peak('retiredTotal'),memoryBeforeMiB=mb(r.get('memoryBefore',{})),memoryAfterMiB=mb(r.get('memoryAfter',{})),
        music=r['end']['music']['playing'],companions=len(r['end']['companions']),impacts=rows[-1]['shieldImpacts'],cooldownCycles=r.get('lifecycle',{}).get('cycles',0))
        summary['runs'][k]=out
        print(name,k,'FG' if valid else '---','%.2f %.2f %.2f >50:%d >100:%d max:%.1f raw:%.1f'%(out['meanFps'],out['p95Ms'],out['p99Ms'],out['over50'],out['over100'],out['maxMs'],out['rawMaxMs']))
    (R/(name+'-device.json')).write_text(json.dumps(summary,indent=2)+'\n',encoding='utf8')
