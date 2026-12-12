"""Recheck the frozen #115 evidence without installing or running the archived game."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import stat
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED


REPORT = "ed89a565a5c9f4118488bbf12eaa969c02e0e9d1"
PRODUCER = "272c0135d6fef314148c9458b402e142e03061e7"
SOLVER = "5f3c9907f49e8ce5cf72939ef79b9955b11d6ff5"
HISTORY = "acceptance/metropolis-foundation"
WORLD = "examples/vertical-core"
TRACE = "acceptance/vertical-core-phase1"
WEB = "packages/Metropolis-Phase1-Web-eee5c1a.zip"
# Only these reviewed Python files can run, including both runpy helpers.
PINS = {
    "verify-bundle.py": "364147dbc6c99e9354c40321ffed3038c350b8820f469f71b24ae3363614ac65",
    "verify-exchange.py": "9d55d28774583634642b4d4e15c54615cec0be6db1ed2b1a6fa2277c0d5c67b6",
    "verify-panel.py": "090117a027ebaf938df1f8b8cde094bfca92b0741032e4453bb88be80999a67d",
    "verify-records.py": "f2f07d26c920d4c829e8679273065d34594a3d22416cfa0ed7d42baee4144b9f",
    WEB: "a4cba1200724405a2434d2101d0ade02c0860e8d7b687593cb6b83325d4ebc62",
}


def check(ok, message):
    if not ok:
        raise ValueError(message)


def store(root, name, data):
    parts = name.split("/")
    for part in parts:
        check(re.fullmatch(r"[A-Za-z0-9_.-]+", part) and not part.endswith(".")
              and not re.fullmatch(r"CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9]", part.split(".")[0], re.I),
              f"Unsafe member {name!r}")
    target = root.joinpath(*parts)
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("xb") as output:
        output.write(data)


def snapshot(repo, commit, destination, *paths):
    """Materialize committed blobs only. Ignore untracked files and checkout EOL filters."""
    git = ["git", "--no-replace-objects", "-C", str(repo.resolve())]
    head = subprocess.check_output([*git, "rev-parse", "HEAD"]).decode().strip()
    check(head == commit, f"{repo} must be checked out at {commit}, found {head}")
    entries = subprocess.check_output([*git, "ls-tree", "-rz", commit, "--", *paths])
    with subprocess.Popen([*git, "cat-file", "--batch"], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE) as reader:
        for entry in entries.rstrip(b"\0").split(b"\0"):
            meta, name = entry.split(b"\t", 1)
            mode, kind, oid = meta.split()
            check(mode in (b"100644", b"100755") and kind == b"blob", f"Unexpected entry {name!r}")
            reader.stdin.write(oid + b"\n")
            reader.stdin.flush()
            actual, kind, size = reader.stdout.readline().split()
            check(actual == oid and kind == b"blob" and 0 <= int(size) <= 8 * 1024**2, "Invalid blob")
            data = reader.stdout.read(int(size))
            check(len(data) == int(size) and reader.stdout.read(1) == b"\n", "Incomplete Git response")
            store(destination, name.decode("ascii"), data)
        reader.stdin.close()
        check(reader.wait() == 0, "Could not read Git objects")


def unpack(web, output):
    with ZipFile(web) as archive:
        members = archive.infolist()
        check(len(members) == 117 and sum(m.file_size for m in members) == 15_579_591,
              "Unexpected Web archive inventory")
        seen = set()
        for member in members:
            name = member.filename
            check(name == member.orig_filename and name.casefold() not in seen
                  and member.compress_type == ZIP_DEFLATED and member.flag_bits == 0
                  and stat.S_ISREG(member.external_attr >> 16) and member.file_size <= 3 * 1024**2,
                  f"Invalid ZIP member {name!r}")
            seen.add(name.casefold())
            data = archive.read(member)
            check(len(data) == member.file_size, "Incomplete ZIP member")
            store(output, name, data)


def verify(args, work):
    game, producer, solver = work / "game", work / "producer", work / "solver"
    snapshot(args.history, REPORT, game, HISTORY, "public/worlds/metropolis",
             "src/world/hybrid/pin.json", "src/world/hybrid/qualification.json")
    snapshot(args.producer, PRODUCER, producer, WORLD)
    snapshot(args.solver, SOLVER, solver, TRACE)
    folder = game / HISTORY
    for name, digest in PINS.items():
        check(sha256((folder / name).read_bytes()).hexdigest() == digest, f"Pin mismatch for {name}")

    # Isolated interpreter, assertions on, no site packages or imported checkout modules.
    python = [sys.executable, "-I", "-S", "-B"]
    subprocess.run([*python, folder / "verify-records.py"], cwd=work, check=True)
    extracted = work / "extracted"
    unpack(folder / WEB, extracted)
    report = json.loads(subprocess.check_output(
        [*python, folder / "verify-bundle.py", producer / WORLD, solver / TRACE, extracted], cwd=work))
    original = json.loads((folder / "records/exchange-eee5c1a.json").read_bytes())
    # The historical operator also had the private build directory. CI only has the frozen ZIP.
    check(original["originalDistCompared"] is True and report["originalDistCompared"] is False
          and report == {**original, "originalDistCompared": False}, "Exchange receipt differs")
    print(json.dumps({"history": REPORT, "producer": PRODUCER, "solver": SOLVER,
                      "bundle": report, "performance": "UNRESOLVED"}, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("history", "producer", "solver"):
        parser.add_argument(name, type=Path)
    with TemporaryDirectory(prefix="vertical-core-") as directory:
        verify(parser.parse_args(), Path(directory))
