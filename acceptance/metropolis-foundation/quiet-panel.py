"""Compare the reviewed Web build and an optional rendering experiment on a quiet display."""
import argparse
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import time


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def idle(cpu):
    began = time.monotonic()
    while True:
        first = cpu.ticks()
        time.sleep(5)
        utilization = cpu.utilization(first, cpu.ticks())
        if utilization < 25:
            return {"idleBusyPercent": utilization, "waitSeconds": time.monotonic() - began}
        if time.monotonic() - began > 1200:
            raise RuntimeError("No five-second quiet interval within twenty minutes")
        time.sleep(10)


def run(args):
    root = Path(__file__).parent
    counter = args.repo / "scripts/qualification/host_cpu.py"
    cpu = load("host_cpu", counter)
    panel = load("panel", root / "run-panel.py")
    cases = [("hybrid-control-a", args.candidate), ("hybrid-scope-a", args.experiment),
             ("hybrid-scope-b", args.experiment), ("hybrid-control-b", args.candidate),
             ("sakura-stable-a", args.stable), ("sakura-candidate-a", args.candidate),
             ("sakura-candidate-b", args.candidate), ("sakura-stable-b", args.stable)]
    for name, dist in cases:
        dest = args.output / ("final-quiet-" + name)
        if dest.exists():
            raise FileExistsError(dest)
        headroom = idle(cpu)
        print(name, headroom, flush=True)
        telemetry = subprocess.Popen([sys.executable, str(counter), "68"], stdout=subprocess.PIPE)
        city = name.startswith("hybrid")
        query = "district=vertical-core&visual=hybrid" if city else "seed=334458&gen=4"
        cycles = 24 if name == "hybrid-control-b" else 0
        result = panel.measure(args.repo, dist, dest, query, 60, city, cycles)
        data, _ = telemetry.communicate()
        (dest / "host-context.json").write_text(json.dumps(headroom) + "\n", encoding="utf-8")
        if telemetry.returncode == 0:
            (dest / "host-cpu.json").write_bytes(data)
        if result:
            return result
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("repo", "stable", "candidate", "experiment", "output"):
        parser.add_argument("--" + key, required=True, type=Path)
    raise SystemExit(run(parser.parse_args()))
