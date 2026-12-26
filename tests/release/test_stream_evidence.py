"""Production evidence must describe the exact source, runtime and route."""
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts'))
from stream_evidence import decode, route_summary, validate_motion, verify_build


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
        with self.assertRaises(ValueError):
            decode(bytes.fromhex('1a45dfa3'), 150)
        with self.assertRaises(ValueError):
            route_summary('contact', b'{}', b'', dict(self.site, sourceCommit='a'*40), {})
        rows = [dict(mode='running', coverageComplete=True, buffering=False, impacts=0, activeChunks=35, bvhCount=35,
                     engine=self.site['streamEngine'], t=i/10, generatedTotal=85, retiredTotal=50, phase='GLIDING',
                     rebaseCount=0, p=dict(x=0, y=5, z=-i*10), contact=min(i*10,10000)) for i in range(1003)]
        rows[-2]['phase'] = 'DETACHING'
        rows[-1]['phase'] = 'FLIGHT'
        record = dict(build=self.site, rows=rows, entry=rows[0], errors=[], seed='8131', world='estuary',
                      contact=10000, released=100, misses=0)
        record['pass'] = True
        self.assertEqual(validate_motion('contact', record, self.site)['peakChunks'], 35)
        for change in [dict(buffering=True), dict(coverageComplete=False), dict(bvhCount=34), dict(impacts=1),
                       dict(activeChunks=42, bvhCount=42), dict(engine='legacy'), dict(t=-1), dict(phase='FLIGHT'), dict(contact=10000)]:
            trial = rows.copy()
            trial[9] = {**trial[9], **change}
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate_motion('contact', {**record, 'rows': trial}, self.site)
