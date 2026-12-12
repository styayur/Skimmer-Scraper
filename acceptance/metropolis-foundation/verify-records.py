"""Verify the current district's recorded offline play, installed client and hardware identities."""
import gzip
import json
from hashlib import sha256
from pathlib import Path
import runpy


ROOT = Path(__file__).resolve().parent


def read(path):
    data = path.read_bytes()
    return json.loads(gzip.decompress(data) if path.suffix == ".gz" else data)


def check(condition, label):
    if not condition:
        raise ValueError(label)


def verify():
    records = ROOT / "records"
    hw = ROOT / "hardware"
    bundle = read(records / "exchange-eee5c1a.json")
    source = bundle["source"]
    manifest = bundle["exchange"]["packageSha256"]
    zip_file = ROOT / "packages" / bundle["web"]
    check(sha256(zip_file.read_bytes()).hexdigest() == bundle["sha256"], "Web ZIP")
    check(manifest == read(ROOT.parents[1] / "src/world/hybrid/pin.json")["manifestSha256"], "Host pin")
    inputs = records / "zip-entry/eee5c1a"
    controls = read(inputs / "attempt-01.json")
    check(controls["source"] == source and controls["manifest"] == manifest, "Offline build")
    cases = controls["cases"]
    matrix = {(count, mode) for count in range(4) for mode in ("mesh", "hybrid")}
    check(len(cases) == 8 and {(c["count"], c["visual"]) for c in cases} == matrix, "Input matrix")
    identity = cases[0]["capture"]["physical"]
    check(identity["world"] == manifest and identity["fingerprint"] == 227248598
          and identity["triangles"] == 9772 and identity["deck"] == "arrival-deck", "District")
    for c in cases:
        check(c["status"] == "PASS" and not c["external"] and not c["errors"], "Offline input")
        check(c["capture"]["deployed"] == c["count"] and c["switched"]["stored"] == manifest
              and c["restored"]["stored"] == manifest, "Companions and archive")
        check(c["capture"]["splats"] == (7030 if c["visual"] == "hybrid" else 0)
              and c["switched"]["splats"] == 7030 - c["capture"]["splats"], "Visual toggle")
        check(c["afterClose"]["mode"] == "running" and c["afterClose"]["active"] != "world-close",
              "Keyboard handoff")
        for key, phase in (("capture", "GLIDING"), ("switched", "GLIDING"),
                           ("resumed", "DETACHING"), ("release", "FLIGHT"), ("restored", None)):
            check(c[key]["physical"] == identity and c[key]["impacts"] == 0, f"Physical identity at {key}")
            check(phase is None or c[key]["flight"] == phase, f"Motion at {key}")
    focus = read(inputs / "focus-01.json")
    check(focus["build"]["sourceCommit"] == source and len(focus["trials"]) == 12
          and all(t["mode"] == "running" and not t["menu"] for t in focus["trials"])
          and not any(e["event"] == "click" and e["hidden"] for e in focus["events"]), "Rapid close")
    win = records / "windows-eee5c1a"
    metadata = read(win / "run-metadata.json")
    verified = read(win / "verified-windows.json")
    portable = read(win / "portable-verified.json")
    client = verified["installedClientSha256"]
    check(metadata["run"]["head_sha"] == verified["source"] == portable["source"] == source
          and metadata["run"]["conclusion"] == "success"
          and metadata["artifacts"][0]["digest"] == verified["artifactDigest"]
          and portable["installerSha256"] == verified["installerSha256"]
          and portable["clientSha256"] == client, "Windows artifact and installed client")
    for mode, shot in verified["district"]["modes"].items():
        check(shot["manifestSha256"] == manifest and shot["engine"] == identity["engine"]
              and shot["spawn"] == identity["spawn"] and shot["collisionTriangles"] == identity["triangles"]
              and shot["draws"]["samplesPassed"] == (mode == "hybrid"), "WebView2 modes")
    for case in ("web-mesh-retry", "web-hybrid", "material-probe", "direct-endurance", "direct-full",
                 "direct-activation", "native-mesh", "native-hybrid"):
        folder = hw / ("final-focus-" + case)
        raw = read(folder / "result.json.gz")
        check(raw["status"] == "MEASURED" and raw["sha"] == source, case)
        if case.startswith("native-"):
            check(raw["binarySha256"] == client, "Native process")
        count = 0 if "mesh" in case else 7030
        for sample in read(folder / "samples.json.gz")["samples"]:
            check(sample["worldFingerprint"] == identity["fingerprint"]
                  and sample["collisionTriangles"] == identity["triangles"]
                  and sample["hybrid"]["count"] == count, case + " sample")
    window = read(records / "focus-foreground.json")
    check(len(window) == 343 and all(w["visible"] and not w["minimized"]
          and not w["foregroundProcess"] for w in window), "Passive Windows foreground observation")
    attempt = read(records / "focus-activation.json")
    check(len(attempt) == 343 and all(w["visible"] and not w["minimized"] and w["foregroundKnown"]
          and not w["foregroundProcess"] and w["activationResult"] is False for w in attempt),
          "Windows activation result")
    first = read(hw / "final-focus-direct-endurance/samples.json.gz")
    repeat = read(hw / "final-focus-direct-full/samples.json.gz")
    check(sum(t >= 500 for t in first["frames"]) == 46 and len(repeat["callbacks"]) == 33707,
          "Retained long frames and complete repeat")
    hybrid = hw / "final-focus-web-hybrid"
    cycles = read(hybrid / "skyline-cycles.json.gz")
    check(len(cycles) == 100 and all(r["cycle"] == i // 2 + 1 and r["enabled"] == (i % 2 == 0)
          and r["collisionTriangles"] == 9772 and r["fingerprint"] == 227248598
          and (r["enabled"] or (r["geometries"], r["textures"]) == (32, 25))
          for i, r in enumerate(cycles)), "Skyline cycles")
    released = read(hybrid / "result.json.gz")["lifecycle"]["released"]
    check(released["bvhBefore"] == 2 and released["bvhAfter"] == released["rootChildrenAfter"] == 0,
          "Retirement")
    materials = read(hw / "final-focus-material-probe/material-counts.json")
    check([m["accumulatorCount"] for m in materials] == [1, 0, 0, 0, 0, 0, 0], "Material counts")
    print("Verified 8 offline flights, 12 rapid closes, installed client, device identity and retirement.")


if __name__ == "__main__":
    runpy.run_path(str(ROOT / "verify-panel.py"))["inspect"](ROOT / "hardware")
    verify()
