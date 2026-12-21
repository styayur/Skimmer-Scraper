"""Validate the production provider, installed engine and three browser routes."""
from hashlib import sha256
from math import isfinite

ROUTES = {
    "contact": ("run.json", "flight.webm"),
    "turns": ("observation.json", "run.webm"),
    "shaft": ("observation.json", "run.webm"),
}


def check(condition, detail):
    if not condition:
        raise ValueError("Invalid production stream evidence: " + detail)


def verify_build(site):
    check(site.get("dirty") is False and "experiment" not in site and site["version"] == "0.18.0"
          and site.get("streamEngine") == "jielliuq/0.7.0" and site.get("streamPrefix") == "v2w091-"
          and site.get("provider") == "v2w-stream/0.9.1", "provider or build identity")


def route_summary(name, run, video, site):
    verify_build(site)
    rows = run["rows"]
    check(run["build"] == site and run["pass"] is True and not run["errors"] and str(run["seed"]) == "8131"
          and video.startswith(bytes.fromhex("1a45dfa3")), "provenance")
    check(len(rows) > 10 and all(r["mode"] == "running" and r["coverageComplete"] and not r["buffering"]
          and not r["impacts"] and 0 < r["activeChunks"] <= 41 and r["bvhCount"] == r["activeChunks"]
          and r["engine"] == site["streamEngine"] and isfinite(r["t"]) for r in rows), "coverage or motion")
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
        check(run["theme"] == "v2w091-estuary" and distance >= 10000
              and {"q", "e", "Shift"} <= {k["k"] for k in run["keys"] if k["act"] == "down"}, "steering")
    elif name == "shaft":
        distance = last["distance"]
        check(run["theme"] == "v2w091-luminous-subterra" and run["shaft"] and max(r["y"] for r in rows) > 490
              and last["y"] < 200 and last["z"] < -320, "shaft exit and return")
    else:
        raise ValueError("Unknown stream route")
    check(isfinite(distance) and distance > 0, "distance")
    return dict(metres=distance, seconds=last["t"], samples=len(rows), peakChunks=max(r["activeChunks"] for r in rows),
                generated=last["generatedTotal"], retired=last["retiredTotal"], recordingSha256=sha256(video).hexdigest())
