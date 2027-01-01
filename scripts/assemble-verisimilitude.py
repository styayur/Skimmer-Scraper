"""Join the clean Web artifact, installed Windows smoke and real-time flight captures."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import zipfile

from release_identity import same_clean_source
from stream_evidence import CONTINUUM_VERSIONS, HORIZONS_VERSIONS, MISSION_VERSIONS, STREAM_VERSIONS, TIDAL_VERSIONS

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("staging", type=Path, help="contains web, windows, matrix and flights directories")
parser.add_argument("--windows-run", type=int, required=True)
parser.add_argument("--ci-run", type=int, required=True)
args = parser.parse_args()
src = Path(__file__).resolve().parents[1]
root = args.staging.resolve()
web, native = root / "web", root / "windows"
out = root / "release"
out.mkdir(exist_ok=True)


def read(file):
    return json.loads(file.read_bytes())


def put(file, value):
    file.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf8", newline="\n")


def digest(file):
    with file.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def check(ok, message):
    if not ok:
        raise SystemExit(message)


site = read(web / "build-info.json")
desktop = read(native / "dist/build-info.json")
installed = native / "acceptance/installed-smoke"
smoke = read(installed / "desktop-smoke.json")
hashes = {i["File"]: i["Hash"].lower() for i in read(installed / "hashes.json")}
installer, = native.rglob("*setup.exe")
check(same_clean_source(site, desktop) and site["version"] in ("0.16.0", *MISSION_VERSIONS), "Unmatched builds")
check(smoke["runtime"]["app"] == desktop and smoke["runtime"]["renderer"]
      and smoke["flight"]["companions"] == 3 and smoke["escapePause"]
      and smoke["fullscreenRoundTrip"] and not smoke["errors"], "Incomplete installed smoke")
check(digest(installer) == hashes[installer.name]
      and hashes["skimmer-scraper.exe"] == smoke["executableSha256"].lower(), "Installer mismatch")

if site["version"] in STREAM_VERSIONS:
    from stream_evidence import ROUTES, route_summary, verify_build
    verify_build(site)
    verify_build(desktop)
tag = "v" + site["version"]
report = read(src / "acceptance" / (tag + ".json"))
check(report["version"] == site["version"] and len(report["worlds"]) == 9, "Wrong spatial report")
report.update({key: site[key] for key in ("sourceCommit", "sourceCommitTime", "sourceUrl")})
runs = "https://github.com/styayur/Skimmer-Scraper/actions/runs/"
report.update(web=site, installed=smoke, installationScope="current-user", installerSha256=digest(installer),
              ciRun=runs+str(args.ci_run), windowsRun=runs+str(args.windows_run), recordings={})

subprocess.run([sys.executable, str(src / "scripts/package-release.py"), str(out),
                "--full-source", "--dist", str(web)], cwd=src, check=True)
manifest = read(out / "release-manifest.json")
archive = out / f"skimmer-scraper-{tag}-flight-evidence.zip"
with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as evidence:
    for name in ["build-info.json", "LICENSE", "CREDITS.md", "licenses/PROJECT-MIT-v0.2.0.txt"]:
        evidence.write(web / name, name)
    for name in ["scripts/fly-verisimilitude.mjs", "scripts/survey-verisimilitude.mjs", "scripts/qualification/visible-frame.mjs", "scripts/qualification/flight-recording.mjs", "docs/VERISIMILITUDE.md"]:
        evidence.write(src / name, name)
    for name in ["desktop-smoke.json", "hashes.json", "city-webview2.png"]:
        evidence.write(installed / name, "installed/" + name)
    if site["version"] in MISSION_VERSIONS:
        from emergence_evidence import add_emergence
        add_emergence(evidence, root, src, report, site, installed)
    if site["version"] in STREAM_VERSIONS:
        if site["version"] in TIDAL_VERSIONS:
            from stream_evidence import verify_tidal
            verify_tidal(read(installed / "tidal-webview2.json"), smoke["runtime"])
            evidence.write(installed / "tidal-webview2.json", "installed/tidal-webview2.json")
        if site["version"] in HORIZONS_VERSIONS:
            from stream_evidence import verify_horizons
            recorded = read(installed / "horizons-webview2.json")
            verify_horizons(recorded, smoke["runtime"])
            report["installedHorizons"] = recorded["routes"]
            evidence.write(installed / "horizons-webview2.json", "installed/horizons-webview2.json")
            for route in recorded["routes"]:
                name = route["theme"] + "-webview2.png"
                evidence.write(installed / name, "installed/" + name)
        if site["version"] in CONTINUUM_VERSIONS:
            from continuum_evidence import verify_continuum
            record = read(installed / "continuum-webview2.json")
            verify_continuum(record, smoke["runtime"])
            report["installedContinuum"] = record
            evidence.write(src / "scripts/continuum_evidence.py", "scripts/continuum_evidence.py")
            evidence.write(installed / "continuum-webview2.json", "installed/continuum-webview2.json")
            for route in record["routes"]:
                name = route["theme"] + "-webview2.png"
                evidence.write(installed / name, "installed/" + name)
        report["streamRoutes"] = {}
        evidence.write(src / "scripts/stream_evidence.py", "scripts/stream_evidence.py")
        evidence.write(installed / "stream-webview2.json", "installed/stream-webview2.json")
        for route, (trace_name, video_name) in ROUTES.items():
            folder = root / "streams" / route
            video = (folder / video_name).read_bytes()
            data = (folder / trace_name).read_bytes()
            receipt = read(folder / "receipt.json")
            report["streamRoutes"][route] = route_summary(route, data, video, site, receipt)
            evidence.write(folder / "receipt.json", "streams/" + route + "/receipt.json")
            evidence.write(folder / trace_name, "streams/" + route + "/" + trace_name)
            evidence.writestr("streams/" + route + "/" + video_name, video)
    for world in report["worlds"]:
        flight = root / "flights" / world
        trace = read(flight.with_suffix(".json"))
        check(trace["before"]["build"] == site and trace["passed"] and trace["continuous"]
              and trace["world"] == world and trace["sha256"] == digest(flight.with_suffix(".webm")),
              "Invalid flight capture for " + world)
        for suffix in [".webm", ".json"]:
            evidence.write(flight.with_suffix(suffix), world + suffix)
        report["recordings"][world] = dict(sha256=trace["sha256"], seconds=trace["trace"][-1]["t"],
            initial=trace["before"]["p"], endpoint=trace["trace"][-1]["p"], renderer=trace["before"]["renderer"],
            browser=trace["before"]["ua"], sustainedGlide=trace["gliding"], wells=trace["wells"],
            debugInput=trace["before"]["debugInput"], impacts=max(s["shield"] for s in trace["trace"]))
        staged = root / "matrix" / (world + ".json")
        if site["version"] in MISSION_VERSIONS:
            result = read(staged)
            check(result["build"] == site and not result["errors"] and result["flight"]["world"] == world
                  and result["checks"]["passage"]["world"] == result["checks"]["passage"]["approach"]["expected"]
                  and result["checks"]["passage"]["count"] == 1
                  and result["checks"]["passage"]["shield"] == 0, "Invalid staged crossing for " + world)
        evidence.write(staged, "staged/" + world + ".json")
        views = sorted((root / "matrix/views" / world).glob("*.jpg"))
        check(len(views) == 7, "Incomplete views for " + world)
        for view in views:
            evidence.write(view, "staged/" + world + "/" + view.name)

clip = root / "flights" / ("migration.webm" if site["version"] in MISSION_VERSIONS else "luminous-subterra.webm")
for f, kind in [(installer, "windows-nsis"), (archive, "flight-evidence"), (clip, "flight-video")]:
    if f.parent != out:
        shutil.copyfile(f, out / f.name)
    manifest["assets"].append(dict(name=f.name, kind=kind, sha256=digest(f), bytes=f.stat().st_size))
manifest["scope"] = "Static site, tracked source, unsigned Windows x64 installer and flight evidence."
manifest["verification"] = dict(ci=report["ciRun"], windows=report["windowsRun"])
put(out / "release-manifest.json", manifest)
put(out / (tag + ".json"), report)
names = [i["name"] for i in manifest["assets"]] + ["release-manifest.json", tag + ".json"]
(out / "SHA256SUMS.txt").write_text("".join(digest(out / n)+"  "+n+"\n" for n in sorted(names)),
                                     encoding="ascii", newline="\n")
subprocess.run([sys.executable, str(src / "scripts/verify-release-package.py"), str(out)], check=True)
