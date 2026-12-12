"""Check archived evidence bytes and reconstruct frame percentiles and comparison gates."""
import argparse
import gzip
import json
import math
from hashlib import sha256
from pathlib import Path


def load_gzip(path):
    return json.loads(gzip.decompress(path.read_bytes()))


def reconstruct(frames):
    ordered = sorted(frames)
    metrics = {"frames": len(frames), "meanFps": len(frames) * 1000 / sum(frames)}
    for p in (50, 95, 99):
        metrics[f"p{p}Ms"] = ordered[math.ceil(p / 100 * len(ordered)) - 1]
    return metrics


def inspect(folder):
    cases = {}
    seen = set()
    for row in json.loads((folder / "index.json").read_bytes()):
        name = row["case"]
        if name in seen:
            raise ValueError(f"Duplicate case: {name}")
        seen.add(name)
        files = folder / name
        for filename, digest in row["files"].items():
            if sha256((files / filename).read_bytes()).hexdigest() != digest:
                raise ValueError(f"Digest mismatch: {name}/{filename}")
        raw = load_gzip(files / "result.json.gz")
        if any(raw.get(key) != row.get(key) for key in ("status","query","sha","seconds","performance","identity")):
            raise ValueError(f"Index and raw measurement disagree: {name}")
        if raw["status"] != "MEASURED":
            print(f"{name}: {raw['status']} {raw.get('error', '')}")
            continue
        run = load_gzip(files / "samples.json.gz")
        identity = raw["identity"]
        if (identity["build"]["sourceCommit"] != raw["sha"] or identity["build"]["dirty"]
                or "780m" not in identity["gpu"].lower() or raw["externalRequests"] or raw["consoleErrors"]
                or identity["viewport"] != [1920, 1080] or identity["dpr"] != 1
                or identity["buffer"] != [1920, 1080] or not run["samples"]
                or any(sample["glBuffer"] != identity["buffer"] for sample in run["samples"])):
            raise ValueError(f"Invalid build, GPU, drawing buffer or offline capture: {name}")
        measured = reconstruct(run["frames"])
        for key, value in measured.items():
            if not math.isclose(value, raw["performance"][key], abs_tol=1e-7):
                raise ValueError(f"Invalid {name} metric: {key}")
        cases[name] = measured
        budget = ""
        if "district=vertical-core" in raw["query"]:
            passed = measured["meanFps"] >= 55 and measured["p95Ms"] <= 33.33
            budget = " MEAN/P95 PASS" if passed else " DISTRICT OUTSIDE GATE"
        print(f"{name}: {measured['meanFps']:.2f} FPS, p50/p95/p99 "
              f"{measured['p50Ms']:.2f}/{measured['p95Ms']:.2f}/{measured['p99Ms']:.2f} ms "
              f"over {sum(run['frames'])/1000:.3f} sampled seconds, max {max(run['frames']):.1f} ms{budget}")
        intervals = run["frames"]
        if "callbacks" in run:
            times = run["callbacks"]
            intervals = [b - a for a, b in zip(times, times[1:])]
            if not intervals or min(intervals) <= 0 or times[-1] < raw["seconds"] * 1000:
                raise ValueError(f"Incomplete or unordered callback sequence: {name}")
            print(f"  All callbacks including placements: {len(intervals)*1000/sum(intervals):.2f} FPS, "
                  f"{sum(intervals)/1000:.3f} seconds, max {max(intervals):.1f} ms")
        long_gaps = sum(value >= 500 for value in intervals)
        if long_gaps:
            print(f"  REVIEW {name}: {long_gaps} intervals of at least half a second")
    pairs = [(prefix + "stable-" + theme, prefix + "candidate-" + theme)
             for theme in ("sakura", "dragonspine", "worldforge") for prefix in ("final-", "final-repeat-")]
    pairs += [(f"final-quiet-sakura-stable-{suffix}", f"final-quiet-sakura-candidate-{suffix}") for suffix in ("a","b")]
    pairs += [(f"{prefix}-{theme}-{stable}-stable", f"{prefix}-{theme}-{new}-candidate")
              for prefix in sorted({case.split("-window-")[0] + "-window" for case in seen if "-window-" in case})
              for theme,stable,new in (("sakura",1,2),("sakura",4,3),("dragonspine",1,2),("worldforge",2,1))]
    for reference, candidate in pairs:
        if reference not in cases or candidate not in cases:
            continue
        fps = cases[candidate]["meanFps"] / cases[reference]["meanFps"]
        p95 = cases[candidate]["p95Ms"] / cases[reference]["p95Ms"]
        passed = fps >= .95 and p95 <= 1.10
        print(f"{reference} / {candidate}: FPS {(fps-1)*100:+.2f}%, p95 {(p95-1)*100:+.2f}%, "
              f"{'PASS' if passed else 'OUTSIDE GATE'}")
    print(f"Verified {len(seen)} attempts, {len(cases)} measured. Integrity and performance are separate checks.")
    return cases


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("hardware", type=Path)
    inspect(parser.parse_args().hardware)
