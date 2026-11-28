"""Preserve Chromium response headers and independently hash public Pages responses after flight."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from urllib.parse import urljoin, urlsplit


protocol, evidence = map(Path, sys.argv[1:])
out = evidence / "headers"
out.mkdir()
producer_url = "https://styayur.github.io/V2Wpro/"
game_url = "https://styayur.github.io/Skimmer-Scraper/"
binding = json.loads((evidence / "provenance.json").read_bytes())
world = f"https://raw.githubusercontent.com/styayur/V2Wpro/{binding['producer']}/examples/switchyard.glb"

def write(name, value):
    (out / name).write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")

responses = []
if protocol.exists():
    with protocol.open(encoding="utf-8", errors="replace") as stream:
        for line in stream:
            if '"Network.responseReceived"' not in line:
                continue
            start = line.find("{")
            try:
                event, _ = json.JSONDecoder().raw_decode(line[start:])
            except ValueError:
                continue
            if event.get("method") != "Network.responseReceived":
                continue
            params = event["params"]
            response = params["response"]
            url = response["url"]
            if not (url.startswith((producer_url, game_url)) or url == world):
                continue
            responses.append({"timestamp": params["timestamp"], "requestId": params["requestId"],
                              "type": params["type"], **{k: response[k] for k in
                              ("url", "status", "statusText", "protocol", "headers", "fromDiskCache",
                               "fromServiceWorker", "headersText") if k in response}})
write("browser-responses.json", responses)
receipt_path = evidence / "public/handoff.json"
if not receipt_path.exists():
    if protocol.exists():
        for line in protocol.read_text(encoding="utf-8", errors="replace").splitlines()[-45:]:
            if "pw:protocol" not in line:
                print(line, file=sys.stderr)
    raise SystemExit("Public flight did not produce a completed receipt")
receipt = json.loads(receipt_path.read_bytes())
entry = urljoin(game_url, receipt["binary"]["url"])
assert entry.startswith(game_url + "assets/") and receipt["requests"] == [{"method":"GET","url":world}]

# This second measurement contacts only the public Pages origins, after the browser flight.
endpoints = {"inspector": producer_url, "producer-manifest": urljoin(producer_url, "build-manifest.json"),
             "game": game_url, "game-manifest": urljoin(game_url, "build-info.json"), "entry": entry}
captures = {}
with tempfile.TemporaryDirectory() as scratch:
    for label, url in endpoints.items():
        body = Path(scratch) / label
        header = label + ".http1.headers"
        status = subprocess.check_output(["curl", "--proto", "=https", "--http1.1", "--silent", "--show-error",
            "--fail", "--max-time", "45", "--header", "Cache-Control: no-cache", "--dump-header", str(out / header),
            "--output", str(body), "--write-out", "%{http_code}", url], text=True)
        assert status == "200", (label, status)
        data = body.read_bytes()
        captures[label] = {"url": url, "status": int(status), "headers": header,
                           "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        if label.endswith("-manifest"):
            (out / (label + ".json")).write_bytes(data)
write("http1-responses.json", captures)
assert captures["entry"]["sha256"] == receipt["binary"]["sha256"]
assert captures["entry"]["bytes"] == receipt["binary"]["bytes"]
assert json.loads((out / "game-manifest.json").read_bytes())["sourceCommit"] == binding["game"]
assert json.loads((out / "producer-manifest.json").read_bytes())["commit"] == binding["producer"]
urls = {r["url"] for r in responses if r["status"] == 200}
assert {entry, world, receipt["handoff"], producer_url + "?world=topogenesis"} <= urls, sorted(urls)
assert all(urlsplit(url).scheme == "https" for url in urls)
