"""Run a fresh source-identified game build through the Web or Windows device panel."""
import argparse
import json
from pathlib import Path
import re
import subprocess


def run(args):
    scripts = Path(__file__).parent
    if not re.fullmatch(r"[a-z0-9-]+", args.series):
        raise ValueError("Use a simple name for the panel")
    sha = json.loads((args.dist / "build-info.json").read_bytes())["sourceCommit"]
    prefix = ["node", str(scripts / "measure-flight.mjs"), "--repo", str(args.repo), "--dist",
              str(args.dist), "--sha", sha, "--city"]
    env_name = "web"
    if args.windows:
        provenance = json.loads((args.windows / "portable-verified.json").read_bytes())
        if provenance["source"] != sha:
            raise ValueError("Web and native sources differ")
        prefix += ["--exe", str(args.windows / "portable" / "skimmer-scraper.exe"),
                   "--exeSha", provenance["clientSha256"]]
        env_name = "native"
    for mode in ("mesh", "hybrid"):
        dest = args.output / f"final-{args.series}-{env_name}-{mode}"
        extra = ["--cycles", "50"] if not args.windows and mode == "hybrid" else []
        subprocess.run(prefix + ["--seconds", "60", "--query", "district=vertical-core&visual=" + mode,
                                  "--output", str(dest)] + extra, check=True)
    if args.windows:
        return
    subprocess.run(prefix + ["--seconds", "30", "--query", "district=vertical-core&visual=hybrid",
                              "--cycles", "6", "--materials", "--output",
                              str(args.output / f"final-{args.series}-material-probe")],check=True)
    subprocess.run(["node", str(scripts / "same-window.mjs"), "--repo", str(args.repo),
                    "--stable", str(args.stable), "--candidate", str(args.dist), "--series",
                    args.series+"-window", "--output", str(args.output)],check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("repo", "dist", "output"):
        parser.add_argument("--" + arg, type=Path, required=True)
    parser.add_argument("--series", required=True)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--stable", type=Path, help="Run Web and compare these stable release files")
    group.add_argument("--windows", type=Path, help="Run the exact verified Windows client from this folder")
    run(parser.parse_args())
