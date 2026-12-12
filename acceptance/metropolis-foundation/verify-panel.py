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
    for row in json.loads((folder / "index.json").read_bytes()):
        name = row["case"]
        files = folder / name
        for filename, digest in row["files"].items():
            if sha256((files / filename).read_bytes()).hexdigest() != digest:
                raise ValueError(f"Digest mismatch: {name}/{filename}")
        raw = load_gzip(files / "result.json.gz")
        if raw["status"] != "MEASURED":
            print(f"{name}: {raw['status']} {raw.get('error', '')}")
            continue
        measured = reconstruct(load_gzip(files / "samples.json.gz")["frames"])
        for key, value in measured.items():
            if not math.isclose(value, raw["performance"][key], abs_tol=1e-7):
                raise ValueError(f"Invalid {name} metric: {key}")
        cases[name] = measured
        print(f"{name}: {measured['meanFps']:.2f} FPS, p50/p95/p99 "
              f"{measured['p50Ms']:.2f}/{measured['p95Ms']:.2f}/{measured['p99Ms']:.2f} ms")
    pairs = [(prefix + "stable-" + theme, prefix + "candidate-" + theme)
             for theme in ("sakura", "dragonspine", "worldforge") for prefix in ("final-", "final-repeat-")]
    pairs += [(f"final-quiet-sakura-stable-{suffix}", f"final-quiet-sakura-candidate-{suffix}") for suffix in ("a","b")]
    pairs += [(f"{prefix}-{theme}-{stable}-stable", f"{prefix}-{theme}-{new}-candidate")
              for prefix in ("final-window", "final-quad-window")
              for theme,stable,new in (("sakura",1,2),("sakura",4,3),("dragonspine",1,2),("worldforge",2,1))]
    for reference, candidate in pairs:
        if reference not in cases or candidate not in cases:
            continue
        fps = cases[candidate]["meanFps"] / cases[reference]["meanFps"]
        p95 = cases[candidate]["p95Ms"] / cases[reference]["p95Ms"]
        passed = fps >= .95 and p95 <= 1.10
        print(f"{reference} / {candidate}: FPS {(fps-1)*100:+.2f}%, p95 {(p95-1)*100:+.2f}%, "
              f"{'PASS' if passed else 'OUTSIDE GATE'}")
    return cases


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("hardware", type=Path)
    inspect(parser.parse_args().hardware)
