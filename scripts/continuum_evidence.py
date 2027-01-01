"""Check the installed game, three crossings, director switches and a reopened copy."""
from math import isfinite
import re


COAST = dict(prefix='v2w015-', provider='v2w-stream/0.15.0', engine='jielliuq/0.12.0')
ROUTES = (('shipyard', 8131), ('strait', 8207), ('highport', 334458))


def require(ok, field):
    if not ok:
        raise ValueError('Invalid Continuum evidence: ' + field)


def integer(value):
    return type(value) is int


def finite(value):
    return type(value) in (int, float) and isfinite(value)


def verify_continuum(recorded, runtime):
    try:
        _verify(recorded, runtime)
    except (TypeError, AttributeError, KeyError, IndexError, OverflowError) as cause:
        raise ValueError('Malformed Continuum evidence') from cause


def _verify(recorded, runtime):
    app = runtime['app']
    require(app['version'] == '0.23.0' and app['dirty'] is False and 'experiment' not in app
            and app['continuum'] == COAST and re.fullmatch('[a-f0-9]{40}', app['sourceCommit'])
            and runtime['origin'] in ('http://tauri.localhost', 'https://tauri.localhost')
            and runtime['renderer'] and recorded['runtime'] == runtime and recorded['errors'] == [], 'runtime')
    routes, memory = recorded['routes'], recorded['memory']
    require(len(routes) == 3 and len(memory) == 4, 'route count')
    for index, (name, seed) in enumerate(ROUTES):
        r, saved = routes[index], memory[index]
        require(r['theme'] == COAST['prefix'] + name and r['seed'] == seed and r['mode'] == 'running'
                and r['engine'] == r['step'] == COAST['engine'] and r['coverageComplete'] is True and r['buffering'] is False
                and finite(r['time']) and r['time'] >= 1.5 and integer(r['tick']) and r['tick'] >= 180
                and integer(r['active']) and integer(r['trees']) and 0 < r['active'] == r['trees'] <= 41
                and r['decks'] == 6 and r['freighters'] == 3 and integer(r['impacts']) and r['impacts'] == 0
                and integer(r['gates']) and integer(r['passed']) and 1 <= r['gates'] == r['passed'] <= 16
                and integer(r['fingerprint']), 'flight ' + name)
        require(finite(r['emphasis']) and r['emphasis'] == (1 if index else .45)
                and r['scene'] in ('ridge', 'water', 'harbour', 'estuary')
                and finite(r['openness']) and 0 <= r['openness'] <= 1
                and integer(r['visits']) and r['visits'] > 0, 'director ' + name)
        require(saved['theme'] == name and saved['seed'] == seed and saved['brushes'] == 2
                and integer(saved['tick']) and saved['tick'] >= r['tick']
                and integer(saved['visits']) and r['visits'] <= saved['visits'] <= 256
                and integer(saved['passed']) and r['passed'] <= saved['passed'] <= 16
                and integer(saved['flights']) and 0 < saved['flights'] <= 72, 'memory ' + name)
    first, off, on = routes[0], recorded['off'], recorded['on']
    require(integer(off['tick']) and integer(on['tick'])
            and first['tick'] < off['tick'] < on['tick'] <= memory[0]['tick'], 'director sequence')
    for row, level in ((off, 0), (on, 1)):
        require(row['visible'] is bool(level) and finite(row['emphasis']) and row['emphasis'] == level
                and finite(row['reveal']) and -.4 <= row['reveal'] <= 1 and (level or row['reveal'] == 0)
                and integer(row['impacts']) and row['impacts'] == 0 and row['fingerprint'] == first['fingerprint'],
                'director switch')
    copy, resumed, source = memory[-1], recorded['resume'], routes[-1]
    require(copy == dict(memory[-2], brushes=3) and resumed['theme'] == source['theme']
            and resumed['seed'] == source['seed'] and resumed['engine'] == COAST['engine']
            and integer(resumed['fingerprint']) and resumed['fingerprint'] != source['fingerprint']
            and finite(resumed['emphasis']) and resumed['emphasis'] == 1
            and integer(resumed['visits']) and copy['visits'] <= resumed['visits'] <= 256
            and integer(resumed['impacts']) and resumed['impacts'] == 0, 'reopened map')


if __name__ == '__main__':
    from pathlib import Path
    import json
    import sys
    output = Path(sys.argv[1])
    installed = json.loads((output / 'desktop-smoke.json').read_text(encoding='utf-8'))
    record = json.loads((output / 'continuum-webview2.json').read_text(encoding='utf-8'))
    verify_continuum(record, installed['runtime'])
