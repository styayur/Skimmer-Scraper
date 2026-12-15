"""Exercise the pinned PR binary. This rehearsal cannot certify a Stable dispatch."""
import hashlib
import io
import json
import re
import subprocess
import sys
import zipfile
from pathlib import Path, PurePosixPath


def digest(data):
    return hashlib.sha256(data).hexdigest()


def main(run, source, version, output):
    if not run.isdecimal() or not re.fullmatch('[0-9a-f]{40}', source):
        raise ValueError('Expected a build run ID and immutable candidate SHA')
    api = 'repos/styayur/Skimmer-Scraper/actions/'

    def get(resource):
        return subprocess.check_output(['gh', 'api', api + resource])

    job = json.loads(get('runs/' + run))
    head = 'c6a0d70b62e172e5d0e41104fd00014853b23d2c'
    tree = 'a845d204a66a4fbdef52c41dd6cbb60ccc3f2ff5'
    if (run, source, version) != ('49567890247', '288af9e231c0ee920affed94e190a123352479df', '0.14.0-rc.1'):
        raise ValueError('This is a single binary rehearsal for PR 121')
    if (job['path'], job['event'], job['conclusion'], job['head_sha'], job['run_attempt']) != (
            '.github/workflows/windows-desktop.yml', 'pull_request', 'success', head, 1):
        raise ValueError('PR workflow identity mismatch')
    if not any(pr['number'] == 121 for pr in job['pull_requests']):
        raise ValueError('Wrong PR')
    if subprocess.check_output(['git', 'rev-parse', 'HEAD^{tree}']).decode().strip() != tree:
        raise ValueError('Merge tree mismatch')
    actual = subprocess.check_output(['gh', 'api', 'repos/styayur/Skimmer-Scraper/commits/' + head, '--jq', '.commit.tree.sha'])
    if actual.decode().strip() != tree:
        raise ValueError('PR head and merged files differ')
    assets = json.loads(get('runs/' + run + '/artifacts'))['artifacts']
    asset, = [a for a in assets if a['name'] == 'windows-x64-' + source and not a['expired']]
    if asset['id'] != 16893907697 or asset['digest'] != 'sha256:e4c196d7641a33a745ab5395ee9896d97988ac858f0497d92694cbd42a8ac8e8':
        raise ValueError('Unexpected installed build archive')
    archive = get(f'artifacts/{asset["id"]}/zip')
    if asset['digest'] != 'sha256:' + digest(archive):
        raise ValueError('Downloaded Windows build artifact digest mismatch')
    with zipfile.ZipFile(io.BytesIO(archive)) as package:
        build = json.loads(package.read('dist/build-info.json'))
        smoke = json.loads(package.read('acceptance/installed-smoke/desktop-smoke.json'))
        hashes = {h['File']: h['Hash'].lower() for h in json.loads(package.read('acceptance/installed-smoke/hashes.json'))}
        member, = [m for m in package.namelist() if PurePosixPath(m).parent.as_posix() == 'src-tauri/target/release/bundle/nsis'
                   and m.endswith('-setup.exe')]
        name = PurePosixPath(member).name
        if not re.fullmatch(r'[\w.-]+-setup\.exe', name):
            raise ValueError('Unexpected installer filename')
        installer = package.read(member)
    if (build['sourceCommit'], build['version'], build['dirty']) != (source, version, False) or smoke['runtime']['app'] != build:
        raise ValueError('Packaged WebView2 build does not match original installed smoke or requested version')
    exe = smoke['executableSha256'].lower()
    if hashes[name] != digest(installer) or hashes['skimmer-scraper.exe'] != exe or not re.fullmatch('[0-9a-f]{64}', exe):
        raise ValueError('Installer or installed executable differs from the original smoke receipt')
    identity = dict(source=source, version=version, installer=name, installerSha256=digest(installer), exeSha256=exe,
                    buildRun=run, buildArtifactId=asset['id'], buildArtifactSha256=digest(archive))
    output.mkdir()
    (output / name).write_bytes(installer)
    (output / 'identity.json').write_text(json.dumps(identity, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(identity))


if __name__ == '__main__':
    main(*sys.argv[1:4], Path(sys.argv[4]))
