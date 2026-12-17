"""Validate and package controller flights against one immutable Web build."""
import hashlib
import json


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate_mission(record, name, site, digest):
    before = record["before"]
    rows = record["trace"]
    require(record["mission"] == name and record["sha256"] == digest and record["passed"]
            and not record["errors"] and not record["invalid"] and before["build"] == site
            and before["mode"] == "title" and before["debugInput"] is False
            and before["theme"] == "luminous-subterra" and len(rows) > 20, "Wrong input provenance")
    require(all(row["mode"] == "running" and row["shield"] == 0 for row in rows), "Interrupted flight")
    require(all(0 <= b["t"] - a["t"] <= .52 and b["ms"] >= a["ms"]
                for a, b in zip(rows, rows[1:])), "Non-contiguous telemetry")
    last = rows[-1]
    if name == "migration":
        joined = next(row for row in rows if row.get("to") and row["confirm"])
        require(joined["branch"] == "climb" and last["crossings"] == 1 and last["theme"] == joined["to"]
                and last["phase"] == "ASCENT", "Missing pilot-selected passage")
    elif name == "expedition":
        from math import dist
        total = 0
        previous, elapsed = before["p"], 0
        xyz = lambda p: [p[k] for k in ("x", "y", "z")]
        for row in rows:
            step = dist(xyz(row["p"]), xyz(previous))
            require(step <= (row["t"]-elapsed)*116+1.2 and row["loaded"] <= row["budget"]
                    and row["phase"] == "ASCENT" and row["theme"] == before["theme"], "Flight discontinuity")
            total += step
            previous, elapsed = row["p"], row["t"]
        require({row["leg"] for row in rows} == set(range(5)) and total >= 21000
                and abs(total-record["metres"]) < 0.01 and last["rebases"] >= 1
                and last["retired"] > 500 and last["leg"] == 4, "Incomplete four-leg expedition")
    else:
        raise ValueError("Unknown mission")
    return dict(seed=before["seed"], fileSha256=digest, wallSeconds=last["ms"]/1000, metres=record["metres"],
                rebases=last.get("rebases"), retired=last.get("retired"), bufferEntries=last["buffered"],
                bufferMs=last["waits"], crossings=last["crossings"], destination=last["theme"],
                renderer=before["renderer"], browser=before["ua"], impacts=last["shield"])


def add_emergence(archive, root, src, report, site, installed):
    require(report["installed"]["flight"]["chart"], "Missing installed chart check")
    for file in ("scripts/fly-emergence.mjs", "scripts/sample-emergence.mjs", "docs/EMERGENCE.md"):
        archive.write(src / file, file)
    for file in ("atlas-webview2.png", "metropolis-webview2.json", "verdant-abyss-webview2.json"):
        archive.write(installed / file, "installed/" + file)
    views = root / "matrix" / "views"
    samples = json.loads((views / "luminance.json").read_bytes())
    indexed = {item["label"]: item for item in samples}
    expected = {path.relative_to(views).as_posix(): path for path in views.glob("*/*.jpg")}
    require(len(samples) == len(indexed) == 63 and indexed.keys() == expected.keys(), "Incomplete visual survey")
    for label, path in expected.items():
        item = indexed[label]
        require(item["mean"] > 2 and item["max"] - item["min"] > 5
                and item["sha256"] == hashlib.sha256(path.read_bytes()).hexdigest(), "Invalid view " + label)
    archive.write(views / "luminance.json", "staged/luminance.json")
    report["survey"] = dict(count=len(samples), minimumMean=min(item["mean"] for item in samples),
                            minimumContrast=min(item["max"]-item["min"] for item in samples))
    report["missions"] = {}
    for name in ("migration", "expedition"):
        path = root / "flights" / name
        video = path.with_suffix(".webm")
        trace = path.with_suffix(".json")
        with video.open("rb") as binary:
            digest = hashlib.file_digest(binary, "sha256").hexdigest()
        report["missions"][name] = validate_mission(json.loads(trace.read_bytes()), name, site, digest)
        archive.write(video, video.name)
        archive.write(trace, trace.name)
    for name in ("atlas", "discovery", "atlas-mobile"):
        archive.write(root / "ui" / (name + ".png"), "ui/" + name + ".png")
    for name in ("baseline", "candidate"):
        samples = json.loads((root / (name+".json")).read_bytes())
        require(len(samples) == 4 and all(r["ms"] and (r["build"] == site if name == "candidate"
                else r["build"]["sourceCommit"] == report["baseline"]["commit"]) for r in samples),
                "Invalid performance observations")
        report[name+"Frames"] = [{k: r[k] for k in ("world", "median", "p95", "renderer", "ua")} for r in samples]
        archive.write(root / (name+".json"), "frames/"+name+".json")
