"""Combine only successful same-source jobs, even if one role was retried separately."""
import hashlib
import json
import os
from pathlib import Path
import subprocess as sp
import zipfile

repo = "styayur/Skimmer-Scraper"
name = Path(".delivery/stage.json")
cfg = json.loads(name.read_bytes())
sha = cfg["sha"]
root = Path("stage")
root.mkdir()
site = root / "web"
assert sp.check_output(["git", "-C", "game", "rev-parse", "HEAD"], text=True).strip() == sha


def api(path):
    return json.loads(sp.check_output(["gh", "api", "repos/" + repo + "/" + path]))


def get(number, artifact, output):
    assets = api(f"actions/runs/{number}/artifacts?per_page=100")["artifacts"]
    packet, = [f for f in assets if f["name"] == artifact and not f["expired"]]
    assert packet["workflow_run"]["id"] == number
    path = Path(os.environ["RUNNER_TEMP"]) / (artifact + ".zip")
    with path.open("xb") as dest:
        sp.run(["gh", "api", "repos/" + repo + "/actions/artifacts/" + str(packet["id"]) + "/zip"],
               stdout=dest, check=True)
    with path.open("rb") as src:
        assert "sha256:" + hashlib.file_digest(src, "sha256").hexdigest() == packet["digest"]
    with zipfile.ZipFile(path) as z:
        assert not z.testzip() and len(set(z.namelist())) == len(z.namelist())
        for member in z.namelist():
            target = output / member
            assert target.resolve().is_relative_to(output.resolve())
            if not member.endswith("/"):
                assert not target.exists(), target
        z.extractall(output)
    path.unlink()
    print(number, artifact, packet["digest"], flush=True)


for key in ("ci", "windows", "lifecycle"):
    run = api("actions/runs/" + str(cfg[key]))
    assert run["conclusion"] == "success" and run["head_branch"] == "main" and run["head_sha"] == sha
    assert run["repository"]["full_name"] == run["head_repository"]["full_name"] == repo
    assert run["event"] in (("workflow_dispatch","push") if key == "ci" else ("workflow_dispatch",))
    assert run["path"] == ".github/workflows/" + ("ci.yml" if key == "ci" else "windows-desktop.yml")
assert cfg["windows"] != cfg["lifecycle"]
assert api("commits/main")["sha"] == sha
get(cfg["ci"], "release-web-" + sha, site)
get(cfg["windows"], "windows-x64-" + sha, root / "windows")
assert json.loads((site / "build-info.json").read_bytes())["sourceCommit"] == sha
roles = set("turns shaft contact migration expedition underground district skies spatial frames".split())
assert set(cfg["flights"]) == roles
for number in set(cfg["flights"].values()):
    run = api("actions/runs/" + str(number))
    assert run["path"] == ".github/workflows/flights.yml" and run["head_branch"] == "codex/demiurge-delivery"
    assert run["event"] == "push" and run["status"] == "completed"
    import base64
    task = api("contents/.delivery/flights.json?ref=" + run["head_sha"])
    params = json.loads(base64.b64decode(task["content"]))
    assert params["ci"] == cfg["ci"] and params["sha"] == sha
    jobs = api(f"actions/runs/{number}/jobs?per_page=100")["jobs"]
    for role, source in cfg["flights"].items():
        if source == number:
            assert role in params["tasks"]
            assert any(job["name"] == "flights (" + role + ")" and job["conclusion"] == "success" for job in jobs)
            get(number, "staged-" + role, root)
sp.run(["python", "game/scripts/assemble-verisimilitude.py", str(root), "--windows-run", str(cfg["windows"]),
        "--ci-run", str(cfg["ci"])], check=True)
sp.run(["python", "game/scripts/verify-release-package.py", str(root / "release")], check=True)
