"""Read a public GitHub release through anonymous HTTP/1.1 and verify every asset."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import time

root = Path(__file__).resolve().parent
out = Path(sys.argv[1])
store = out / "parts"
assets = out / "assets"
store.mkdir(parents=True, exist_ok=True)
assets.mkdir(exist_ok=True)
product, = (p for p in json.loads((root / "published-products-and-alerts.json").read_bytes())["products"]
            if p["repository"] == "styayur/Skimmer-Scraper")
block = 16 * 1024 * 1024
work = [(asset, start, min(start + block, asset["bytes"]) - 1)
        for asset in product["downloads"] for start in range(0, asset["bytes"], block)]


def part_path(asset, start):
    return store / (asset["name"] + "." + str(start))


def read_part(job):
    asset, start, end = job
    output = part_path(asset, start)
    length = end - start + 1
    expected_header = f"206:bytes {start}-{end}/{asset['bytes']}"
    response_log = output.with_suffix(output.suffix + ".json")
    if output.exists() and output.stat().st_size == length and response_log.exists():
        previous = json.loads(response_log.read_bytes())
        if previous["response"] == expected_header:
            return previous
    errors = []
    for attempt in range(3):
        result = subprocess.run([
            "curl.exe", "--disable", "--http1.1", "--fail", "--silent", "--show-error", "--location",
            "--range", f"{start}-{end}", "--connect-timeout", "12", "--max-time", "90",
            "--write-out", "%{response_code}:%header{content-range}", "--output", str(output),
            asset["url"] + f"?qualificationRange={start}&attempt={attempt+1}",
        ], capture_output=True, text=True)
        header = result.stdout.strip()
        size = output.stat().st_size if output.exists() else 0
        if result.returncode == 0 and header == expected_header and size == length:
            proof = {"name": asset["name"], "start": start, "end": end, "bytes": size, "response": header,
                     "previousAttempts": errors}
            response_log.write_text(json.dumps(proof), encoding="utf-8")
            return proof
        errors.append({"exit": result.returncode, "response": header, "bytes": size, "message": result.stderr.strip()[:240]})
        time.sleep(1 + attempt)
    raise OSError(f"{asset['name']} {start}-{end}: {errors}")


receipts = []
verified_bytes = 0
with ThreadPoolExecutor(max_workers=6) as workers:
    futures = [workers.submit(read_part, job) for job in work]
    for future in as_completed(futures):
        receipt = future.result()
        receipts.append(receipt)
        verified_bytes += receipt["bytes"]
        if len(receipts) % 10 == 0 or len(receipts) == len(work):
            print(f"{len(receipts)}/{len(work)} HTTP ranges; {verified_bytes} bytes", flush=True)
for asset in product["downloads"]:
    result_hash = hashlib.sha256()
    final = assets / asset["name"]
    with final.open("wb") as dest:
        for start in range(0, asset["bytes"], block):
            with part_path(asset, start).open("rb") as src:
                for data in iter(lambda: src.read(1024 * 1024), b""):
                    result_hash.update(data)
                    dest.write(data)
    assert final.stat().st_size == asset["bytes"] and "sha256:" + result_hash.hexdigest() == asset["digest"], final
audit = {"source": product["tagCommit"], "tag": product["tag"], "release": product["url"],
         "finished": datetime.now(timezone.utc).isoformat(), "indexedBytes": verified_bytes,
         "transport": "Anonymous GitHub public download URLs using HTTP/1.1 with verified Content-Range",
         "assets": {a["name"]: {"bytes": a["bytes"], "sha256": a["digest"].removeprefix("sha256:")} for a in product["downloads"]},
         "ranges": sorted(receipts, key=lambda row: (row["name"], row["start"]))}
(out / "anonymous-download.json").write_text(json.dumps(audit, indent=2) + "\n", encoding="utf-8", newline="\n")
print(f"Verified {len(product['downloads'])} public files ({verified_bytes} bytes)", flush=True)
