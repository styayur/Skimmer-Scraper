"""Archive an existing clean, source-identified Web build with deterministic zip metadata."""
import argparse
import json
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dist",type=Path)
    parser.add_argument("destination",type=Path)
    parser.add_argument("sha")
    args = parser.parse_args()
    info = json.loads((args.dist/"build-info.json").read_bytes())
    assert info["sourceCommit"] == args.sha and info["dirty"] is False
    with ZipFile(args.destination, "x", compression=ZIP_DEFLATED, compresslevel=9) as bundle:
        for file in sorted(args.dist.rglob("*")):
            if file.is_file():
                entry = ZipInfo(file.relative_to(args.dist).as_posix(), (1980, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                bundle.writestr(entry, file.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(args.destination) as bundle:
        assert bundle.testzip() is None
        assert json.loads(bundle.read("build-info.json")) == info
    print(sha256(args.destination.read_bytes()).hexdigest(), args.destination.name)
