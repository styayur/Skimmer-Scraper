"""Repeat the district and reverse any out-of-budget reference pairs on the same display."""
import argparse
import importlib.util
import json
from pathlib import Path
import subprocess
import sys


def read_performance(folder):
    report = json.loads((folder / "result.json").read_bytes())
    if report["status"] != "MEASURED":
        raise ValueError(f"Original measurement did not complete: {folder}")
    return report["performance"]


def main(args):
    spec = importlib.util.spec_from_file_location("panel", Path(__file__).with_name("run-panel.py"))
    panel = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(panel)
    cases = [(args.candidate, "hybrid", "district=vertical-core&visual=hybrid", 60, True, 12)]
    for theme, seconds in [("sakura", 60), ("dragonspine", 45), ("worldforge", 45)]:
        stable = read_performance(args.output / ("final-stable-" + theme))
        new = read_performance(args.output / ("final-candidate-" + theme))
        if new["meanFps"] >= 0.95 * stable["meanFps"] and new["p95Ms"] <= 1.1 * stable["p95Ms"]:
            continue
        query = "seed=334458&gen=4" + ("" if theme == "sakura" else "&theme=" + theme)
        for tag, dist in [("candidate", args.candidate), ("stable", args.stable)]:
            cases.append((dist, tag + "-" + theme, query, seconds, False, 0))
    for dist, name, query, seconds, city, cycles in cases:
        dest = args.output / ("final-repeat-" + name)
        counter = args.repo / "scripts/qualification/host_cpu.py"
        if dest.exists():
            raise FileExistsError(dest)
        process = subprocess.Popen([sys.executable, str(counter), str(seconds + 8)], stdout=subprocess.PIPE)
        result = panel.measure(args.repo, dist, dest, query, seconds, city, cycles)
        cpu_data, _ = process.communicate()
        if process.returncode == 0 and cpu_data:
            (dest / "host-cpu.json").write_bytes(cpu_data)
        if result:
            return result
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("repo", "stable", "candidate", "output"):
        parser.add_argument("--" + key, required=True, type=Path)
    raise SystemExit(main(parser.parse_args()))
