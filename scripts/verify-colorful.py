"""Verify two built-in worlds against both clean upstream checkouts and actual release bytes."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile


def require(ok, field):
    if not ok:
        raise ValueError(field)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def revision(root):
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=root).decode().strip()

    require(not git("status", "--porcelain", "--untracked-files=no"), f"Dirty source {root}")
    commit = git("rev-parse", "HEAD")
    require(re.fullmatch("[a-f0-9]{40}", commit), "Full source SHA required")
    return dict(commit=commit, version=read(root / "package.json")["version"],
                lockSha256=sha((root / "package-lock.json").read_bytes()))


def verify_zip(site, archive):
    files = {p.relative_to(site).as_posix(): p for p in site.rglob("*") if p.is_file()}
    with ZipFile(archive) as bundle:
        require(len(bundle.infolist()) == len(files) and set(bundle.namelist()) == set(files), "Web ZIP inventory")
        for name, file in files.items():
            require(bundle.read(name) == file.read_bytes(), f"Web ZIP differs at {name}")
    return len(files)


def verify(producer, solver, delivery, site):
    game = Path(__file__).resolve().parents[1]
    sources = {name: revision(root) for name, root in
               [("V2Wpro", producer), ("Jielliuq", solver), ("Skimmer-Scraper", game)]}
    prod, motion, client = sources.values()
    reference = read(solver / "verification/world-source.json")
    require((reference["repository"], reference["commit"], reference["version"]) ==
            ("styayur/V2Wpro", prod["commit"], prod["version"]), "Motion source pin")
    name = f"jielliuq-{motion['version']}.tgz"
    vendor = (game / "vendor" / name).read_bytes()
    require(vendor == (solver / "release" / name).read_bytes(), "Rebuilt Jielliuq archive differs")
    require((game / "public/contracts/hybrid-world-1.schema.json").read_bytes() ==
            (producer / "schema/hybrid-world-1.json").read_bytes(), "Schema")
    meta = read(site / "build-info.json")
    require(meta["sourceCommit"] == client["commit"] and meta["version"] == client["version"]
            and meta["dirty"] is False, "Web source")
    release = read(delivery / "release-manifest.json")
    require(release["sourceCommit"] == client["commit"] and release["version"] == client["version"]
            and release["toolchain"]["lockfileSha256"] == client["lockSha256"], "Release source")
    bundle = delivery / f"skimmer-scraper-v{client['version']}-static.zip"
    expected = {bundle.name, bundle.name.replace("-static.", "-source.")}
    require(len(release["assets"]) == 2 and {a["name"] for a in release["assets"]} == expected, "Build inventory")
    for asset in release["assets"]:
        path = delivery / asset["name"]
        require(asset["bytes"] == path.stat().st_size and asset["sha256"] == sha(path.read_bytes()), "Build digest")
    count = verify_zip(site, bundle)
    records = {}
    for name, folder, prefix in [("vertical-core", "metropolis", ""), ("verdant-abyss", "verdant-abyss", "verdant-")]:
        source = producer / "examples" / name
        trust = game / "src/world/hybrid"
        pin = read(trust / (prefix + "pin.json"))
        qualified = solver / "acceptance/colorful-worlds" / name
        require(pin["recipeSource"] == f"https://github.com/styayur/V2Wpro/tree/{prod['commit']}/examples/{name}"
                and pin["schemaSource"] == f"https://github.com/styayur/V2Wpro/blob/{prod['commit']}/schema/hybrid-world-1.json"
                and pin["qualificationSource"] == f"https://github.com/styayur/Jielliuq/blob/{motion['commit']}/acceptance/colorful-worlds/{name}/qualification.json",
                "Unexpected source URL")
        manifest = read(source / "manifest.json")
        manifest_sha = sha((source / "manifest.json").read_bytes())
        require(manifest_sha == pin["manifestSha256"] == reference[name]["manifestSha256"], "Manifest")
        inventory = {"manifest.json"}
        for asset in manifest["assets"]:
            require(re.fullmatch(r"assets/[a-f0-9]{64}\.(glb|splat|json)", asset["uri"]), "Asset path")
            data = (source / asset["uri"]).read_bytes()
            require(len(data) == asset["byteLength"] and sha(data) == asset["sha256"], asset["uri"])
            inventory.add(asset["uri"])
        for base in [source, game / "public/worlds" / folder, site / "worlds" / folder]:
            require({p.relative_to(base).as_posix() for p in base.rglob("*") if p.is_file()} == inventory, "Inventory")
            for path in inventory:
                require((base / path).read_bytes() == (source / path).read_bytes(), path)
        record = (qualified / "qualification.json").read_bytes()
        require(record == (trust / (prefix + "qualification.json")).read_bytes()
                and sha(record) == pin["qualificationSha256"] == reference[name]["qualificationSha256"], "Qualification")
        evidence = read(qualified / "evidence.json")
        q = json.loads(record)
        require(q["version"] == motion["version"] and q["identity"] == evidence["identity"]
                and q["replaySha256"] == evidence["replaySha256"] and q["source"] == evidence["source"]
                and q["fixedHz"] == 120 and q["bodyRadius"] == 3.2 and q["profile"] == "stock"
                and q["capabilities"] == ["static-surface"], "Stock qualification")
        if prefix:
            require((qualified / "schedules.json").read_bytes() ==
                    (game / "tests/fixtures/verdant-schedules.json").read_bytes(), "Flight inputs")
            require(evidence["manifestSha256"] == manifest_sha and len(evidence["routes"]) == 2 and
                    {r["id"] for r in evidence["routes"]} == {"riftline", "waterfall-veil"}, "Route records")
            for r in evidence["routes"]:
                require(r["replayResult"] == {"ok": True, "tick": r["ticks"]} and r["gateCount"] == 179
                        and r["finalPhase"] == "FLIGHT" and r["minSweepBoundM"] > 0
                        and r["lease"]["retired"] and r["lease"]["disposed"] == 1
                        and r["uncommandedExit"]["minSweepBoundM"] > 0
                        and r["uncommandedExit"]["phases"][-1]["phase"] == "FLIGHT", r["id"])
        else:
            require(evidence["finalPhase"] == "FLIGHT" and evidence["replayResult"]["ok"]
                    and evidence["disposed"] == 1 and evidence["minSampledHullClearanceM"] > 0, name)
        records[name] = dict(manifestSha256=manifest_sha, qualificationSha256=sha(record),
                             replaySha256=q["replaySha256"], identity=q["identity"],
                             evidenceSha256=sha((qualified / "evidence.json").read_bytes()))
    result = dict(sources=sources, worlds=records, vendorSha256=sha(vendor),
                  verifiedWebFiles=count, builds=release["assets"])
    (delivery / "compatibility.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf8", newline="\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("producer", "solver", "delivery", "site"):
        parser.add_argument(key, type=Path)
    verify(**vars(parser.parse_args()))
