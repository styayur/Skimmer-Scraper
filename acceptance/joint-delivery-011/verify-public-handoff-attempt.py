"""Read back a hosted public-site flight made after both stable releases were published."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("release_readback", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--run", required=True, type=int)
parser.add_argument("--attempt", required=True, type=int)
args = parser.parse_args()
repository = "styayur/Skimmer-Scraper"
repo = "https://github.com/" + repository
products = json.loads(args.release_readback.read_bytes())["products"]
game, = (product for product in products if product["repository"] == repository)
producer, = (product for product in products if product["repository"] == "styayur/V2Wpro")


def get(path):
    return json.loads(subprocess.check_output(["gh", "api", f"repos/{repository}/actions/{path}"]))


def utc(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


attempt = f"runs/{args.run}/attempts/{args.attempt}"
run = get(attempt)
assert run["status"] == "completed" and run["conclusion"] == "success"
assert run["path"] == ".github/workflows/public-partner-handoff.yml" and run["run_attempt"] == args.attempt
assert all(utc(p["publishedUtc"]) < utc(run["run_started_at"]) for p in products)
job, = (j for j in get(attempt + "/jobs")["jobs"] if j["name"] == "handoff" and j["conclusion"] == "success")
art, = (a for a in get(f"runs/{args.run}/artifacts?per_page=100")["artifacts"]
        if a["name"] == f"public-partner-handoff-{args.run}-{args.attempt}" and not a["expired"])
args.output.mkdir(parents=True, exist_ok=True)
archive = args.output / "raw.zip"
if not archive.exists():
    with archive.open("xb") as stream:
        subprocess.run(["gh", "api", f"repos/{repository}/actions/artifacts/{art['id']}/zip"], stdout=stream, check=True)
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
assert "sha256:" + digest == art["digest"] and archive.stat().st_size == art["size_in_bytes"]
with ZipFile(archive) as z:
    assert z.testzip() is None and len(z.namelist()) == len(set(z.namelist()))
    files = json.loads(z.read("files.json"))["files"]
    assert set(files) == {"handoff.json", "player-observation.json", "reopened-observation.json", "switchyard-flight.png"}
    for name, expected in files.items():
        data = z.read("public/" + name)
        assert len(data) == expected["bytes"] and hashlib.sha256(data).hexdigest() == expected["sha256"]
    provenance = json.loads(z.read("provenance.json"))
    live, first, again = (json.loads(z.read("public/" + name)) for name in
                         ("handoff.json", "player-observation.json", "reopened-observation.json"))
assert provenance["evidenceRun"] == str(args.run) and provenance["evidenceAttempt"] == str(args.attempt)
assert provenance["procedureCommit"] == run["head_sha"] and provenance["game"] == live["consumerCommit"] == game["tagCommit"]
assert provenance["producer"] == live["producerCommit"] == producer["tagCommit"]
assert live["publicSites"] and live["layoutRestored"] and not live["errors"]
assert live["producer"] == "https://styayur.github.io/V2Wpro/" and live["game"] == "https://styayur.github.io/Skimmer-Scraper/"
assert live["handoff"] == live["game"] + "?catalog=switchyard"
assert live["requests"] == [{"method": "GET", "url": f"https://raw.githubusercontent.com/styayur/V2Wpro/{producer['tagCommit']}/examples/switchyard.glb"}]
assert first["world"] == again["world"] and first["world"]["sha256"] == live["glbSha256"] and first["world"]["bytes"] == live["bytes"]
assert first["imported"] == again["replayed"] == live["reopenedImport"] and first["replayed"] is None
for observation in (first, again):
    assert observation["format"] == "flight-diagnostic-2" and observation["trace"] and not observation["errors"]
    assert observation["build"]["sourceCommit"] == game["tagCommit"] and not observation["build"]["dirty"]
    assert observation["binary"] == live["binary"] and observation["metrics"]["shieldImpacts"] == 0
assert first["metrics"]["sampledGlideM"] > 0 and first["metrics"]["minimumSampledGlideClearanceM"] > 0
proof = {"checkedUtc": datetime.now(timezone.utc).isoformat(), "run": f"{repo}/actions/{attempt}",
         "job": job["html_url"], "startedUtc": run["run_started_at"], "completedUtc": job["completed_at"],
         "releasesPublishedUtc": {p["repository"]: p["publishedUtc"] for p in products},
         "artifactId": art["id"], "archive": "raw.zip", "archiveBytes": art["size_in_bytes"], "archiveSha256": digest,
         "provenance": provenance, "handoff": live, "firstSampleCount": len(first["trace"]), "firstMetrics": first["metrics"],
         "reopenedSampleCount": len(again["trace"]), "reopenedMetrics": again["metrics"], "files": files}
(args.output / "receipt.json").write_text(json.dumps(proof, indent=2) + "\n", encoding="utf-8", newline="\n")
print(json.dumps({key: proof[key] for key in ("run", "startedUtc", "completedUtc", "archiveSha256", "firstMetrics", "reopenedSampleCount")}))
