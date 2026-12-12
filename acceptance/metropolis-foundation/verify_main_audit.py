"""Archive the complete lockfile audit from an exact Skimmer main workflow run."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile

REPO = "styayur/Skimmer-Scraper"
def api(endpoint):
    return json.loads(subprocess.check_output(["gh", "api", f"repos/{REPO}/{endpoint}"], encoding="utf-8"))

def save(dst, name, data):
    (dst / name).write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("run_id", type=int)
    p.add_argument("commit")
    args = p.parse_args()
    run = api(f"actions/runs/{args.run_id}")
    assert run["head_sha"] == args.commit and run["head_branch"] == "main"
    assert run["event"] in {"push", "workflow_dispatch"} and run["path"] == ".github/workflows/linux-glib.yml"
    jobs = api(f"actions/runs/{args.run_id}/jobs?per_page=100")
    job, = [j for j in jobs["jobs"] if j["name"] == "Cargo and npm lockfile audits"]
    assert job["conclusion"] == "success", job["conclusion"]
    artifact, = [a for a in api(f"actions/runs/{args.run_id}/artifacts")["artifacts"]
                 if a["name"] == "linux-glib-audits" and not a["expired"]]
    assert artifact["workflow_run"]["head_sha"] == args.commit
    dst = Path(__file__).parent / "evidence" / f"main-audit-{args.run_id}"
    dst.mkdir(parents=True, exist_ok=True)
    save(dst, "workflow.json", run)
    save(dst, "audit-job.json", job)
    save(dst, "artifact-metadata.json", artifact)
    archive = dst / "linux-glib-audits.zip"
    with archive.open("wb") as out:
        subprocess.run(["gh", "api", "--allow-escape-sequences", f"repos/{REPO}/actions/artifacts/{artifact['id']}/zip"],
                       stdout=out, check=True)
    sha = hashlib.sha256(archive.read_bytes()).hexdigest()
    assert archive.stat().st_size == artifact["size_in_bytes"]
    assert artifact["digest"] == "sha256:" + sha, "GitHub archive checksum mismatch"
    reports = {}
    with zipfile.ZipFile(archive) as z:
        assert sorted(z.namelist()) == ["cargo-audit.json", "npm-audit.json"], z.namelist()
        for name in z.namelist():
            data = z.read(name)
            (dst / name).write_bytes(data)
            reports[name] = json.loads(data)
    cargo, npm = reports["cargo-audit.json"], reports["npm-audit.json"]
    assert cargo["vulnerabilities"]["count"] == 0 and cargo["vulnerabilities"]["list"] == []
    assert "error" not in npm and npm["metadata"]["vulnerabilities"]["total"] == 0 and not npm["vulnerabilities"]
    summary = {"mainSha": args.commit, "event": run["event"], "workflowRun": run["html_url"],
               "checkedJob": job["html_url"], "artifactId": artifact["id"], "archiveSha256": sha,
               "archiveBytes": archive.stat().st_size, "artifactCreatedAt": artifact["created_at"],
               "cargo": {"vulnerabilities": cargo["vulnerabilities"], "warningCounts": {
                   key: len(items) for key, items in cargo.get("warnings", {}).items()}},
               "npm": npm["metadata"], "completeRawAuditFiles": sorted(reports)}
    save(dst, "verified.json", summary)
    print(json.dumps(summary))
