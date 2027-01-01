from pathlib import Path
import sys
import unittest
from copy import deepcopy
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts'))
from continuum_evidence import verify_continuum


class InstalledCoasts(unittest.TestCase):
    def setUp(self):
        engine = 'jielliuq/0.12.0'
        provider = dict(prefix='v2w015-', provider='v2w-stream/0.15.0', engine=engine)
        self.runtime = dict(origin='http://tauri.localhost', renderer='WebView2',
                            app=dict(version='0.23.0', dirty=False, sourceCommit='a'*40, continuum=provider))
        routes, memory = [], []
        for i, (name, seed) in enumerate((('shipyard', 8131), ('strait', 8207), ('highport', 334458))):
            routes.append(dict(theme='v2w015-'+name, seed=seed, mode='running', engine=engine, step=engine,
                               coverageComplete=True, buffering=False, time=2.1, tick=252, active=30, trees=30,
                               decks=6, freighters=3, impacts=0, gates=1, passed=1, fingerprint=i+1,
                               emphasis=1 if i else .45, scene='water', openness=.67, visits=1))
            memory.append(dict(theme=name, seed=seed, brushes=2, flights=1, visits=2, tick=430, passed=1))
        off = dict(tick=260, emphasis=0, reveal=0, visible=False, impacts=0, fingerprint=1)
        on = dict(off, tick=350, emphasis=1, visible=True, reveal=.32)
        memory.append(dict(memory[-1], brushes=3))
        resume = dict(theme='v2w015-highport', seed=334458, engine=engine, fingerprint=4, emphasis=1, visits=2, impacts=0)
        self.report = dict(runtime=self.runtime, errors=[], routes=routes, memory=memory, off=off, on=on, resume=resume)

    def test_requires_all_three_crossings_on_the_installed_runtime(self):
        verify_continuum(self.report, self.runtime)
        for change in [dict(origin='http://localhost'), dict(renderer='other'),
                       dict(app=dict(self.runtime['app'], dirty=True)),
                       dict(app=dict(self.runtime['app'], continuum={}))]:
            runtime = dict(self.runtime, **change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                verify_continuum(dict(self.report, runtime=runtime) if 'renderer' not in change else self.report, runtime)
        for change in [dict(errors=['error']), dict(routes=self.report['routes'][:2]), dict(memory=[]), dict(on=None)]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                verify_continuum(dict(self.report, **change), self.runtime)

    def test_rejects_swapped_routes_frozen_director_and_new_map_without_history(self):
        for target, changes in {
            'routes': [dict(engine='jielliuq/0.11.0'), dict(seed=8131), dict(trees=0), dict(buffering=True),
                       dict(coverageComplete=False), dict(openness=float('nan')), dict(scene=''), dict(emphasis=True),
                       dict(gates=True), dict(passed=0), dict(impacts=1), dict(freighters=0), dict(tick=1)],
            'off': [dict(emphasis=1), dict(visible=True), dict(reveal=.1)],
            'on': [dict(fingerprint=2), dict(tick=259), dict(visible=False)],
            'memory': [dict(brushes=2), dict(tick=0), dict(flights=0), dict(seed=8131)],
            'resume': [dict(fingerprint=3), dict(seed=8131), dict(impacts=1), dict(visits=1)],
        }.items():
            for change in changes:
                report = deepcopy(self.report)
                value = report[target]
                (value[-1] if isinstance(value, list) else value).update(change)
                with self.subTest(target=target, change=change), self.assertRaises(ValueError):
                    verify_continuum(report, self.runtime)
