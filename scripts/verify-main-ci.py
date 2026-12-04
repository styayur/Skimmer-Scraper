import argparse
import json
import re
import sys


def verify(payload, source, repository):
    if not re.fullmatch(r"[0-9a-f]{40}", source):
        raise ValueError("Expected a complete source SHA")
    runs = [
        run for run in payload["workflow_runs"]
        if run["head_sha"] == source
        and run["head_branch"] == "main"
        and run["event"] in ("push", "workflow_dispatch")
        and run["path"] == ".github/workflows/ci.yml"
        and run["repository"]["full_name"] == repository
        and run["head_repository"]["full_name"] == repository
    ]
    if not runs:
        raise ValueError("No CI run qualifies this exact main source")
    latest = max(runs, key=lambda run: (run["id"], run["run_attempt"]))
    if latest["status"] != "completed" or latest["conclusion"] != "success":
        raise ValueError("The latest CI run for this main source must complete successfully")
    return {key: latest[key] for key in ("id", "run_attempt", "head_sha", "event", "html_url")}


def main():
    parser = argparse.ArgumentParser(description="Require successful CI for the exact main source.")
    parser.add_argument("--source", required=True)
    parser.add_argument("--repository", required=True)
    options = parser.parse_args()
    try:
        result = verify(json.load(sys.stdin), options.source, options.repository)
    except (KeyError, TypeError, ValueError) as error:
        raise SystemExit(str(error)) from error
    print(json.dumps(result))


if __name__ == "__main__":
    main()
