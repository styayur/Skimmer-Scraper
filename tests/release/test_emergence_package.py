"""Exercise the package verifier with both missions inside a single flight archive."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

SCRIPTS = Path(__file__).resolve().parents[2] / "scripts"
sys.path.insert(0, str(SCRIPTS))
from emergence_evidence import validate_mission


def sha(data):
    return hashlib.sha256(data).hexdigest()


class FlightArchive(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        site = dict(version="0.17.0", sourceCommit="a" * 40, sourceUrl="https://example.org", dirty=False)
        self.report = {**site, "missions": {}}
        self.archive = self.root / "flight-evidence.zip"
        before = dict(build=site, mode="title", debugInput=False, seed=1, theme="luminous-subterra",
                      p=dict(x=0, y=0, z=0), renderer="fixture", ua="fixture")
        worlds = ("city", "kinetic-city", "dragonspine", "worldforge", "silk-expanse", "celestial-archipelago",
                  "luminous-subterra", "vertical-core", "verdant-abyss")
        with ZipFile(self.archive, "w") as z:
            z.writestr("build-info.json", json.dumps(site))
            for path in ("CREDITS.md", "LICENSE", "licenses/PROJECT-MIT-v0.2.0.txt"):
                z.writestr(path, "test")
            views = []
            for world in worlds:
                for index in range(7):
                    name = f"{world}/{index}.jpg"
                    views.append(dict(label=name, mean=30, min=10, max=60, sha256=sha(b"fixture")))
                    z.writestr("staged/" + name, b"fixture")
            z.writestr("staged/luminance.json", json.dumps(views))
            for name in (*worlds, "migration", "expedition"):
                video = bytes.fromhex("1a45dfa3") + name.encode()
                z.writestr(name + ".webm", video)
                record = dict(before=before, passed=True, errors=[], sha256=sha(video))
                if name in worlds:
                    record.update(world=name, continuous=True, gliding=1,
                                  trace=[dict(mode="running", shield=0, world=name)],
                                  wells=[dict(row=0, direction="up"), dict(row=-2, direction="down")])
                else:
                    crossing = name == "migration"
                    rows = [dict(mode="running", shield=0, t=i/2, ms=i*500, phase="ASCENT",
                                 p=dict(x=i*50, y=0, z=0), loaded=1, budget=2, leg=(i-1)//100,
                                 theme="silk-expanse" if crossing else before["theme"], to="silk-expanse",
                                 branch="climb", confirm=crossing, crossings=int(crossing),
                                 retired=550, rebases=1, buffered=0, waits=0) for i in range(1, 421)]
                    record.update(mission=name, invalid=[], metres=21000, trace=rows)
                    self.report["missions"][name] = validate_mission(record, name, site, sha(video))
                z.writestr(name + ".json", json.dumps(record))
        self.digest = sha(self.archive.read_bytes())
        asset = dict(name=self.archive.name, kind="flight-evidence", bytes=self.archive.stat().st_size,
                     sha256=self.digest)
        (self.root / "release-manifest.json").write_text(json.dumps(dict(site, assets=[asset])), encoding="utf8")

    def verify(self):
        (self.root / "v0.17.0.json").write_text(json.dumps(self.report), encoding="utf8")
        checksums = "".join(f"{sha(p.read_bytes())}  {p.name}\n" for p in self.root.iterdir() if p.suffix != ".txt")
        (self.root / "SHA256SUMS.txt").write_text(checksums, encoding="ascii")
        return subprocess.run([sys.executable, SCRIPTS / "verify-release-package.py", self.root],
                              capture_output=True, text=True)

    def test_results_identify_archive_after_checking_both_missions(self):
        check = self.verify()
        self.assertEqual(check.returncode, 0, check.stderr)
        result, = json.loads(check.stdout)["archives"]
        self.assertEqual((result["name"], result["sha256"]), (self.archive.name, self.digest))

    def test_rehashed_report_cannot_change_either_mission(self):
        for summary in self.report["missions"].values():
            summary["metres"] += 1
            check = self.verify()
            self.assertNotEqual(check.returncode, 0)
            self.assertIn("Mission summary mismatch", check.stderr)
            summary["metres"] -= 1
