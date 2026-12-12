"""Collect the exact Windows desktop workflow archive and check the installed runtime evidence."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
from struct import unpack
from zipfile import ZipFile

REPO = "styayur/Skimmer-Scraper"
EVIDENCE = Path(__file__).parent / "evidence"
CHECKOUT = Path(__file__).resolve().parents[2]


def api(endpoint):
    return json.loads(subprocess.check_output(["gh", "api", f"repos/{REPO}/{endpoint}"]))


def verified(run_id, expected):
    run = api(f"actions/runs/{run_id}")
    if (run["head_sha"], run["event"], run["name"], run["conclusion"]) != (
        expected, "workflow_dispatch", "Windows desktop", "success"
    ):
        raise ValueError("Run, source or conclusion mismatch")
    entries = api(f"actions/runs/{run_id}/artifacts")["artifacts"]
    selected, = [a for a in entries if a["name"] == f"windows-x64-{expected}" and not a["expired"]]
    out = EVIDENCE / f"windows-{run_id}"
    out.mkdir(parents=True, exist_ok=True)
    archive = out / (selected["name"] + ".zip")
    if not archive.exists():
        partial = out / f'{selected["id"]}.partial'
        with partial.open("wb") as output:
            subprocess.run(["gh", "api", f'repos/{REPO}/actions/artifacts/{selected["id"]}/zip'], stdout=output, check=True)
        if "sha256:" + sha256(partial.read_bytes()).hexdigest() != selected["digest"]:
            raise ValueError("Downloaded archive does not match GitHub's digest")
        partial.replace(archive)
    if "sha256:" + sha256(archive.read_bytes()).hexdigest() != selected["digest"]:
        raise ValueError("Local archive changed")
    with ZipFile(archive) as z:
        def entry(name):
            path, = [p for p in z.namelist() if p.rsplit("/", 1)[-1] == name]
            return z.read(path)
        build, hashes, smoke, district = [
            json.loads(entry(file).decode("utf-8-sig")) for file in
            ("build-info.json", "hashes.json", "desktop-smoke.json", "metropolis-webview2.json")
        ]
        if build["sourceCommit"] != expected or build["dirty"] or district["runtime"]["app"]["sourceCommit"] != expected:
            raise ValueError("Installed WebView2 application does not match the requested build")
        installer, = [p for p in z.namelist() if p.lower().endswith("-setup.exe")]
        installer_bytes = z.read(installer)
        installer_sha = sha256(installer_bytes).hexdigest()
        reported = {x["File"].lower(): x["Hash"].lower() for x in hashes}
        if installer_sha != reported[installer.split("/")[-1].lower()]:
            raise ValueError("Installer SHA-256 mismatch")
        if smoke["executableSha256"] != reported["skimmer-scraper.exe"]:
            raise ValueError("Executed client SHA-256 mismatch")
        (out / installer.split("/")[-1]).write_bytes(installer_bytes)
        mesh, hybrid = [district["modes"][m] for m in ("mesh", "hybrid")]
        if district["errors"] or district["external"] or not hybrid["draws"]["samplesPassed"] or mesh["draws"]["calls"]:
            raise ValueError("Offline or hybrid WebGL2 evidence failed")
        if any(mesh[k] != hybrid[k] for k in ("engine", "manifestSha256", "collisionTriangles", "spawn")):
            raise ValueError("Motion/identity changed with visualization")
        screenshot_sizes = {}
        for mode in ("mesh", "hybrid"):
            file = f"metropolis-{mode}-webview2.png"
            screenshot = entry(file)
            screenshot_sizes[mode] = unpack(">II", screenshot[16:24])
            (out / file).write_bytes(screenshot)
        (out / "build-info.json").write_bytes(entry("build-info.json"))
        (out / "metropolis-webview2.json").write_bytes(entry("metropolis-webview2.json"))
    def source_bytes(filename):
        return subprocess.check_output(["git", "-C", str(CHECKOUT), "show", f"{expected}:public/worlds/metropolis/{filename}"])
    candidate_manifest = source_bytes("manifest.json")
    if sha256(candidate_manifest).hexdigest() != mesh["manifestSha256"]:
        raise ValueError("Installed district differs from the pinned source manifest")
    assets = []
    for asset in json.loads(candidate_manifest)["assets"]:
        data = source_bytes(asset["uri"])
        if len(data) != asset["byteLength"] or sha256(data).hexdigest() != asset["sha256"]:
            raise ValueError(f"Source bytes disagree with the installed district manifest for {asset['id']}")
        assets.append({k: asset[k] for k in ("id", "role", "byteLength", "sha256")})
    record = {
        "source": expected, "runUrl": run["html_url"], "workflowResult": run["conclusion"],
        "artifactId": selected["id"], "artifactDigest": selected["digest"], "installer": installer,
        "installerSha256": installer_sha, "installedClientSha256": smoke["executableSha256"],
        "district": district, "pinnedSourceAssets": assets, "screenshotSizePixels": screenshot_sizes,
        "acceptance": "installed automated WebView2 runtime",
        "hardwarePerf": "NOT_EXECUTED", "physicalController": "NOT_EXECUTED", "humanFlight": "NOT_EXECUTED",
    }
    (out / "verified-windows.json").write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
    return out


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("run_id", type=int)
    args.add_argument("expected_sha")
    values = args.parse_args()
    print(verified(values.run_id, values.expected_sha))
