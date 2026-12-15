"""Recalculate measurements. This checks these files only and never certifies a release."""
import gzip
import json
import math
from pathlib import Path

root = Path(__file__).resolve().parent
game = 'c6a0d70b62e172e5d0e41104fd00014853b23d2c'
previous = '29cc15aa3cadc651045c025214e22b9a654a07c3'
stable = 'a05b8f24cf75f668ab3f5bcc5d53cff20bbedd67'


def read(name):
    path = root / name
    data = path.read_bytes()
    return json.loads((gzip.decompress(data) if path.suffix == '.gz' else data).decode('utf-8-sig'))


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def verify_motion():
    probes = read('motion-5100.json.gz')
    require(probes['commit'] == game, 'probe build')
    require(len(probes['seeds']) == len(set(probes['seeds'])) == 170, 'seed count')
    require({16838, 80190, 507816} <= set(probes['seeds']), 'regression seeds')
    require(all(r['pass'] and not r['blocked'] and r['margin'] > 0 for r in probes['rows']), 'motion probe')
    for theme in ['celestial-archipelago', 'silk-expanse', 'luminous-subterra']:
        group = [r for r in probes['rows'] if r['theme'] == theme]
        require(len(group) == 1700, theme)
        cases = {(k, v, 0) for k in ('classic','precision') for v in (34,66,102,116)}
        cases.update({('precision',66,-1),('precision',66,1)})
        for seed in probes['seeds']:
            require(cases == {(r['profile'],r['speed'],r['side']) for r in group if r['seed'] == seed}, (theme, seed))
    visits = 0
    for name in ('controlled6', 'east6', 'north6'):
        r = read(name+'.json.gz')
        require(r['build']['sourceCommit'] == game and not r['build']['dirty'] and not r['errors'], name)
        require(len(r['runs']) == 3, name)
        for run in r['runs']:
            visits += len(run['revisit']['checked'])
            require(run['revisit']['checked'] and not run['revisit']['different'], 'revisit '+name)
            stream = [t['stream'] for t in run['trace'] if t.get('stream')]
            require(max(t['maxLoadedChunks'] for t in stream) <= 41, 'resident chunks')
            require(max(t['bvhCount'] for t in stream) <= 36, 'BVH count')
            if name == 'controlled6':
                last = run['trace'][-1]
                require(last['tick'] >= 36000 and stream[-1]['rebaseCount'] >= 2, 'journey')
                require(not last['impacts'] and not any(w[1] for w in last['wings']), 'controlled route')
    require(visits == 90, 'revisit total')
    print('5100 probes, 9 journeys, 90 regenerated tile comparisons')
    main = read('panel.json.gz')
    require(main['build']['sourceCommit'] == game and not main['errors'] and len(main['runs']) == 9, 'panel')
    for run in main['runs']:
        require({f['view'] for f in run['frames']} == {'chase','cockpit','panorama','wing'}, run['id'])
    partners = read('partner.json.gz')
    require(partners['build']['sourceCommit'] == game and len(partners['runs']) == 4, 'catalog')
    for row in partners['runs']:
        require(not row['errors'] and all(f['id'] == row['hash'] and f['mode'] == 'running' for f in row['frames']), 'catalog bytes')
    print('9 built-in scenarios, 4 cameras and 4 imported worlds')


def record(name, folder='hardware'):
    r = read(f'{folder}/{name}/result.json.gz')
    sample = read(f'{folder}/{name}/samples.json.gz')
    require(r['status'] == 'MEASURED' and not r['consoleErrors'] and not r['externalRequests'], name)
    expected = stable if name.endswith('-stable') else (previous if folder in ('previous','attempts/previous') else ('288af9e231c0ee920affed94e190a123352479df' if folder in ('attempts/pr','attempts/native') or (folder == 'attempts/repeat' and name.startswith('wv2-')) else game))
    identity = r['identity']
    require(identity['build']['sourceCommit'] == expected == r['sha'] and not identity['build']['dirty'], name+' provenance')
    require('780M' in identity['gpu'] and identity['dpr'] == 1 and all(s['glBuffer'] == [1920,1080] for s in sample['samples']), name)
    require(len([c for c in r['start']['companions'] if c['deployed']]) == 3, name+' companions')
    resets = {s['elapsedMs'] for s in sample['placements']}
    last = None
    frames = []
    for now in sample['callbacks']:
        if now in resets:
            last = None
            continue
        if last is not None:
            frames.append(now-last)
        last = now
    require(len(frames) == len(sample['frames']) and all(abs(a-b)<1e-6 for a,b in zip(frames,sample['frames'])), name+' raw callbacks')
    stats = r['performance']
    require(stats['frames'] == len(frames), name+' count')
    fps = len(frames) * 1000 / sum(frames)
    require(abs(stats['meanFps'] - fps) < 1e-6, name+' rate')
    ordered = sorted(frames)
    for percentile in (50,95,99):
        actual = ordered[math.ceil(len(ordered)*percentile/100)-1]
        require(abs(stats[f'p{percentile}Ms']-actual)<1e-6,name+' percentile')
    return stats


def pairs():
    for label, order, folder in [('morph-sakura', (1,2), 'previous'), ('morph-sakura', (4,3), 'previous'),
                                 ('near-sakura', (1,2), 'hardware'), ('near-sakura', (4,3), 'hardware'),
                                 ('morph-dragonspine', (1,2), 'hardware'), ('morph-worldforge',(2,1),'hardware')]:
        a,b = order
        old = record(f'final-{label}-{a}-stable',folder)
        new = record(f'final-{label}-{b}-candidate',folder)
        fps = new['meanFps']/old['meanFps']-1
        tail = new['p95Ms']/old['p95Ms']-1
        ok = fps >= -.05 and tail <= .10
        print(f'{folder} {label} {order} mean {fps:+.2%}, p95 {tail:+.2%}, pass {ok}')
        if folder == 'hardware':
            require(ok, label+' time budget')


def device():
    items = read('device-attempts.json')
    for item in ('core-mesh','core-hybrid','celestial-archipelago','silk-expanse','luminous-subterra','wv2-mesh','wv2-hybrid'):
        require(item in items, item)
        for series, data in items[item].items():
            folder = 'attempts/'+series
            if data['status'] != 'MEASURED':
                print(folder, item, data['status'])
                continue
            x = record(item, folder)
            expected = data.get('os')
            owned = 0
            count = 0
            if expected:
                points = read(f'{folder}/{item}/window.json.gz')
                count = len(points)
                owned = sum(s['foregroundWindow'] and s['foregroundProcess'] and s['visible'] and not s['minimized'] for s in points)
                require((count,owned) == (expected['n'],expected['owned']), folder+' observation')
            timing = x['meanFps']>=55 and x['p95Ms']<=33.33
            print(folder,item,'%.2f %.2f'%(x['meanFps'], x['p95Ms']), 'foreground', owned, '/', count, 'time budget', timing)
            if item=='core-hybrid':
                log = read(f'{folder}/{item}/result.json.gz')['lifecycle']
                require(log['cycles']==12 and log['released']['bvhAfter']==log['released']['rootChildrenAfter']==0,'retirement')
                cycles = read(f'{folder}/{item}/skyline-cycles.json.gz')
                require(len(cycles)==24 and len({row['fingerprint'] for row in cycles})==1, 'skyline fingerprint')
    for path in (root/'hardware').glob('os-*.json.gz'):
        samples=read(path.relative_to(root))
        count=sum(s['foregroundWindow'] and s['foregroundProcess'] and s['visible'] and not s['minimized'] for s in samples)
        print(path.name,count,'/',len(samples))
    print('Integrity check only. Human and physical controller qualification are separate and remain unexecuted.')


if __name__ == '__main__':
    verify_motion()
    pairs()
    device()
