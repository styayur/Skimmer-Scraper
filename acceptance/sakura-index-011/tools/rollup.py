"""Reduce the archived hosted packet, timing and framebuffer records. No rendering."""
import hashlib
import json
from pathlib import Path
from statistics import median

root = Path(__file__).resolve().parents[1]
load = lambda p: json.loads(p.read_bytes())
write = lambda p, value: p.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")
packets = load(root / "geometry" / "packets.json")
assert packets["base"] == "67a568705cd0cabe18d467f465ae745e784aa245"
assert packets["candidate"] == "12a46a42b3777b4b409f8121adb9388fb67d8f41"
groups = {}
for name in ["surfaces", "shadow"]:
    parts = [part for case in packets["fixtures"] for part in
             (case["surfaces"] if name == "surfaces" else [case["shadow"]]) if part]
    total = lambda f: sum(f(part) for part in parts)
    indices = total(lambda p: p["vertices"] * (p["indexBits"] // 8))
    groups[name] = {"triangles": total(lambda p: p["vertices"]) // 3,
                    "originalVertices": total(lambda p: p["vertices"]), "indexedVertices": total(lambda p: p["stored"]),
                    "originalVertexBytes": total(lambda p: p["bytes"]), "originalIndexBytes": 0,
                    "indexedVertexBytes": total(lambda p: p["compactBytes"]) - indices, "indexedIndexBytes": indices,
                    "indexedTotalBytes": total(lambda p: p["compactBytes"])}
groups["total"] = {field: sum(g[field] for g in groups.values()) for field in groups["shadow"]}
write(root / "geometry" / "cost.json",
      {"chunks": len(packets["fixtures"]), "buffers": groups, "prepareMilliseconds": packets["times"],
       "collisionTriangles": sum(case["stats"]["collisionTriangles"] for case in packets["fixtures"])})
for name in ["indexed", "combined"]:
    folder = root / "frames" / name
    if not folder.is_dir():
        continue
    frames = []
    for p in sorted(folder.glob("*-*-*.json")):
        r = load(p)
        assert r["pixelDiff"]["pixels"] == r["repeatDiff"]["pixels"] == 0
        assert len(set(r["hashes"].values())) == 1
        assert r["negativeImageControl"]["pixels"] > 100
        s = r["stats"]
        assert s["baseline"]["frame"] == s["indexed"]["frame"]
        measurements = {}
        for label in ["baseline", "indexed"]:
            blocks = [b for b in r["blocks"] if b["mode"] == label]
            assert len(blocks) == 4 and all(b["stats"] == s[label]["frame"] for b in blocks)
            gpu = [b["gpuMs"] / b["frames"] for b in blocks if b.get("gpuMs") is not None]
            totals = s[label]["totals"]
            measurements[label] = {"completionMs": median(b["completionMs"] / b["frames"] for b in blocks),
                                   "validGpuBlocks": len(gpu), "gpuMs": median(gpu) if gpu else None,
                                   "stored": sum(x["stored"] for x in totals.values()),
                                   "cache16": sum(x["cache16"] for x in totals.values()),
                                   "cache32": sum(x["cache32"] for x in totals.values())}
        record = {"frame": p.stem, "device": r["device"], "seed": r["snap"]["seed"], "resolution": r["buffer"],
                  "sha256": r["hashes"], "negativeChangedPixels": r["negativeImageControl"]["pixels"],
                  "checkedAttributeWords": r["checkedWords"], "draws": s["indexed"]["frame"],
                  "measurements": measurements}
        frames.append(record)
    assert len(frames) == 12
    ratios = lambda k: [f["measurements"]["indexed"][k] / f["measurements"]["baseline"][k] for f in frames
                        if f["measurements"]["baseline"][k] and f["measurements"]["indexed"][k]]
    medians = {k: median(ratios(k)) if ratios(k) else None for k in ["completionMs", "gpuMs", "stored", "cache16", "cache32"]}
    pngs = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(folder.glob("*.png"))}
    for key in range(3):
        assert len({sha for n, sha in pngs.items() if n.startswith(f"{key}-1-960-")}) == 1
    write(folder / "summary.json", {"pairs": len(frames), "medianPairedRatios": medians, "pngs": pngs, "frames": frames})
