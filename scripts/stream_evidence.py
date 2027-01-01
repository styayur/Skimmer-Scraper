"""Validate the production provider, installed engine and three browser routes."""
from hashlib import sha256
from math import hypot, isfinite
import json
import os
import subprocess

CONTACT = "e9cf4b5ed0741f44abac5639bea02ec438e3d45caf1c90c23c26ef77a122dacc"
PILOT = "a680638010c07f3ac1c60619765154bebb29d195ebcca10439125949ed245651"

FRAME_RECORDER = "eb2d5e0fef1dddb403df46d1037bb34baeb071bfa05861307826b018909c140c"
FRAME_SOURCE = "e3a5727581f1423fe53da084f8491d99aaf467d0"
CONTINUUM_VERSIONS = ("0.23.0",)
HORIZONS_VERSIONS = ("0.22.0", *CONTINUUM_VERSIONS)
TIDAL_VERSIONS = ("0.21.0", "0.21.1", *HORIZONS_VERSIONS)
STREAM_VERSIONS = ("0.18.0", *TIDAL_VERSIONS)
MISSION_VERSIONS = ("0.17.0", *STREAM_VERSIONS)

ROUTES = {
    "contact": ("run.json", "flight.webm"),
    "turns": ("observation.json", "run.webm"),
    "shaft": ("observation.json", "run.webm"),
}


def check(condition, detail):
    if not condition:
        raise ValueError("Invalid production stream evidence: " + detail)


def verify_build(site):
    check(site.get("dirty") is False and "experiment" not in site and site["version"] in STREAM_VERSIONS
          and site.get("streamEngine") == "jielliuq/0.7.0" and site.get("streamPrefix") == "v2w091-"
          and site.get("provider") == "v2w-stream/0.9.1", "provider or build identity")
    if site["version"] in TIDAL_VERSIONS:
        check(site.get("tidal") == dict(prefix="v2w013-", provider="v2w-stream/0.13.0", engine="jielliuq/0.10.0"),
              "Tidal package identity")

    if site["version"] in HORIZONS_VERSIONS:
        check(site.get("horizons") == dict(prefix="v2w014-", provider="v2w-stream/0.14.0", engine="jielliuq/0.11.0"),
              "Horizons package identity")
    if site["version"] in CONTINUUM_VERSIONS:
        check(site.get("continuum") == dict(prefix="v2w015-", provider="v2w-stream/0.15.0", engine="jielliuq/0.12.0"),
              "Continuum package identity")


def verify_horizons(smoke, runtime):
    verify_build(runtime["app"])
    names = ("shipyard", "strait", "highport")
    check(runtime["app"]["version"] in HORIZONS_VERSIONS and smoke["runtime"] == runtime
          and smoke["errors"] == [] and len(smoke["routes"]) == len(names), "Horizons install")
    for row, name in zip(smoke["routes"], names):
        check(row["theme"] == "v2w014-" + name and row["seed"] == 8131
              and row["step"] == row["engine"] == runtime["app"]["horizons"]["engine"]
              and row["mode"] == "running" and row["buffering"] is False and row["coverageComplete"] is True
              and isfinite(row["time"]) and row["time"] >= 1.5 and row["decks"] == 3
              and type(row["gates"]) is int and row["gates"] >= 1
              and type(row["impacts"]) is int and row["impacts"] == 0
              and 0 < row["active"] == row["trees"] <= 41, "Horizons flight or gate")


def verify_tidal(smoke, runtime):
    verify_build(runtime["app"])
    check(runtime["app"]["version"] in TIDAL_VERSIONS and smoke["runtime"] == runtime
          and smoke["errors"] == [] and len(smoke["routes"]) == 2, "Tidal install")
    for row, (name, seed) in zip(smoke["routes"], (("v2w013-snowmelt", 8131), ("v2w013-estuary", 8207))):
        check(row["theme"] == name and row["seed"] == seed and row["step"] == row["engine"] == "jielliuq/0.10.0"
              and row["mode"] == "running" and row["buffering"] is False and row["coverageComplete"] is True
              and isfinite(row["time"]) and row["time"] > .7 and row["review"] == "clear"
              and row["decks"] == 3 and 0 < row["active"] == row["trees"] <= 41, "Tidal motion or review")


def measure(name, run):
    """Recompute only the distance counted by the two pinned V2Wpro recorders."""
    previous = run["entry"]
    total = 0
    contact = name == "contact"
    phases = []
    for row in run["rows"]:
        dt = row["t"] - previous["t"]
        check(0 <= dt < 5, "gap")
        if contact and (not phases or phases[-1] != row["phase"]):
            phases.append(row["phase"])
        a, b = (row["p"], previous["p"]) if contact else (row, previous)
        step = hypot(*(a[k] - b[k] for k in ("xyz" if contact else "xz")))
        # World positions remain absolute when the render origin moves.
        displacement = hypot(*(a[k] - b[k] for k in "xyz"))
        check(isfinite(displacement) and displacement <= dt * 125 + .00001, "implausible velocity")
        check(row["rebaseCount"] - previous["rebaseCount"] in (0, 1), "origin sequence")
        if row["rebaseCount"] == previous["rebaseCount"]:
            if contact:
                if row["phase"] == previous["phase"] == "GLIDING" and 0 < dt < .6 and step <= dt * 125:
                    total += step
            elif step <= max(1, dt * 125):
                total += step
        check(abs(total - row["contact" if contact else "distance"]) < .001, "cumulative distance")
        previous = row
    check(previous["t"] > run["entry"]["t"], "no elapsed time")
    if contact:
        crossing = next((r for r in run["rows"] if r["contact"] >= 10000), None)
        check(crossing and crossing["phase"] == "GLIDING" and crossing["t"] == run["released"]
              and all(r["t"] >= run["released"] for r in run["rows"] if r["phase"] == "DETACHING"),
              "release time")
        check(phases[-3:] == ["GLIDING", "DETACHING", "FLIGHT"] and phases.count("GLIDING") == 1
              and abs(total - run["contact"]) < .001 and run["released"] < previous["t"], "glide sequence")
    return total


def decode(video, seconds):
    check(len(video) > 1024 and video.startswith(bytes.fromhex("1a45dfa3")), "short recording")
    proc = subprocess.run([os.environ.get("FFMPEG", "ffmpeg"), "-v", "error", "-xerror",
                           "-protocol_whitelist", "pipe", "-threads", "1", "-f", "webm", "-i", "pipe:0",
                           "-map", "0:v:0", "-an", "-progress", "pipe:1", "-f", "null", "-"],
                          input=video, capture_output=True, timeout=300)
    stats = dict(line.split("=", 1) for line in proc.stdout.decode().splitlines() if "=" in line)
    check(proc.returncode == 0 and stats.get("progress") == "end" and int(stats["frame"]) > 10
          and int(stats["out_time_us"]) / 1e6 + 1 >= seconds, "incomplete video")


def recorder_hash(name, site):
    if site["version"] in HORIZONS_VERSIONS:
        return FRAME_RECORDER
    return CONTACT if name == "contact" else PILOT


def route_summary(name, trace, video, site, receipt):
    check(receipt == dict(route=name, sourceCommit=site["sourceCommit"],
                          recorderSha256=recorder_hash(name, site),
                          traceSha256=sha256(trace).hexdigest(), recordingSha256=sha256(video).hexdigest()),
          "recording receipt")
    run = json.loads(trace)
    summary = validate_motion(name, run, site)
    decode(video, summary["seconds"])
    return dict(**summary, **receipt)


def validate_motion(name, run, site):
    verify_build(site)
    rows = run["rows"]
    check(run["build"] == site and run["pass"] is True and not run["errors"] and str(run["seed"]) == "8131"
          and run["entry"]["engine"] == site["streamEngine"], "provenance")
    check(len(rows) > 10 and all(r["mode"] == "running" and r["coverageComplete"] and not r["buffering"]
          and not r["impacts"] and 0 < r["activeChunks"] <= 41 and r["bvhCount"] == r["activeChunks"]
          and r["engine"] == site["streamEngine"] and isfinite(r["t"]) for r in rows), "coverage or motion")
    if site["version"] in HORIZONS_VERSIONS:
        check(run.get("renderer") and run.get("reason") == "landed" and
              all(b["t"] - a["t"] <= .5 for a, b in zip([run["entry"], *rows], rows)),
              "missing frame observations")
    last = rows[-1]
    check(0 < last["retiredTotal"] < last["generatedTotal"] and all(
        0 <= a["t"] <= b["t"] and a["generatedTotal"] <= b["generatedTotal"]
        and a["retiredTotal"] <= b["retiredTotal"] for a, b in zip(rows, rows[1:])), "stream lifetime")
    if name == "contact":
        distance = run["contact"]
        check(run["world"] == "estuary" and distance >= 10000 and not run["misses"] and run["released"]
              and last["phase"] == "FLIGHT" and any(r["phase"] == "DETACHING" for r in rows), "surface glide")
    elif name == "turns":
        distance = last["distance"]
        right = next((r for r in rows if r["yaw"] < -.1 and r["x"] > run["entry"]["x"]), None)
        check(right and any(r["t"] > right["t"] and r["yaw"] > .1 and r["x"] < right["x"] for r in rows),
              "missing changes of direction")
        check(run["theme"] == "v2w091-estuary" and distance >= 10000
              and {"q", "e", "Shift"} <= {k["k"] for k in run["keys"] if k["act"] == "down"}, "steering")
    elif name == "shaft":
        distance = last["distance"]
        check(run["theme"] == "v2w091-luminous-subterra" and run["shaft"] and max(r["y"] for r in rows) > 490
              and last["y"] < 200 and last["z"] < -320, "shaft exit and return")
    else:
        raise ValueError("Unknown stream route")
    check(isfinite(distance) and distance > 0 and abs(measure(name, run) - distance) < .001, "distance")
    return dict(metres=distance, seconds=last["t"], samples=len(rows), peakChunks=max(r["activeChunks"] for r in rows),
                generated=last["generatedTotal"], retired=last["retiredTotal"])


def delivery(assets, has_report, deployed=False):
    """The intermediate Web/source pair is never a complete release."""
    named = [item["name"] for item in assets]
    parts = {item["kind"]: item["name"] for item in assets if item.get("kind")}
    required = {"flight-evidence", "flight-video", "windows-nsis"}
    if deployed:
        required.add("deployment-evidence")
    check(has_report and len(set(named)) == len(assets) == 2 + len(required)
          and set(parts) == required
          and all(sum(name.endswith(suffix) for name in named if name not in parts.values()) == 1
                  for suffix in ("-source.zip", "-static.zip")), "incomplete delivery")
    return parts


def verify_receipts(archive, report, installer, digest):
    def read(name):
        return json.loads(archive.read(name))

    smoke = read("installed/desktop-smoke.json")
    lines = read("installed/hashes.json")
    hashes = {r["File"]: r["Hash"].lower() for r in lines}
    check(smoke == report["installed"] and smoke["runtime"]["renderer"] and not smoke["errors"]
          and smoke["flight"]["chart"] and smoke["flight"]["companions"] == 3
          and smoke["escapePause"] and smoke["fullscreenRoundTrip"]
          and len(hashes) == len(lines)
          and digest == report["installerSha256"] == hashes[installer]
          and hashes["skimmer-scraper.exe"] == smoke["executableSha256"].lower(), "installation receipt")

    worlds = ["city", "silk-expanse", "celestial-archipelago", "luminous-subterra"]
    for name in ("baseline", "candidate"):
        records = read("frames/" + name + ".json")
        check([s["world"] for s in records] == worlds, "sample worlds")
        for sample in records:
            build = sample["build"]
            check(build == report["web"] if name == "candidate"
                  else build["sourceCommit"] == report["baseline"]["commit"], "frame source")
            ms = sorted(sample["ms"])
            check(ms and all(isfinite(t) and 0 <= t <= 5000 for t in ms)
                  and sample["median"] == ms[len(ms)//2] and sample["p95"] == ms[int(len(ms)*.95)],
                  "frame statistics")
        check(report[name+"Frames"] == [{k: r[k] for k in ("world", "median", "p95", "renderer", "ua")}
                                        for r in records], "frame summary")

def verify_deployment(report, proof, inventory, static):
    """Check every static archive member against CI, Pages and the live responses."""
    files = {n: sha256(static.read(n)).hexdigest() for n in sorted(static.namelist()) if not n.endswith("/")}
    tree = sha256(json.dumps(files, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()
    deployed = report["deployment"]
    workflow = proof["workflow"]
    check(workflow == deployed["workflow"] and workflow["headSha"] == report["sourceCommit"]
          and workflow["headBranch"] == "main" and workflow["event"] == "workflow_dispatch"
          and workflow["conclusion"] == "success" and proof["build"] == report["web"]
          and proof["url"] == deployed["url"] == "https://styayur.github.io/Skimmer-Scraper/"
          and inventory["source"] == report["sourceCommit"] and deployed["verifiedFiles"] == len(files)
          and inventory["treeSha256"] == deployed["treeSha256"] == tree
          and files == inventory["files"] == proof["files"]
          == {k: v["sha256"] for k, v in proof["servedFiles"].items()}, "Pages inventory")


def verify_installed_sample(sample):
    check(sample["theme"] == "v2w091-estuary" and sample["engine"] == sample["step"] == "jielliuq/0.7.0"
          and sample["mode"] == "running" and sample["buffering"] is False and sample["coverageComplete"] is True
          and isfinite(sample["time"]) and sample["time"] > .5
          and 0 < sample["active"] == sample["trees"] <= 41, "installed flight snapshot")
