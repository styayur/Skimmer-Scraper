"""Compare the producer package, embedded game data and independently measured solver record."""
import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import struct


def digest(data):
    return sha256(data).hexdigest()


def numeric_digest(values):
    assert all(math.isfinite(x) for x in values)
    return digest(struct.pack("<" + "d" * len(values), *(0 if x == 0 else x for x in values)))


def gltf(data):
    magic, version, total, length, kind = struct.unpack_from("<4sIII4s", data)
    assert (magic, version, total, kind) == (b"glTF", 2, len(data), b"JSON")
    return json.loads(data[20:20+length])


def main(producer, game, record_dir):
    manifest_bytes = (producer / "manifest.json").read_bytes()
    assert (game / "manifest.json").read_bytes() == manifest_bytes
    manifest = json.loads(manifest_bytes)
    by_role = {}
    for asset in manifest["assets"]:
        rel = Path(asset["uri"])
        assert len(rel.parts) == 2 and rel.parts[0] == "assets" and rel.stem == asset["sha256"]
        compiled = (producer / rel).read_bytes()
        assert compiled == (game / rel).read_bytes()
        assert digest(compiled) == asset["sha256"] and len(compiled) == asset["byteLength"]
        assert asset["role"] not in by_role
        by_role[asset["role"]] = (asset, compiled)
    collision, solid = by_role["collision"]
    topology, routes = by_role["motion"]
    meshes = gltf(by_role["mesh"][1])
    physical_nodes = [n for n in gltf(solid)["nodes"] if "mesh" in n]
    assert all(n["extras"]["collisionOnly"] for n in physical_nodes)
    surface_ids = {n["extras"]["surfaceId"] for n in physical_nodes}
    assert len(surface_ids) == len(physical_nodes)
    flight_routes = json.loads(routes)["routes"]
    assert all(r["surfaceId"] in surface_ids for r in flight_routes)
    assert all(n.get("extras", {}).get("skimmerRole") == "DECORATION" for n in meshes["nodes"] if "mesh" in n)
    identity = {k: manifest[k] for k in ("worldId", "worldVersion", "seed")}
    spawn = manifest["spawn"]
    identity.update(collisionSha256=digest(solid), motionSha256=digest(routes),
                    transformSha256=numeric_digest(collision["transform"]),
                    spawnSha256=numeric_digest(spawn["position"] + spawn["toward"]))
    qualification = json.loads((record_dir / "qualification.json").read_bytes())
    replay = (record_dir / "replay.json").read_bytes()
    assert qualification["identity"] == identity
    assert qualification["replaySha256"] == digest(replay)
    assert qualification["fixedHz"] == 120 and qualification["capabilities"] == ["static-surface"]
    replay_evidence = json.loads((record_dir / "evidence.json").read_bytes())
    assert replay_evidence["identity"] == identity and replay_evidence["source"] == qualification["source"]
    assert replay_evidence["finalPhase"] == "FLIGHT" and replay_evidence["minSampledHullClearanceM"] > 0
    return dict(packageSha256=digest(manifest_bytes), physicsIdentity=identity, replaySha256=digest(replay),
                engineSource=qualification["source"], surfaceIds=len(surface_ids), routes=len(flight_routes),
                assetBytes={role: len(blob) for role, (_, blob) in by_role.items()},
                optionalSplatCount=len(by_role["splat"][1]) // 32, status="PASS")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("producer", "game", "record_dir"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    print(json.dumps(main(**vars(args)), indent=2))
