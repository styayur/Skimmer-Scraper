"""Reproduce the two original 901s Windows comparisons from their intact receipts and samples."""
import gzip
import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path
from statistics import median

root=Path(sys.argv[1])
def collect(name):
    p=root/name
    receipt=json.loads((p/"result.json").read_bytes())
    compressed=(p/"samples.json.gz").read_bytes()
    assert hashlib.sha256(compressed).hexdigest()==receipt["rawSha256"]
    raw=json.loads(gzip.decompress(compressed))
    frames=raw["frameIntervalsMs"]
    assert len(frames)==receipt["frames"] and abs(1000*len(frames)/sum(frames)-receipt["meanFps"])<1e-7
    bins=defaultdict(list)
    for r in raw["samples"]:
        if r["buffering"] or r["gpuMs"] is None or r["gpuMs"]<=0:continue
        key=tuple(r[k] for k in ("seed","calls","triangles","renderObjects","collisionTriangles","loadedChunks"))
        bins[key].append(r["gpuMs"])
    cpu=receipt["rendererThreadCpu"]["seconds"]
    info={"source":receipt["sourceCommit"],"sampleSHA256":receipt["rawSha256"],"entrySHA256":receipt["identity"]["entrySha256"],
          "fps":receipt["meanFps"],"p95ms":receipt["frameMs"]["p95"],"frames":len(frames),
          "start":receipt["measuredStartedUtc"],"finish":receipt["measuredFinishedUtc"],"settings":receipt["settings"],
          "threadMsPerFrame":cpu["ThreadTime"]*1000/len(frames),"scriptMsPerFrame":cpu["ScriptDuration"]*1000/len(frames),
          "gpuMedianMs":median(v for bucket in bins.values() for v in bucket)}
    return bins,info

out=[]
for stock,final in [("p1-b2-r1-l2-a1-windows-stock","p1-b2-r1-l1-a1-windows-final"),("p2-b1-r1-l1-a1-windows-stock","p2-b1-r1-l2-a1-windows-final")]:
    a,ai=collect(stock)
    b,bi=collect(final)
    keys=sorted(a.keys()&b.keys())
    ratios=[median(b[k])/median(a[k]) for k in keys]
    out.append({"stock":ai,"final":bi,"order":"final then stock" if bi["start"]<ai["start"] else "stock then final",
                "workMatchedGroups":len(keys),"matchedGpuMsRatio":median(ratios),"groupsAboveOne":sum(v>1 for v in ratios),
                "fpsChangePercent":100*(bi["fps"]/ai["fps"]-1),"p95ChangePercent":100*(bi["p95ms"]/ai["p95ms"]-1)})
Path(sys.argv[2]).write_text(json.dumps(out,indent=2)+"\n",encoding="utf8")
for r in out:print(r["order"],r["workMatchedGroups"],r["matchedGpuMsRatio"],r["fpsChangePercent"],r["p95ChangePercent"],[round(r[k]["threadMsPerFrame"],3) for k in ("stock","final")])
