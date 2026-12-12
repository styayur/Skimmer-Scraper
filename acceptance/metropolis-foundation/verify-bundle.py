"""Check an extracted review ZIP against the three source trees and optionally the original dist."""
import argparse
import hashlib
import json
from pathlib import Path
import runpy
from zipfile import ZipFile


HERE = Path(__file__).resolve().parent
SOURCE = "eee5c1aad687e174492a7d265807f48c5ee2ee2b"
WEB = HERE / "packages" / "Metropolis-Phase1-Web-eee5c1a.zip"
EXPECTED = "a4cba1200724405a2434d2101d0ade02c0860e8d7b687593cb6b83325d4ebc62"


def verify(producer, solver, extracted, original=None):
    if not __debug__:
        raise RuntimeError("Run with Python assertions enabled")
    digest = hashlib.sha256(WEB.read_bytes()).hexdigest()
    if digest != EXPECTED:
        raise ValueError("Unexpected Web archive digest")
    with ZipFile(WEB) as web:
        names = set(web.namelist())
        if len(names) != len(web.infolist()) or web.testzip() is not None:
            raise ValueError("Duplicate or damaged ZIP members")
        for directory in [extracted] + ([original] if original else []):
            paths = {file.relative_to(directory).as_posix(): file
                     for file in directory.rglob("*") if file.is_file()}
            if set(paths) != names:
                raise ValueError(f"File list differs from the Web archive in {directory}")
            for name, file in paths.items():
                if web.read(name) != file.read_bytes():
                    raise ValueError(f"Different bytes in {name}")
        build = json.loads(web.read("build-info.json"))
        if build["sourceCommit"] != SOURCE or build["dirty"] is not False:
            raise ValueError("Unexpected build identity")
    game = HERE.parents[1]
    trust = game / "src/world/hybrid"
    pin = json.loads((trust / "pin.json").read_bytes())
    # The registry is imported as JSON and can have checkout-dependent line endings.
    # Keep the actual manifest, every asset and the hashed replay byte-exact.
    if json.loads((trust / "qualification.json").read_bytes()) != json.loads((solver / "qualification.json").read_bytes()):
        raise ValueError("Solver record differs from the game's trusted evidence")
    exchange = runpy.run_path(str(HERE / "verify-exchange.py"))["main"]
    record = exchange(producer, game / "public/worlds/metropolis", solver)
    bundled = exchange(producer, extracted / "worlds/metropolis", solver)
    if record != bundled or pin["manifestSha256"] != bundled["packageSha256"]:
        raise ValueError("Package identities differ")
    return {"web": WEB.name, "source": SOURCE, "sha256": digest, "files": len(names),
            "byteLength": WEB.stat().st_size, "originalDistCompared": bool(original),
            "recipeSource": pin["recipeSource"], "exchange": bundled}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("producer", "solver", "extracted"):
        parser.add_argument(key, type=Path)
    parser.add_argument("--original", type=Path, help="Optional full dist used to create this exact ZIP")
    print(json.dumps(verify(**vars(parser.parse_args())), indent=2))
