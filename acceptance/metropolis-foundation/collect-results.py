"""Publish compact, lossless raw frame samples plus a portable evidence index."""
import argparse
import gzip
from hashlib import sha256
import json
from pathlib import Path
import shutil


def checksum(data):
    return sha256(data).hexdigest()


def collect(source, target, names):
    index = target / "index.json"
    previous = index.read_bytes() if index.exists() else b"[]"
    rows = json.loads(previous)
    if len(set(names)) != len(names) or any((target / name).exists() for name in names):
        raise FileExistsError("Each attempt needs a fresh case directory")
    if set(names) & {row["case"] for row in rows}:
        raise ValueError("An attempt is already in the archive")
    first = len(rows)
    for name in names:
        folder = source / name
        dest = target / name
        dest.mkdir(parents=True)
        report = json.loads((folder / "result.json").read_text(encoding="utf-8-sig"))
        row = {k: report.get(k) for k in ("status", "sha", "seconds", "query", "error", "performance", "lifecycle",
                                          "admission", "memoryBefore", "memoryAfter", "consoleErrors",
                                          "externalRequests", "webview2", "binarySha256", "launch")}
        row["case"] = name
        row["identity"] = report.get("identity")
        for when in ("start","end"):
            s = report.get(when) or {}
            row[when] = {k:s.get(k) for k in ("seed","worldFingerprint","world","render","mode","shieldImpacts","position","runTime")}
        row["files"] = {}
        for file in sorted(folder.rglob("*")):
            if not file.is_file():
                continue
            data = file.read_bytes()
            entry = file.relative_to(folder).as_posix()
            (dest / entry).parent.mkdir(parents=True, exist_ok=True)
            if entry in ("samples.json","result.json","skyline-cycles.json","cpuprofile.json"):
                entry += ".gz"
                (dest / entry).write_bytes(gzip.compress(data, mtime=0))
            elif file.suffix == ".png" and not name.startswith("final-"):
                continue
            else:
                shutil.copyfile(file, dest / entry)
            row["files"][entry] = checksum((dest / entry).read_bytes())
        rows.append(row)
    temporary = target / "index.json.partial"
    newline = "\r\n" if b"\r\n" in previous else "\n"
    temporary.write_text(json.dumps(rows,indent=2,ensure_ascii=False)+"\n",encoding="utf-8",newline=newline)
    temporary.replace(index)
    return rows[first:]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("target",type=Path)
    parser.add_argument("cases",nargs="+")
    args = parser.parse_args()
    rows = collect(args.source,args.target,args.cases)
    for row in rows:
        print(row["case"], row["status"], row.get("performance"))
