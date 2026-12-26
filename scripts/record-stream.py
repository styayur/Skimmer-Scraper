"""Record production flights using a pinned, clean V2Wpro checkout and Playwright Chromium."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import subprocess
from stream_evidence import ROUTES, CONTACT, PILOT, route_summary, verify_build

parser = argparse.ArgumentParser()
parser.add_argument("producer", type=Path)
parser.add_argument("site", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("route", choices=ROUTES)
args = parser.parse_args()
site, out, name = args.site.resolve(), args.output.resolve(), args.route
metadata = json.loads((site / "build-info.json").read_bytes())
verify_build(metadata)
if out.exists() or subprocess.check_output(["git", "status", "--porcelain", "--untracked-files=no"], cwd=args.producer):
    raise ValueError("Expected a new output directory and clean producer source")
contact = name == "contact"
recorder = "tools/stream-contact.js" if contact else "tools/stream-pilot.js"
identity = sha256((args.producer / recorder).read_bytes()).hexdigest()
if identity != (CONTACT if contact else PILOT):
    raise ValueError("V2Wpro recorder bytes changed")
theme = {"contact": "estuary", "turns": "v2w091-estuary", "shaft": "v2w091-luminous-subterra"}[name]
env = {k: v for k, v in os.environ.items()
       if k not in ("REVIEW_HEAD", "FUSION_PROJECT", "BOOST_TURN", "SWEEP", "LATERAL", "WEAVE")}
subprocess.run(["node", recorder, site, theme, "8131", out, "1000" if name == "shaft" else "10000"],
               cwd=args.producer, env={**env, "RECORD": "1"}, check=True, timeout=600)
trace, video = [(out / path).read_bytes() for path in ROUTES[name]]
receipt = dict(route=name, sourceCommit=metadata["sourceCommit"], recorderSha256=identity,
               traceSha256=sha256(trace).hexdigest(), recordingSha256=sha256(video).hexdigest())
with (out / "receipt.json").open("x", encoding="utf8") as f:
    json.dump(receipt, f, indent=2)
print(route_summary(name, trace, video, metadata, receipt))
