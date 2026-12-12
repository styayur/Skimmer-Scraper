# HUD write-witness evidence (migrated)

Evidence migrated from the retired branch `codex/kinetic-hud-evidence`
(tip `0e33fa33d42340b33ffd24c45bebd1c82c28a9fd`) during portfolio Phase B2-B.

- `observe.mjs` — DOM-mutation observer used for the 48-frame receipts.
- `results/before.json`, `results/after.json` — paired 48-frame records for the
  pinned builds `ac943ac` (before) and `b1582db` (after), version 0.11.0.
- `results/hosted.json` — hosted CI artifact reference (run 46136543249).
- `tooling/` — the two workflow files as they existed on the branch, archived
  verbatim. Their branch-scoped push triggers are not active here.
- `METADATA.json` — provenance, blob/SHA-256 hashes, environment, conclusion,
  and restore procedure.

The product change on that branch (`b1582db`, HUD text write avoidance) is
already patch-equivalent in `main`; only the evidence artifacts are retained.
