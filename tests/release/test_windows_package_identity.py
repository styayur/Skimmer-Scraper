"""Keep installer payload identity separate from the unbundled build executable."""
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[2] / 'scripts/windows-lifecycle/stage-package.py'
SPEC = importlib.util.spec_from_file_location('stage_package', SCRIPT)
stage_package = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(stage_package)


class WindowsPackageIdentity(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.source = 'a' * 40
        self.build = dict(sourceCommit=self.source, version='0.12.0', dirty=False)
        self.build_file = self.root / 'build-info.json'
        self.installer = self.root / 'Skimmer-Scraper_0.12.0_x64-setup.exe'
        self.installer.write_bytes(b'MZinstaller fixture')
        self.unbundled = b'MZ__TAURI_BUNDLE_TYPE_VAR_UNK'
        self.payload = b'MZ__TAURI_BUNDLE_TYPE_VAR_NSS'
        (self.root / 'skimmer-scraper.exe').write_bytes(self.unbundled)
        self.output = self.root / 'candidate-package'

    def extract(self, command, **options):
        target = Path(next(argument[2:] for argument in command if argument.startswith('-o')))
        (target / 'skimmer-scraper.exe').write_bytes(self.payload)

    def stage(self):
        self.build_file.write_text(json.dumps(self.build), encoding='utf-8')
        with patch.object(stage_package.shutil, 'which', return_value='7z'), \
                patch.object(stage_package.subprocess, 'run', side_effect=self.extract):
            return stage_package.stage(self.installer, self.build_file, self.source, '0.12.0', self.output)

    def test_identity_uses_packaged_bytes_and_preserves_installer(self):
        identity = self.stage()
        self.assertEqual(identity['exeSha256'], hashlib.sha256(self.payload).hexdigest())
        self.assertNotEqual(identity['exeSha256'], hashlib.sha256(self.unbundled).hexdigest())
        self.assertEqual((self.output / self.installer.name).read_bytes(), self.installer.read_bytes())
        self.assertEqual(json.loads((self.output / 'identity.json').read_text()), identity)

    def test_wrong_source_version_or_dirty_build_never_stages_package(self):
        for key, value in [('sourceCommit', 'b' * 40), ('version', '0.11.0'), ('dirty', True), ('dirty', 0)]:
            with self.subTest(key=key, value=value):
                original = self.build[key]
                self.build[key] = value
                with self.assertRaisesRegex(ValueError, 'provenance'):
                    self.stage()
                self.assertFalse(self.output.exists())
                self.build[key] = original

    def test_non_executable_payload_is_rejected(self):
        self.payload = b'not a Windows executable'
        with self.assertRaisesRegex(ValueError, 'Windows flight client'):
            self.stage()
        self.assertFalse(self.output.exists())

    def test_existing_package_is_never_overwritten(self):
        self.output.mkdir()
        (self.output / 'identity.json').write_text('preserved')
        with self.assertRaisesRegex(ValueError, 'Preserve'):
            self.stage()
        self.assertEqual((self.output / 'identity.json').read_text(), 'preserved')

    def test_installer_change_during_extraction_is_rejected(self):
        original_extract = self.extract

        def replace_installer(command, **options):
            original_extract(command, **options)
            self.installer.write_bytes(b'MZa different installer')

        self.extract = replace_installer
        with self.assertRaisesRegex(ValueError, 'changed while'):
            self.stage()
        self.assertFalse(self.output.exists())


if __name__ == '__main__':
    unittest.main()
