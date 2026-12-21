"""Production evidence must describe the exact source, runtime and route."""
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts'))
from stream_evidence import route_summary, verify_build


class StreamEvidence(unittest.TestCase):
    def setUp(self):
        self.site = dict(version='0.18.0', dirty=False, provider='v2w-stream/0.9.1',
                         streamEngine='jielliuq/0.7.0', streamPrefix='v2w091-')

    def test_rejects_review_dirty_or_different_provider(self):
        verify_build(self.site)
        for change in [dict(dirty=True), dict(experiment='convergence'), dict(provider='v2w-stream/0.10.0-beta.1'),
                       dict(streamEngine='jielliuq/0.6.0'), dict(streamPrefix='')]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                verify_build({**self.site, **change})

    def test_rejects_incomplete_collision_coverage_and_wrong_engine(self):
        rows = [dict(mode='running', coverageComplete=True, buffering=False, impacts=0, activeChunks=35, bvhCount=35,
                     engine=self.site['streamEngine'], t=i, generatedTotal=85, retiredTotal=50, phase='FLIGHT') for i in range(15)]
        rows[12]['phase'] = 'DETACHING'
        record = dict(build=self.site, rows=rows, errors=[], seed='8131', world='estuary', contact=10001,
                      released=12, misses=0)
        record['pass'] = True
        video = bytes.fromhex('1a45dfa3')
        self.assertEqual(route_summary('contact', record, video, self.site)['peakChunks'], 35)
        for change in [dict(buffering=True), dict(coverageComplete=False), dict(bvhCount=34), dict(impacts=1),
                       dict(activeChunks=42, bvhCount=42), dict(engine='legacy'), dict(t=-1)]:
            trial = rows.copy()
            trial[9] = {**trial[9], **change}
            with self.subTest(change=change), self.assertRaises(ValueError):
                route_summary('contact', {**record, 'rows': trial}, video, self.site)
