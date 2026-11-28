"""Preserve a directed run's original archives and index every extracted file."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import stat
import subprocess
import zipfile

API = "repos/styayur/Skimmer-Scraper/actions/"


def request(path):
    return subprocess.check_output(["gh", "api", API + path])


def sha(data):
    return hashlib.sha256(data).hexdigest()


def keep(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        assert path.read_bytes() == data, path
    else:
        with path.open("xb") as stream:
            stream.write(data)


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("run_id", type=int)
parser.add_argument("workflow_commit")
parser.add_argument("archives", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
endpoint = f"runs/{args.run_id}"
run = json.loads(request(endpoint))
assert run["head_sha"] == args.workflow_commit and run["status"] == "completed"
assert run["event"] == "push" and run["head_branch"] == "codex/shipped-world-directed-evidence"
assert run["path"] == ".github/workflows/shipped-world-directed-evidence.yml"
receipt = {key: run[key] for key in ("id", "run_attempt", "head_sha", "head_branch", "path", "event", "status",
                                     "conclusion", "html_url", "created_at", "updated_at")}
jobs = json.loads(request(f'{endpoint}/attempts/{run["run_attempt"]}/jobs?per_page=100'))["jobs"]
receipt["jobs"] = [{key: job[key] for key in ("id", "html_url", "name", "started_at", "completed_at",
                                               "status", "conclusion", "steps")} for job in jobs]
logs_file = args.archives / "actions-logs.zip"
logs = logs_file.read_bytes() if logs_file.exists() else request(f'{endpoint}/attempts/{run["run_attempt"]}/logs')
keep(logs_file, logs)
receipt["logArchiveSha256"] = sha(logs)
receipt["artifacts"] = []
for item in sorted(json.loads(request(endpoint + "/artifacts?per_page=100"))["artifacts"], key=lambda a: a["name"]):
    assert item["workflow_run"]["id"] == args.run_id and item["workflow_run"]["head_sha"] == args.workflow_commit
    assert item["name"] in [f'shipped-{kind}-{args.run_id}-{run["run_attempt"]}' for kind in ("directed", "survey")]
    archive = args.archives / (item["name"] + ".zip")
    data = archive.read_bytes() if archive.exists() else request(f'artifacts/{item["id"]}/zip')
    assert len(data) == item["size_in_bytes"] and "sha256:" + sha(data) == item["digest"]
    keep(archive, data)
    members = {}
    with zipfile.ZipFile(archive) as bundle:
        for entry in bundle.infolist():
            if entry.is_dir():
                continue
            name = PurePosixPath(entry.filename)
            assert not name.is_absolute() and ".." not in name.parts and "\\" not in entry.filename and ":" not in entry.filename
            assert not stat.S_ISLNK(entry.external_attr >> 16) and entry.filename not in members
            body = bundle.read(entry)
            keep(args.output / "raw" / name, body)
            members[entry.filename] = sha(body)
    receipt["artifacts"].append({**{k: item[k] for k in ("id", "name", "digest", "size_in_bytes", "created_at", "expires_at")},
                                 "members": members})
receipt["recordedFlightReports"] = sorted(p.relative_to(args.output).as_posix()
                                          for p in (args.output / "raw/attempts").glob("*/*/flight.json"))
keep(args.output / "run.json", (json.dumps(receipt, indent=2) + "\n").encode())
print(f'{len(receipt["artifacts"])} archives, {len(receipt["recordedFlightReports"])} flight reports')
