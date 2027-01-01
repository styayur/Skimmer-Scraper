"""Collect notices from the Windows Cargo.lock resolution before bundling."""
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
data = json.loads(subprocess.check_output([
    "cargo", "metadata", "--locked", "--manifest-path", str(ROOT/"src-tauri/Cargo.toml"),
    "--format-version", "1", "--filter-platform", "x86_64-pc-windows-msvc",
]))
resolved = {node["id"] for node in data["resolve"]["nodes"]}
notices = ["Skimmer-Scraper Windows desktop dependency notices\n"]
texts = {}
missing = set()
for package in sorted(data["packages"], key=lambda p: (p["name"], p["version"])):
    if package["id"] not in resolved or not package["source"]:
        continue
    base = Path(package["manifest_path"]).parent
    files = sorted(p for p in base.iterdir() if p.is_file() and p.name.upper().startswith(("LICENSE", "LICENCE", "COPYING", "NOTICE", "COPYRIGHT")))
    if package["license_file"]:
        extra = base / package["license_file"]
        if extra.is_file() and extra not in files:
            files.append(extra)
    label = package["name"]+" "+package["version"]
    notices.append(label+" | "+(package["license"] or "see bundled license")+" | "+(package["repository"] or "https://crates.io/crates/"+package["name"]))
    for file in files:
        body = file.read_text(encoding="utf-8",errors="replace").strip()
        if body:
            texts.setdefault(body, []).append(label+" / "+file.name)
    if not files:
        missing.add(label)
    if label == "webview2-com-sys 0.39.1":
        loader = base / "x64/WebView2LoaderStatic.lib"

# Recheck the pinned supplements when the source crates or loader change.
if missing != {
    "alloc-stdlib 0.3.0", "selectors 0.38.0", "webview2-com 0.39.1",
    "webview2-com-macros 0.8.1", "webview2-com-sys 0.39.1",
}:
    raise SystemExit(f"Review crates without license files: {sorted(missing)}")
references = {ref for refs in texts.values() for ref in refs}
if not {"alloc-no-stdlib 3.0.0 / LICENSE", "cssparser 0.37.0 / LICENSE"} <= references:
    raise SystemExit("Review the Dropbox and MPL license references")
if hashlib.sha256(loader.read_bytes()).hexdigest() != (
    "89c6b872783b8f6c3cedbff618adb42082d455c615453ae10cfc753f1e8f25d8"
):
    raise SystemExit("Review the WebView2 loader license and notices")

for body, packages in texts.items():
    notices.extend(["", ", ".join(packages), body])
supplement = ROOT / "scripts/windows-desktop-supplement.txt"
notices.extend(["", supplement.read_text(encoding="utf-8").strip()])
dest = ROOT/"src-tauri/desktop-notices.txt"
dest.write_text("\n".join(notices)+"\n", encoding="utf-8")
print(f"{len(resolved)-1} resolved dependencies, {len(texts)} distinct notice texts")
