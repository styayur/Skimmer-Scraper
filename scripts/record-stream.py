"""Record production flights using a pinned, clean V2Wpro checkout and Playwright Chromium."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import signal
import subprocess
from stream_evidence import FRAME_SOURCE, HORIZONS_VERSIONS, ROUTES, recorder_hash, route_summary, verify_build

parser = argparse.ArgumentParser()
parser.add_argument("producer", type=Path)
parser.add_argument("site", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("route", choices=ROUTES)
args = parser.parse_args()
site, out, name = args.site.resolve(), args.output.resolve(), args.route
metadata = json.loads((site / "build-info.json").read_bytes())
verify_build(metadata)
if out.exists():
    raise FileExistsError(f"Each capture needs a fresh directory: {out}")
producer = args.producer.resolve()
dirty = subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=no"], cwd=producer, text=True)
if dirty:
    raise ValueError("Tracked producer changes (check LF checkout before npm ci):\n" + dirty[:800])
current = metadata["version"] in HORIZONS_VERSIONS
if current and subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=producer, text=True).strip() != FRAME_SOURCE:
    raise ValueError("Expected V2Wpro " + FRAME_SOURCE)
recorder = "tools/stream-flight.js" if current else (
    "tools/stream-contact.js" if name == "contact" else "tools/stream-pilot.js")
identity = sha256((producer / recorder).read_bytes()).hexdigest()
if identity != recorder_hash(name, metadata):
    raise ValueError(f"Unexpected {recorder} bytes {identity}. Use an LF checkout")
theme = {"contact": "estuary", "turns": "v2w091-estuary", "shaft": "v2w091-luminous-subterra"}[name]
env = {k: v for k, v in os.environ.items()
       if k not in ("REVIEW_HEAD", "FUSION_PROJECT", "BOOST_TURN", "SWEEP", "LATERAL", "WEAVE")}
command = ["node", recorder, site, name, out] if current else [
    "node", recorder, site, theme, "8131", out, "1000" if name == "shaft" else "10000"]
# Bound the entire process tree, including browser and encoder. The new
# recorder also aborts a stalled phase without waiting for this wall limit.
process = subprocess.Popen(command, cwd=producer, env={**env, "RECORD": "1"}, start_new_session=os.name != "nt")
try:
    status = process.wait(timeout=1800 if current else 600)
    if status:
        raise subprocess.CalledProcessError(status, command)
finally:
    if os.name != "nt":
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
    elif process.poll() is None:
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(process.pid)], check=False)
    process.wait()
trace, video = [(out / path).read_bytes() for path in ROUTES[name]]
receipt = dict(route=name, sourceCommit=metadata["sourceCommit"], recorderSha256=identity,
               traceSha256=sha256(trace).hexdigest(), recordingSha256=sha256(video).hexdigest())
with (out / "receipt.json").open("x", encoding="utf8") as f:
    json.dump(receipt, f, indent=2)
print(route_summary(name, trace, video, metadata, receipt))
