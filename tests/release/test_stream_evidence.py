"""Production evidence must describe the exact source, runtime and route."""
from pathlib import Path
import json
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts'))
from stream_evidence import (decode, delivery, route_summary, validate_motion, verify_build,
                             verify_deployment, verify_installed_sample, verify_receipts)


class StreamEvidence(unittest.TestCase):
    def setUp(self):
        self.site = dict(version='0.18.0', dirty=False, provider='v2w-stream/0.9.1',
                         streamEngine='jielliuq/0.7.0', streamPrefix='v2w091-')


    def test_both_tidal_routes_must_use_the_bound_installed_application(self):
        for version in ("0.21.0", "0.21.1"):
            with self.subTest(version=version):
                self.check_tidal_routes(version)

    def check_tidal_routes(self, version):
        from stream_evidence import verify_tidal
        app = dict(self.site, version=version)
        with self.assertRaises(ValueError):
            verify_build(app)
        app["tidal"] = dict(prefix="v2w013-", provider="v2w-stream/0.13.0", engine="jielliuq/0.10.0")
        runtime = dict(app=app)
        routes = [dict(theme="v2w013-" + name, seed=seed, engine="jielliuq/0.10.0", step="jielliuq/0.10.0",
                       active=36, trees=36, coverageComplete=True, buffering=False, mode="running",
                       time=1, decks=3, review="clear") for name, seed in (("snowmelt",8131), ("estuary",8207))]
        smoke = dict(runtime=runtime, routes=routes, errors=[])
        verify_tidal(smoke, runtime)
        for change in [dict(step="jielliuq/0.7.0"), dict(trees=35), dict(coverageComplete=False),
                       dict(review="unknown"), dict(decks=0), dict(seed=8131), dict(time=.5)]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                verify_tidal(dict(smoke, routes=[routes[0],dict(routes[1],**change)]), runtime)
        with self.assertRaises(ValueError):
            verify_tidal(dict(smoke, routes=routes[:1]), runtime)
        with self.assertRaises(ValueError):
            verify_tidal(smoke, dict(runtime, renderer="different"))

    def test_installed_horizons_require_all_three_clear_crossings(self):
        from stream_evidence import verify_horizons
        app = dict(self.site, version="0.22.0",
                   tidal=dict(prefix="v2w013-", provider="v2w-stream/0.13.0", engine="jielliuq/0.10.0"))
        with self.assertRaises(ValueError):
            verify_build(app)
        app["horizons"] = dict(prefix="v2w014-", provider="v2w-stream/0.14.0", engine="jielliuq/0.11.0")
        runtime = dict(app=app, renderer="WebView2")
        routes = [dict(theme="v2w014-" + region, seed=8131, engine="jielliuq/0.11.0", step="jielliuq/0.11.0",
                       active=36, trees=36, coverageComplete=True, buffering=False, mode="running",
                       time=1.5, decks=3, gates=1, impacts=0) for region in ("shipyard", "strait", "highport")]
        smoke = dict(runtime=runtime, routes=routes, errors=[])
        verify_horizons(smoke, runtime)
        for change in [dict(step="jielliuq/0.10.0"), dict(trees=35), dict(coverageComplete=False),
                       dict(buffering=True), dict(decks=0), dict(seed=8207), dict(time=1.4), dict(gates=True),
                       dict(impacts=1), dict(gates=0), dict(theme="v2w014-shipyard")]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                verify_horizons(dict(smoke, routes=[*routes[:2], dict(routes[2], **change)]), runtime)
        with self.assertRaises(ValueError):
            verify_horizons(dict(smoke, routes=routes[:2]), runtime)
        with self.assertRaises(ValueError):
            verify_horizons(smoke, dict(runtime, renderer="different"))

    def test_rejects_review_dirty_or_different_provider(self):
        verify_build(self.site)
        for change in [dict(version='0.21.2'), dict(dirty=True), dict(experiment='convergence'), dict(provider='v2w-stream/0.10.0-beta.1'),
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
        with self.assertRaises(ValueError):
            validate_motion('contact', {**record, 'released': .01}, self.site)
        for change in [dict(buffering=True), dict(coverageComplete=False), dict(bvhCount=34), dict(impacts=1),
                       dict(activeChunks=42, bvhCount=42), dict(engine='legacy'), dict(t=-1), dict(phase='FLIGHT'), dict(contact=10000)]:
            trial = rows.copy()
            trial[9] = {**trial[9], **change}
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate_motion('contact', {**record, 'rows': trial}, self.site)

    def trace(self, shaft=False, frozen=False):
        rows = []
        for i in range(201 if shaft else 101):
            # 100 m/s total horizontal on the two headings. The shaft
            # ascends 400 metres in ten seconds and then descends.
            x = 0 if shaft else 28 * min(i, 60-i)
            z = -2*i if shaft else -96*i
            t = 0 if frozen else i/10 if shaft else i
            y = 100+4*min(i,200-i) if shaft else 100
            rows.append(dict(t=t, x=x, y=y, z=z, rebaseCount=0, mode='running', impacts=0,
                             coverageComplete=True, buffering=False, activeChunks=30, bvhCount=30,
                             engine=self.site['streamEngine'], generatedTotal=45, retiredTotal=15,
                             yaw=-.25 if i<30 else .25, distance=(2 if shaft else 100)*i))
        keys = [dict(k=k,act='down') for k in ['Shift','e','q']]
        return {'build':self.site, 'pass':True, 'seed':'8131', 'rows':rows, 'entry':rows[0], 'keys':keys,
                'errors':[], 'theme':'v2w091-luminous-subterra' if shaft else 'v2w091-estuary', 'shaft':shaft}

    def test_nonzero_motion_requires_time_and_both_headings(self):
        good = self.trace()
        validate_motion('turns', good, self.site)
        for row in good['rows']:
            row.update(x=0, yaw=0, z=-row['distance'])
        with self.assertRaises(ValueError):
            validate_motion('turns', good, self.site)
        frozen = self.trace(frozen=True)
        frozen['rows'] = [dict(frozen['entry'], z=-i, distance=i) for i in range(10001)]
        with self.assertRaises(ValueError):
            validate_motion('turns', frozen, self.site)

    def test_continuum_cannot_mix_generation_or_motion_identities(self):
        app = dict(self.site, version="0.23.0",
                   tidal=dict(prefix="v2w013-", provider="v2w-stream/0.13.0", engine="jielliuq/0.10.0"),
                   horizons=dict(prefix="v2w014-", provider="v2w-stream/0.14.0", engine="jielliuq/0.11.0"),
                   continuum=dict(prefix="v2w015-", provider="v2w-stream/0.15.0", engine="jielliuq/0.12.0"))
        verify_build(app)
        for key in ["tidal", "horizons", "continuum"]:
            for field in app[key]:
                altered = dict(app[key], **{field: "stale"})
                with self.subTest(key=key, field=field), self.assertRaises(ValueError):
                    verify_build({**app, key: altered})

    def test_current_recorder_needs_a_complete_frame_history(self):
        from stream_evidence import recorder_hash, FRAME_RECORDER
        app = dict(self.site, version="0.22.0",
                   tidal=dict(prefix="v2w013-", provider="v2w-stream/0.13.0", engine="jielliuq/0.10.0"),
                   horizons=dict(prefix="v2w014-", provider="v2w-stream/0.14.0", engine="jielliuq/0.11.0"))
        self.assertNotEqual(recorder_hash('shaft', self.site), FRAME_RECORDER)
        self.assertEqual(recorder_hash('shaft', app), FRAME_RECORDER)
        run = dict(self.trace(shaft=True), build=app, renderer='test', reason='landed')
        validate_motion('shaft', run, app)
        for change in [dict(renderer=''), dict(reason='invalid flight'), dict(rows=run['rows'][6:])]:
            with self.subTest(change=list(change)), self.assertRaises(ValueError):
                validate_motion('shaft', {**run, **change}, app)

    def test_shaft_requires_continuous_ascent_and_return(self):
        good = self.trace(shaft=True)
        validate_motion('shaft', good, self.site)
        for row in good['rows']:
            row['y'] = 550 if row['t']==7 else 100
        with self.assertRaises(ValueError):
            validate_motion('shaft', good, self.site)
        frozen = self.trace(shaft=True, frozen=True)
        frozen['rows'] = [dict(frozen['entry'], z=-i/2, distance=i/2, y=550 if i==3 else 100) for i in range(801)]
        with self.assertRaises(ValueError):
            validate_motion('shaft', frozen, self.site)

    def test_delivery_cannot_omit_installer_or_recordings(self):
        assets = [dict(name='release-source.zip'), dict(name='release-static.zip')]
        assets.extend(dict(name=k, kind=k) for k in ['windows-nsis', 'flight-video', 'flight-evidence'])
        delivery(assets, True)
        with self.assertRaises(ValueError):
            delivery(assets, True, deployed=True)
        delivery(assets + [dict(name='verification.zip', kind='deployment-evidence')], True, deployed=True)
        with self.assertRaises(ValueError):
            delivery(assets, False)
        for dropped in assets:
            with self.subTest(dropped=dropped), self.assertRaises(ValueError):
                delivery([a for a in assets if a != dropped], True)

    def test_installer_and_frame_receipts(self):
        from unittest.mock import Mock
        smoke = dict(runtime=dict(renderer='test'), flight=dict(companions=3, chart=True),
                     escapePause=True, fullscreenRoundTrip=True, errors=[], executableSha256='abc')
        files = {'installed/desktop-smoke.json':smoke,
                 'installed/hashes.json':[dict(File='setup.exe',Hash='DEF'), dict(File='skimmer-scraper.exe',Hash='ABC')]}
        report = dict(installed=smoke, web=self.site, installerSha256='def', baseline=dict(commit='old'))
        for group in ['candidate','baseline']:
            items = [dict(world=w, median=15, p95=20, renderer='test', ua='test')
                     for w in ['city','silk-expanse','celestial-archipelago','luminous-subterra']]
            report[group+'Frames'] = items
            build = self.site if group == 'candidate' else dict(sourceCommit='old')
            files['frames/'+group+'.json'] = [dict(x, build=build, ms=[15, 10, 20]) for x in items]
        archive = Mock()
        archive.read.side_effect = lambda n: json.dumps(files[n])
        verify_receipts(archive, report, 'setup.exe', 'def')
        with self.assertRaises(ValueError):
            verify_receipts(archive, report, 'setup.exe', 'new')
        for name in list(files):
            value = files.pop(name)
            with self.subTest(name=name), self.assertRaises(KeyError):
                verify_receipts(archive, report, 'setup.exe', 'def')
            files[name] = value
        files['frames/baseline.json'][0]['ms'] = [100]
        with self.assertRaises(ValueError):
            verify_receipts(archive, report, 'setup.exe', 'def')

    def test_published_archive_requires_live_bytes(self):
        from hashlib import sha256
        from unittest.mock import Mock
        site = Mock()
        site.namelist.return_value = ["index.html"]
        site.read.return_value = b"test"
        digest = sha256(b"test").hexdigest()
        files = {"index.html":digest}
        tree = sha256(json.dumps(files, separators=(",", ":")).encode()).hexdigest()
        inventory = dict(files=files, source="sha", treeSha256=tree)
        workflow = dict(headSha="sha", headBranch="main", event="workflow_dispatch", conclusion="success")
        url = "https://styayur.github.io/Skimmer-Scraper/"
        deployed = dict(workflow=workflow, verifiedFiles=1, url=url, treeSha256=tree)
        report = dict(deployment=deployed, sourceCommit="sha", web=self.site)
        proof = dict(workflow=workflow, url=url, build=self.site, files=files,
                     servedFiles={"index.html":dict(sha256=digest)})
        verify_deployment(report, proof, inventory, site)
        for bad in [dict(servedFiles={}), dict(build={}), dict(files={})]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                verify_deployment(report, {**proof, **bad}, inventory, site)
        site.read.return_value = b"other"
        with self.assertRaises(ValueError):
            verify_deployment(report, proof, inventory, site)

    def test_installed_sample_must_itself_have_running_coverage(self):
        good = dict(mode='running', time=.51, buffering=False, coverageComplete=True, active=37, trees=37,
                    theme='v2w091-estuary', engine='jielliuq/0.7.0', step='jielliuq/0.7.0')
        verify_installed_sample(good)
        for change in [dict(mode='paused'), dict(time=.5), dict(buffering=True), dict(coverageComplete=False),
                       dict(step='legacy'), dict(active=42, trees=42), dict(trees=36)]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                verify_installed_sample({**good, **change})
