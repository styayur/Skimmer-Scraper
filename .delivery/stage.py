"""Combine only successful same-source jobs, even if one role was retried separately."""
import hashlib
from functools import cache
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


@cache
def artifacts(number):
    data = api(f"actions/runs/{number}/artifacts?per_page=100")
    assert len(data["artifacts"]) == data["total_count"], "Incomplete artifact listing"
    return [f for f in data["artifacts"] if not f["expired"]]


def get(number, artifact, output):
    packet, = [f for f in artifacts(number) if f["name"] == artifact]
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
    return packet


def read(path):
    return json.loads(path.read_bytes())


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def verify_lifecycle(windows):
    # Both Windows runs use windows-desktop.yml. Only the lifecycle dispatch
    # reusing this specific build issues a candidate with its artifact ID.
    number = cfg["lifecycle"]
    folder = root / "lifecycle"
    package = folder / "candidate"
    get(number, "candidate-nsis-" + sha, package)
    candidate = read(package / "identity.json")
    version = read(site / "build-info.json")["version"]
    assert candidate["source"] == sha and candidate["version"] == version
    assert candidate["buildRun"] == str(cfg["windows"]) and candidate["buildArtifactId"] == windows["id"]
    assert "sha256:" + candidate["buildArtifactSha256"] == windows["digest"]
    installer, = (root / "windows").rglob("*setup.exe")
    assert candidate["installer"] == installer.name
    assert digest(installer) == candidate["installerSha256"] == digest(package / installer.name)
    smoke = read(root / "windows/acceptance/installed-smoke/desktop-smoke.json")
    assert candidate["exeSha256"] == smoke["executableSha256"].lower()

    historical = read(Path("game/scripts/windows-lifecycle/releases.json"))
    baseline = read(Path("game/acceptance/v" + version + ".json"))["baseline"]
    rollback = baseline["tag"].removeprefix("v")
    assert historical[rollback]["source"] == baseline["commit"] and version not in historical
    builds = {**historical, version: candidate}
    for origin in historical:
        # Rerunning failed jobs keeps successful lanes from earlier attempts.
        prefix = f"lifecycle-{sha}-from-{origin}-"
        attempt = max(int(a["name"][len(prefix):]) for a in artifacts(number) if a["name"].startswith(prefix))
        lane = folder / origin
        get(number, prefix + str(attempt), lane)
        receipt = read(lane / "lifecycle.json")
        assert receipt["passed"] is True and receipt["scope"] == "candidate" and receipt["harness"] == sha
        assert receipt["run"] == str(number) and receipt["attempt"] == str(attempt)
        assert (receipt["from"], receipt["target"], receipt["rollback"]) == (origin, version, rollback)
        stages = {"original": origin, "upgrade": version, "rollback": rollback, "reupgrade": version}
        for entry, (step, expected) in zip(receipt["stages"], stages.items(), strict=True):
            install = entry["install"]
            assert entry["step"] == step and entry["version"] == install["version"] == expected
            assert install["exitCode"] == 0 and install["displayVersion"] == expected
            for key in ("source", "installer", "installerSha256", "exeSha256"):
                assert install[key] == builds[expected][key], (origin, step, key)
        stages["relaunch"] = version
        if tuple(map(int, origin.split("."))) >= (0, 17, 0):
            assert receipt["restored"] is True
            stages["restored"] = origin
        upgrade = read(lane / "upgrade.json")
        for step, expected in stages.items():
            witness = read(lane / (step + ".json"))
            assert witness["passed"] is True and witness["scope"] == "candidate" and witness["stage"] == step
            build = witness["identity"]["build"]
            assert build["version"] == witness["version"] == expected and build["dirty"] is False
            assert build["sourceCommit"] == builds[expected]["source"]
            assert witness["pilotSha256"] == digest(lane / (step + "-pilot.json"))
            if step != "original":
                assert witness["journey"]["sha256"] == upgrade["journey"]["sha256"]
                if version == "0.23.0":
                    assert witness["coast"] == upgrade["coast"]
                    assert witness["coast"]["tick"] >= upgrade["coastFlight"]["tick"] >= 180


for key in ("ci", "windows", "lifecycle"):
    run = api("actions/runs/" + str(cfg[key]))
    assert run["conclusion"] == "success" and run["head_branch"] == "main" and run["head_sha"] == sha
    assert run["repository"]["full_name"] == run["head_repository"]["full_name"] == repo
    assert run["event"] in (("workflow_dispatch","push") if key == "ci" else ("workflow_dispatch",))
    assert run["path"] == ".github/workflows/" + ("ci.yml" if key == "ci" else "windows-desktop.yml")
assert cfg["windows"] != cfg["lifecycle"]
assert api("commits/main")["sha"] == sha
get(cfg["ci"], "release-web-" + sha, site)
windows = get(cfg["windows"], "windows-x64-" + sha, root / "windows")
assert read(site / "build-info.json")["sourceCommit"] == sha
verify_lifecycle(windows)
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
