"""Read both foreground periods and regenerate the four independent comparisons from the raw flights."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
from statistics import median
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("collection", type=Path)
parser.add_argument("comparator", type=Path)
parser.add_argument("destination", type=Path)
args = parser.parse_args()
root = args.collection.resolve()
out = args.destination.resolve()
out.mkdir(parents=True, exist_ok=True)


def read(path):
    return json.loads(path.read_bytes())


def write(name, data):
    (out/name).write_text(json.dumps(data, indent=2, ensure_ascii=False)+"\n", encoding="utf-8", newline="\n")


def digest(path):
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def stamp(text):
    return datetime.fromisoformat(text)


def compare(mode, left, right):
    process = subprocess.run(["node", str(args.comparator.resolve()), mode, str(root/left), str(root/right)],
                             capture_output=True, check=False)
    if not process.stdout.strip():
        raise RuntimeError(process.stderr.decode("utf-8", errors="replace"))
    result = json.loads(process.stdout)
    assert result["mode"] == mode
    if mode == "--regression":
        assert process.returncode == (0 if all(result["limits"].values()) else 1)
    else:
        process.check_returncode()
    return result


plan = read(root/"protocol.json")
for receipt in ("period-1-released.json", "budgets-released.json", "period-2-released.json"):
    record = read(root/receipt)
    assert record["state"] == "foreground released" and record["source"] == plan["source"]

ledger = read(root/"ledger.json")
pairs = []
evidence = {}
verdict = True


def measured_leg(label):
    folder = root/label
    data = read(folder/"result.json")
    raw = folder/"samples.json.gz"
    adc = root/(label+".adlx.jsonl")
    state = read(root/(label+".adlx-status.json"))
    assert state["sha256"] == plan["adlx"]["sha256"]
    assert state["intervalMs"] == plan["adlx"]["intervalMs"]
    start = stamp(data["measuredStartedUtc"]).timestamp()*1000
    end = stamp(data["measuredFinishedUtc"]).timestamp()*1000
    with adc.open(encoding="utf-8-sig") as stream:
        rows = [json.loads(line) for line in stream if line.strip()]
    sensors = []
    for row in rows:
        if row.get("record") != "sample":
            continue
        at = row["unixMs"]
        if start <= at and at + row.get("readUs", 0)/1000 <= end:
            sensors.append(row)
    medians = {}
    for field in ("clockMHz", "temperatureC", "powerW", "activityPct"):
        values = [s["fields"][field]["value"] for s in sensors if s["fields"][field].get("state") == "ok"]
        medians[field] = {"count":len(values), "median":median(values) if values else None}
    return {"label":label, "source":data["sourceCommit"], "platform":data["platform"], "start":data["measuredStartedUtc"],
            "end":data["measuredFinishedUtc"], "simSeconds":data["flightSeconds"], "wallSeconds":data["wallMs"]/1000,
            "meanFps":data["meanFps"], "p95Ms":data["frameMs"]["p95"], "focusLost":data["focus"]["lost"],
            "focusSamples":data["focus"]["samples"], "musicPlayingSamples":data["musicPlayingSamples"],
            "sampleCount":data["sampleCount"], "companionCount":data["settings"]["companions"],
            "scriptedCrossings":data["scriptedCrossings"], "resultSha256":digest(folder/"result.json"),
            "rawFlightSha256":digest(raw), "sensorFileSha256":digest(adc), "sensorExit":state.get("code"),
            "sensorReadsEntirelyInWindow":len(sensors), "sensors":medians}


for period, planned_blocks in enumerate(plan["periods"], 1):
    for block, spec in enumerate(planned_blocks, 1):
        platform = spec["platform"]
        rows = [e for e in ledger if (e["period"], e["block"]) == (period, block)]
        eligible = []
        for rd in sorted({r["round"] for r in rows}):
            finished = [r for r in rows if r["round"] == rd and r["code"] == 0]
            if len(finished) != 2:
                continue
            early, late = finished
            assert [early["side"], late["side"]] == spec["order"]
            separation = (stamp(late["measuredStart"])-stamp(early["measuredEnd"])).total_seconds()
            if 0 <= separation <= plan["maxWithinPairMeasuredGapSeconds"]:
                eligible.append((early, late, separation))
        assert len(eligible) == 1, f"{period} {platform}: {len(eligible)} complete eligible pairs"
        first, last, gap = eligible[0]
        legs = {row["side"]: measured_leg(row["label"]) for row in (first, last)}
        assert legs["stock"]["source"] == plan["stock"] and legs["final"]["source"] == plan["source"]
        result = compare("--regression", legs["stock"]["label"], legs["final"]["label"])
        passed = all(result["limits"].values())
        verdict = verdict and passed
        name = f"period-{period}-{platform}.json"
        write(name, result)
        evidence[name] = digest(out/name)
        pairs.append({"period":period, "platform":platform, "order":spec["order"], "gapSeconds":gap,
                      "fpsChangePercent":100*result["fpsChange"], "p95ChangePercent":100*result["p95Change"],
                      "meanPassed":result["limits"]["fpsPassed"], "p95Passed":result["limits"]["p95Passed"],
                      "legs":legs, "comparison":name})

budgets = {r["platform"]:r for r in read(root/"budget-ledger.json") if r["code"] == 0}
assert set(budgets) == {"web", "windows"}
budget = compare("--budget", budgets["web"]["label"], budgets["windows"]["label"])
write("kinetic-budget.json", budget)
evidence["kinetic-budget.json"] = digest(out/"kinetic-budget.json")
detail = {}
for platform, row in budgets.items():
    data = read(root/row["label"]/"result.json")
    assert data["sourceCommit"] == plan["source"] and data["seconds"] == 180
    detail[platform] = {"flight":measured_leg(row["label"]), "bufferEntries":data["bufferEntries"],
                        "bufferMs":data["bufferMs"], "resources":data["resources"]}
invalid = [{k:e.get(k) for k in ("label","period","block","round","position","side","code","reason","unstartedAdmission")}
           for e in ledger if e["code"] != 0]
write("readback.json", {"checkedUtc":datetime.now(timezone.utc).isoformat(), "stock":plan["stock"],
    "source":plan["source"], "protocol":plan["reviewedProtocol"], "collectionProtocolSha256":digest(root/"protocol.json"),
    "comparatorSha256":digest(args.comparator), "limits":plan["limits"], "pairs":pairs, "budgetFlights":detail,
    "invalidOrUnstarted":invalid, "comparisonFiles":evidence, "allRegressionLimitsMet":verdict})
print(json.dumps({"source":plan["source"], "pairs":len(pairs), "resourceFlights":len(detail),
                  "allRegressionLimitsMet":verdict, "readbackSha256":digest(out/"readback.json")}))
