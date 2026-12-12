"""Run the Phase 1 Web comparison serially on the physical display."""
import argparse
import json
from pathlib import Path
import subprocess


def measure(repo, dist, dest, query, seconds, city=False, cycles=0):
    sha = json.loads((dist / "build-info.json").read_text(encoding="utf-8-sig"))["sourceCommit"]
    args = ["node", str(Path(__file__).with_name("measure-flight.mjs")), "--repo",str(repo),
            "--dist",str(dist),"--sha",sha,"--output",str(dest),"--query",query,
            "--seconds",str(seconds),"--cycles",str(cycles)]
    if city:
        args.append("--city")
    result = subprocess.run(args, check=False)
    print(dest.name, result.returncode, flush=True)
    return result.returncode


def run(args):
    targets = []
    for mode in ["mesh","hybrid"]:
        targets.append((args.candidate, "district-" + mode, "district=vertical-core&visual="+mode,
                        60, True, 12 if mode == "hybrid" else 0))
    for theme, seconds in [("sakura",60),("dragonspine",45),("worldforge",45)]:
        query = "seed=334458&gen=4" + ("" if theme == "sakura" else "&theme="+theme)
        for tag, dist in [("stable",args.stable),("candidate",args.candidate)]:
            targets.append((dist,tag+"-"+theme,query,seconds,False,0))
    for _, name, *_ in targets:
        if (args.output / ("final-"+name)).exists():
            raise FileExistsError("Preserve the previous run: " + name)
    results = [measure(args.repo, dist, args.output/("final-"+name), query, duration, city, cycles)
               for dist, name, query, duration, city, cycles in targets]
    return max(results)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("repo","stable","candidate","output"):
        parser.add_argument("--"+key,required=True,type=Path)
    raise SystemExit(run(parser.parse_args()))
