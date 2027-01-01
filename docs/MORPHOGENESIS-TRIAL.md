# Morphogenesis integration trial

Run `npm ci` and `npm run build:morph` in a separate checkout.
Install Chromium with `npx playwright install chromium`. Start the trial preview
on a separate origin and leave it running while you test.

```sh
npm run preview -- --outDir dist-morph --port 4395 --strictPort
```

Trial builds mark `build-info.json` with
`experiment=morphogenesis`. Use a separate test profile. Keep existing saves.

Only the three static tile themes use the candidate stream entry point with
RC.7. The host retains the only 120 Hz clock, preloads two rings, waits for
coverage, and owns collision response. Only the original unmodified #96 GLB
is admitted to the candidate finite path for testing. Its input uses paired
LB requests. Other imports, both districts and the remaining worlds keep
their previous decisions. A legacy override disables the motion trial.
Normal builds retain the RC.6 recipe, old score keys and normal admissions.

In a second terminal, use the original
[Issue #96 GLB](https://github.com/styayur/Jielliuq/blob/27e02e5cc165823bfc97414d5ddb4fdf3e5a5ddb/acceptance/confluence/issue96.glb).
For a sibling Jielliuq checkout, run the following command from the game root.
Use a new report directory each time.

```sh
node scripts/check-morph-flight.mjs http://127.0.0.1:4395 ../Jielliuq/acceptance/confluence/issue96.glb morph-flight-report
```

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
and independent review for Jielliuq v0.6.0 and its associated integration PRs only. These checks were not
performed. See the [scope](https://github.com/styayur/Jielliuq/blob/27e02e5cc165823bfc97414d5ddb4fdf3e5a5ddb/acceptance/stable/waiver.json).
The separate trial does not promote the three themes or #96 to production.
