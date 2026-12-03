"""Stage NSIS identity from the packaged executable, including bundler patches."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile


def digest(filename):
    return hashlib.sha256(filename.read_bytes()).hexdigest()


def stage(installer, build_file, source, version, output):
    if not re.fullmatch(r'[0-9a-f]{40}', source) or not re.fullmatch(r'\d+\.\d+\.\d+', version):
        raise ValueError('Expected immutable source SHA and release version')
    build = json.loads(build_file.read_text(encoding='utf-8-sig'))
    if (build['sourceCommit'] != source or build['version'] != version or build['dirty'] is not False):
        raise ValueError('Build provenance mismatch')
    if installer.name != f'Skimmer-Scraper_{version}_x64-setup.exe':
        raise ValueError('Unexpected installer filename')
    if output.exists():
        raise ValueError('Preserve the existing candidate package')
    extractor = shutil.which('7z')
    if not extractor:
        raise ValueError('7-Zip is required to inspect the actual NSIS payload')
    installer_hash = digest(installer)
    with tempfile.TemporaryDirectory(prefix='skimmer-nsis-payload-') as scratch:
        subprocess.run([extractor, 'e', '-bd', '-y', '-o' + scratch, str(installer.resolve()),
                        'skimmer-scraper.exe'], check=True, capture_output=True)
        executable = Path(scratch) / 'skimmer-scraper.exe'
        if not executable.is_file() or not executable.read_bytes().startswith(b'MZ'):
            raise ValueError('NSIS did not contain the Windows flight client')
        executable_hash = digest(executable)
    if digest(installer) != installer_hash:
        raise ValueError('Installer changed while its payload was inspected')
    identity = dict(source=source, version=version, installer=installer.name,
                    installerSha256=installer_hash, exeSha256=executable_hash,
                    executableHashSource='nsis-payload')
    output.mkdir()
    shutil.copyfile(installer, output / installer.name)
    if digest(output / installer.name) != installer_hash:
        raise ValueError('Staged installer differs from the inspected package')
    (output / 'identity.json').write_text(json.dumps(identity, indent=2) + '\n', encoding='utf-8')
    return identity


if __name__ == '__main__':
    print(json.dumps(stage(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3], sys.argv[4], Path(sys.argv[5]))))
