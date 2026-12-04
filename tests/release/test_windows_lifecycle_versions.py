import ast
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import unittest


ROOT = Path(__file__).resolve().parents[2]
RELEASES = json.loads((ROOT / "scripts/windows-lifecycle/releases.json").read_text())
WORKFLOW = (ROOT / ".github/workflows/windows-lifecycle.yml").read_text()
VERSIONS = ast.literal_eval(re.search(r"^\s+from:\s*(\[.+\])$", WORKFLOW, re.MULTILINE)[1])
POWERSHELL = shutil.which("pwsh")


class WindowsLifecycleVersions(unittest.TestCase):
    def test_every_upgrade_origin_has_a_complete_release_identity(self):
        self.assertTrue(VERSIONS)
        self.assertEqual(len(VERSIONS), len(set(VERSIONS)))
        for version in VERSIONS:
            with self.subTest(version=version):
                identity = RELEASES[version]
                self.assertRegex(identity["source"], r"^[0-9a-f]{40}$")
                self.assertRegex(identity["installerSha256"], r"^[0-9a-f]{64}$")
                self.assertRegex(identity["exeSha256"], r"^[0-9a-f]{64}$")
                self.assertRegex(identity["installer"], rf"^Skimmer-Scraper_{re.escape(version)}(?:_[0-9a-f]+)?_x64-setup\.exe$")

    @unittest.skipUnless(POWERSHELL, "PowerShell is required for lifecycle argument validation")
    def test_upgrade_origins_reach_host_guard_and_unknown_versions_do_not(self):
        environment = {**os.environ, "GITHUB_ACTIONS": "false", "RUNNER_ENVIRONMENT": ""}
        for version in [*VERSIONS, "99.0.0"]:
            with self.subTest(version=version):
                result = subprocess.run(
                    [POWERSHELL, "-NoProfile", "-File", str(ROOT / "scripts/windows-lifecycle/run.ps1"),
                     "-From", version],
                    env=environment, text=True, capture_output=True, timeout=20,
                )
                self.assertNotEqual(result.returncode, 0)
                expected = "No verified release identity" if version == "99.0.0" else "fresh GitHub-hosted Windows job"
                self.assertIn(expected, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
