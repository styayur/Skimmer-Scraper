# Morphogenesis integration trial

Run `npm ci` and `npm run build:morph` on the integration branch.
Serve `dist-morph` on its own origin. Trial builds mark build-info.json with
`experiment=morphogenesis`. Use a separate test profile. Keep existing saves.

Only the three static tile themes use the candidate stream entry point with
RC.7. The host retains the only 120 Hz clock, preloads two rings, waits for
coverage, and owns collision response. Only the original unmodified #96 GLB
is admitted to the candidate finite path for testing. Its input uses paired
LB requests. Other imports, both districts and the remaining worlds keep
their previous decisions. A legacy override disables the motion trial.
Normal builds retain the RC.6 recipe, old score keys and normal admissions.

Run `node scripts/check-morph-flight.mjs http://127.0.0.1:4395 PATH_TO_ISSUE96_GLB NEW_OUTPUT_DIR`
against that preview. The mesh lives in Jielliuq under acceptance/confluence.
The browser exercises the real library and game loop with emulated LB and
checks the original disposition, layout, timing and return to the city.

Build an isolated current-user installer with
`npm run desktop:build -- --ci --config src-tauri/tauri.morphogenesis.conf.json`.
Test the resulting executable with scripts/desktop-smoke.mjs and separate
output directories for normal launch, gamepad and glide-pad. See
[desktop checks](windows-desktop.md). Human flight and physical input require
new observations on the target hardware. No public release is implied.

The [Jielliuq 0.6.0 archive](https://github.com/styayur/Jielliuq/releases/tag/v0.6.0)
has SHA-256 `1d2501f501394562e74790c40e482bc3c78dce3a53d45a2bf958c65a504254ec`. The documentation repack keeps
the tested runtime. The integration retains v2w-stream 0.7.0-rc.7.
The owner waived physical input, target-device acceptance, human flight
and independent review for this release only. These checks were not
performed. See the [scope](https://github.com/styayur/Jielliuq/blob/main/acceptance/stable/waiver.json).
The separate trial does not promote the three themes or #96 to production.
