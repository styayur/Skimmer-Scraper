"""Verify exact release hashes, embedded revision metadata, and archive privacy."""
import hashlib
import json
import os
import pathlib
import sys
import zipfile
from release_identity import same_clean_source
from stream_evidence import CONTINUUM_VERSIONS, HORIZONS_VERSIONS, MISSION_VERSIONS, STREAM_VERSIONS, TIDAL_VERSIONS

folder = pathlib.Path(sys.argv[1]).resolve()
manifest_name = 'release-manifest.json'
manifest = json.loads((folder / manifest_name).read_text(encoding='utf-8'))


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


checksums = {}
for line in (folder / 'SHA256SUMS.txt').read_text(encoding='utf-8').splitlines():
    checksum, name = line.split('  ', 1)
    if pathlib.Path(name).name != name or name in checksums or sha256(folder / name) != checksum:
        raise SystemExit('Release checksum failure')
    checksums[name] = checksum

archive_checksums = {manifest_name, *(asset['name'] for asset in manifest['assets'])}
report_name = f"v{manifest['version']}.json"
visual_name = 'visual-comparison.jpg'
if set(checksums) not in (archive_checksums, archive_checksums | {report_name}, archive_checksums | {report_name, visual_name}):
    raise SystemExit('Release checksum list does not match the manifest')

secrets = [os.environ[name].encode() for name in ('DEEPSEEK_API_KEY', 'OPENAI_API_KEY') if len(os.getenv(name, '')) >= 8]
metadata_names = [manifest_name, 'SHA256SUMS.txt']
if report_name in checksums:
    report = json.loads((folder / report_name).read_bytes())
    if any(report[field] != manifest[field] for field in ('sourceCommit', 'version')):
        raise SystemExit('Acceptance report does not match the release revision')
    metadata_names.append(report_name)
    if visual_name in checksums and checksums[visual_name] != report.get("visualComparisonSha256"):
        raise SystemExit("Visual comparison digest differs from the acceptance report")
if any(secret in (folder / name).read_bytes() for name in metadata_names for secret in secrets):
    raise SystemExit('An operator credential matched release metadata')

if manifest["version"] in STREAM_VERSIONS:
    from stream_evidence import delivery, verify_build, verify_receipts
    deployed = "--published" in sys.argv[2:] or (report_name in checksums and "deployment" in report)
    parts = delivery(manifest["assets"], report_name in checksums, deployed)
    if deployed and visual_name not in checksums:
        raise SystemExit("Missing deployment comparison")
    verify_build(report["web"])
    if report["web"]["version"] != manifest["version"]:
        raise SystemExit("Inconsistent source and package versions")

if 'qualificationStage' in manifest:
    # A fresh download must bind both Windows products to the installer that was actually exercised.
    kinds = {a.get('kind'): a for a in manifest['assets'] if a.get('kind')}
    stage = manifest['qualificationStage']
    expected_kinds = {'windows-nsis', 'windows-portable', 'itch-html5', 'world-pack', 'worldforge-kit',
                      'character-radio', 'qualification'}
    if (stage not in ('rehearsal', 'release') or {report_name, visual_name} - checksums.keys()
            or not expected_kinds.issubset(kinds) or len(set(a['name'] for a in manifest['assets'])) != len(manifest['assets'])):
        raise SystemExit('Missing dated qualification report, visual or required distribution assets')
    qualified = kinds['qualification']['name']
    installer = kinds['windows-nsis']['name']
    portable = kinds['windows-portable']
    static, = (a['name'] for a in manifest['assets'] if a['name'].endswith('-static.zip'))
    with zipfile.ZipFile(folder / qualified) as q, zipfile.ZipFile(folder / portable['name']) as p, zipfile.ZipFile(folder / static) as web:
        installed = json.loads(q.read('installed/desktop-smoke.json'))
        measured = json.loads(q.read('portable/desktop-smoke.json'))
        receipt = json.loads(q.read('installed/install.json'))
        hashes = {r['File']: r['Hash'].lower() for r in json.loads(q.read('installed/hashes.json'))}
        native = json.loads(p.read('build-info.json'))
        site = json.loads(web.read('build-info.json'))
        if (report['qualificationArchive'] != qualified or report['qualificationStage'] != stage
                or report['installed'] != installed or receipt['installExit'] != 0
                or receipt['sha'] != manifest['sourceCommit'] or receipt['installer'] != installer
                or not same_clean_source(site, native) or installed['runtime']['app'] != native
                or measured['runtime']['app'] != native or (stage == 'release' and measured.get('fixture'))
                or not (checksums[installer] == receipt['installerSha256'] == hashes[installer])
                or not (portable['executableSha256'] == hashes['skimmer-scraper.exe'] == receipt['installedExecutableSha256']
                        == installed['executableSha256'].lower() == measured['executableSha256'].lower())):
            raise SystemExit('Release artifacts differ from the installed or portable qualification evidence')

# Compare shipped v0.9 audio with the authored repertoire in the matching source.
authored_audio = {}
if any(asset.get('kind') == 'character-radio' for asset in manifest['assets']):
    source_asset, = (asset for asset in manifest['assets'] if asset['name'].endswith('-source.zip'))
    with zipfile.ZipFile(folder / source_asset['name']) as source:
        lines = json.loads(source.read('art/radio/lines.json'))
        names = [f"radio/{locale}/{line['agent']}-{line['event']}.opus"
                 for line in lines for locale in (line['spokenLanguages'] if 'spokenLanguages' in line else [line['spokenLanguage']])]
        names.extend(f'music/{theme}-{index}.opus' for theme in ('city', 'dragonspine', 'forge', 'local') for index in range(2))
        authored_audio = {name: hashlib.sha256(source.read('public/' + name)).digest() for name in names}

results = []
for asset in manifest['assets']:
    name = asset['name']
    if asset.get('kind') == 'itch-html5':
        static = next(a for a in manifest['assets'] if a['name'].endswith('-static.zip'))
        if asset['sha256'] != static['sha256']:
            raise SystemExit('itch.io upload differs from the qualified web build')
    if asset['sha256'] != checksums[name] or (folder / name).stat().st_size != asset['bytes']:
        raise SystemExit('Archive size or digest does not match the manifest')
    if asset.get('kind') == 'flight-video':
        package, = (a for a in manifest['assets'] if a.get('kind') == 'flight-evidence')
        with zipfile.ZipFile(folder / package['name']) as archive:
            if (not name.endswith('.webm') or sha256(folder / name) != hashlib.sha256(archive.read(name)).hexdigest()
                    or not archive.read(name).startswith(bytes.fromhex('1a45dfa3'))):
                raise SystemExit('Flight recording does not match the evidence archive')
        results.append({'name': name, 'kind': 'flight-video', 'sha256': checksums[name]})
        continue
    if asset.get('kind') == 'windows-nsis':
        binary=(folder/name).read_bytes()
        if binary[:2] != b'MZ' or not name.endswith('.exe') or any(secret in binary for secret in secrets):
            raise SystemExit('Unexpected Windows installer')
        results.append({'name':name,'kind':'windows-nsis','sha256':checksums[name]})
        continue
    with zipfile.ZipFile(folder / name) as archive:
        if len(archive.namelist()) != len(set(archive.namelist())):
            raise SystemExit("Duplicate archive member")
        if archive.testzip():
            raise SystemExit('Release archive failed its integrity check')
        revision_name = 'SOURCE_REVISION.json' if name.endswith('-source.zip') else 'build-info.json'
        revision = json.loads(archive.read(revision_name))
        required = {'LICENSE', 'CREDITS.md', 'licenses/PROJECT-MIT-v0.2.0.txt', revision_name}
        if not required.issubset(archive.namelist()) or revision['dirty'] or any(
            revision[field] != manifest[field] for field in ('sourceCommit', 'version', 'sourceUrl')
        ):
            raise SystemExit('Archive revision metadata or license files do not match')
        if manifest["version"] in STREAM_VERSIONS and revision != report["web"]:
            raise SystemExit("Source, static distribution and evidence must have the same Web identity")
        if revision_name == 'SOURCE_REVISION.json' and (
            hashlib.sha256(archive.read('package-lock.json')).hexdigest() != manifest['toolchain']['lockfileSha256']
        ):
            raise SystemExit('Source lockfile does not match the manifest')
        if manifest["version"] in STREAM_VERSIONS and asset.get("kind") == "deployment-evidence":
            from stream_evidence import verify_deployment
            static, = (a["name"] for a in manifest["assets"] if a["name"].endswith("-static.zip"))
            with zipfile.ZipFile(folder / static) as web:
                verify_deployment(report, json.loads(archive.read("live/live-proof.json")),
                                  json.loads(archive.read("web-inventory.json")), web)
        if asset.get('kind') == 'flight-evidence':
            worlds = {'city', 'kinetic-city', 'dragonspine', 'worldforge', 'silk-expanse',
                      'celestial-archipelago', 'luminous-subterra', 'vertical-core', 'verdant-abyss'}
            missions = {'migration', 'expedition'} if manifest["version"] in MISSION_VERSIONS else set()
            expected_videos = {w+'.webm' for w in worlds | missions}
            if manifest["version"] in STREAM_VERSIONS:
                from stream_evidence import ROUTES, route_summary, verify_installed_sample
                installer = parts["windows-nsis"]
                verify_receipts(archive, report, installer, checksums[installer])
                installed = json.loads(archive.read("installed/stream-webview2.json"))
                verify_build(installed["runtime"]["app"])
                verify_installed_sample(installed["sample"])
                if manifest["version"] in TIDAL_VERSIONS:
                    from stream_evidence import verify_tidal
                    verify_tidal(json.loads(archive.read("installed/tidal-webview2.json")), report["installed"]["runtime"])
                if manifest["version"] in HORIZONS_VERSIONS:
                    from stream_evidence import verify_horizons
                    coast = json.loads(archive.read("installed/horizons-webview2.json"))
                    verify_horizons(coast, report["installed"]["runtime"])
                    if coast["routes"] != report["installedHorizons"]:
                        raise SystemExit("Mismatched installed Horizons routes")
                    for route in coast["routes"]:
                        if not archive.read("installed/" + route["theme"] + "-webview2.png").startswith(b"\x89PNG\r\n\x1a\n"):
                            raise SystemExit("Missing Horizons image")
                if manifest["version"] in CONTINUUM_VERSIONS:
                    from continuum_evidence import verify_continuum
                    living = json.loads(archive.read("installed/continuum-webview2.json"))
                    verify_continuum(living, report["installed"]["runtime"])
                    if living != report["installedContinuum"]:
                        raise SystemExit("Mismatched installed Continuum record")
                    for route in living["routes"]:
                        if not archive.read("installed/" + route["theme"] + "-webview2.png").startswith(b"\x89PNG\r\n\x1a\n"):
                            raise SystemExit("Missing Continuum image")
                if (not same_clean_source(revision, installed["runtime"]["app"])
                        or installed["runtime"] != report["installed"]["runtime"]):
                    raise SystemExit("Installed stream did not use the qualified engine")
                for route, (trace_name, video_name) in ROUTES.items():
                    prefix = "streams/" + route + "/"
                    video = archive.read(prefix + video_name)
                    data = archive.read(prefix + trace_name)
                    receipt = json.loads(archive.read(prefix + "receipt.json"))
                    if route_summary(route, data, video, revision, receipt) != report["streamRoutes"][route]:
                        raise SystemExit("Mismatched stream telemetry for " + route)
                    expected_videos.add(prefix + video_name)
                if len({item["recordingSha256"] for item in report["streamRoutes"].values()}) != len(ROUTES):
                    raise SystemExit("Each stream route requires its own recording")
            if {n for n in archive.namelist() if n.endswith('.webm')} != expected_videos:
                raise SystemExit('Incomplete flight recordings')
            if missions:
                observations = json.loads(archive.read('staged/luminance.json'))
                expected_views = {name for name in archive.namelist() if name.startswith('staged/') and name.endswith('.jpg')}
                if (len(observations) != 63 or len(expected_views) != 63
                        or {'staged/'+sample['label'] for sample in observations} != expected_views
                        or any(not (sample['mean'] > 2 and sample['max'] - sample['min'] > 5)
                               or sample['sha256'] != hashlib.sha256(archive.read('staged/'+sample['label'])).hexdigest()
                               for sample in observations)):
                    raise SystemExit('Invalid visual survey or screenshot digest')
            for mission in sorted(missions):
                from emergence_evidence import validate_mission
                video = archive.read(mission+'.webm')
                if not video.startswith(bytes.fromhex('1a45dfa3')):
                    raise SystemExit("Invalid WebM for " + mission)
                summary = validate_mission(json.loads(archive.read(mission+'.json')), mission, revision,
                                           hashlib.sha256(video).hexdigest())
                if summary != report["missions"][mission]:
                    raise SystemExit("Mission summary mismatch")
            for world in sorted(worlds):
                flight = json.loads(archive.read(world + '.json'))
                start = flight['before']
                video = archive.read(world + '.webm')
                if (start['debugInput'] is not False or start['mode'] != 'title' or start['build'] != revision
                        or not flight['passed'] or not flight['continuous'] or flight['world'] != world
                        or flight['errors'] or not video.startswith(bytes.fromhex('1a45dfa3'))
                        or hashlib.sha256(video).hexdigest() != flight['sha256']
                        or any(p['shield'] or p['mode'] != 'running' or p['world'] != world for p in flight['trace'])):
                    raise SystemExit('Invalid recording or telemetry for ' + world)
                if world == 'luminous-subterra':
                    if [(w['row'], w['direction']) for w in flight['wells']] != [(0, 'up'), (-2, 'down')]:
                        raise SystemExit('Missing climb or return dive')
                elif flight['gliding'] < 1:
                    raise SystemExit('Missing sustained surface flight')
        if asset.get('kind') == 'windows-portable':
            executable = archive.read('skimmer-scraper.exe')
            if not executable.startswith(b'MZ') or hashlib.sha256(executable).hexdigest() != asset['executableSha256']:
                raise SystemExit('Portable executable differs from the tested binary')
        if asset.get('kind') == 'world-pack':
            pack=json.loads(archive.read('world-pack.json'))
            for tile in pack['files']:
                data=archive.read(tile['name'])
                if len(data)!=tile['bytes'] or hashlib.sha256(data).hexdigest()!=tile['sha256']:
                    raise SystemExit('World pack integrity mismatch')
        audio_files = []
        scanned = 0
        for member in archive.infolist():
            path = pathlib.PurePosixPath(member.filename)
            if path.is_absolute() or '..' in path.parts or any(part in ('.git', 'node_modules') or part.startswith('.env') for part in path.parts):
                raise SystemExit('Unexpected private or local build file in an archive')
            if member.is_dir():
                continue
            if path.suffix.lower() in ('.opus', '.wav', '.ogg', '.pcm', '.mp3', '.m4a', '.flac'):
                audio_files.append(member.filename)
            data = archive.read(member)
            if any(secret in data for secret in secrets):
                raise SystemExit('An operator credential matched archive content')
            scanned += 1
        if authored_audio:
            prefix = 'public/' if name.endswith('-source.zip') else ''
            expected = authored_audio if prefix or name.endswith('-static.zip') or asset.get('kind') == 'itch-html5' else {}
            if asset.get('kind') == 'character-radio':
                expected = {n: h for n, h in authored_audio.items() if n.startswith('radio/')}
            if set(audio_files) != {prefix + n for n in expected} or any(
                hashlib.sha256(archive.read(prefix + n)).digest() != h for n, h in expected.items()
            ):
                raise SystemExit('Archive audio differs from authored repertoire')
        results.append({ 'name': name, 'entriesScanned': scanned, 'audioFiles': audio_files, 'sha256': checksums[name] })

print(json.dumps({ 'status': 'passed', 'version': manifest['version'], 'sourceCommit': manifest['sourceCommit'],
    'operatorCredentialsChecked': len(secrets), 'credentialMatches': 0,
    'acceptanceReportSha256': checksums.get(report_name), 'archives': results }, indent=2))
