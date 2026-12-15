# Morphogenesis · candidate acceptance

These records cover the [playable game candidate](https://github.com/styayur/Skimmer-Scraper/tree/c6a0d70b62e172e5d0e41104fd00014853b23d2c), [V2Wpro](https://github.com/styayur/V2Wpro/tree/06d0d7fc0456430221e4fe9a60dc3a9c5a8f00a0) and [Jielliuq](https://github.com/styayur/Jielliuq/tree/bd5e2acda08452c635a0095d88233fcc51474dc2). This branch holds measurements and a rehearsal harness. The code under test lives on the three PR branches. No release or waiver is issued by this archive.

[中文联合验收记录](REPORT.zh-CN.md) · [Windows rehearsal](https://github.com/styayur/Skimmer-Scraper/actions/runs/49576324344) · [Game CI](https://github.com/styayur/Skimmer-Scraper/actions/runs/49567890192)

## How to audit

Run `python verify.py` in this directory. The script uses the Python standard library and reads the compressed original logs directly. It checks the sample identities, regenerations, raw callback timing and threshold arithmetic. It reports unavailable foreground observations. The timing of the superseded candidate is intentionally retained, including one failed pair. A successful integrity check alone cannot certify any build.

- [Source package and engine pins](compatibility-stream.json) identify the two standalone packages. [District admission](districts.json) records the retained static asset pipelines and exact Web bytes. The desktop workflow embeds its own Git identity.
- [Flight summary](observations.json) includes each sampled route and early experiments. The ten probe attempts are listed in order. The final one is [motion-5100.json.gz](motion-5100.json.gz). Seeds are unique within each panel. The scenario log contains profile, speed, side request, interval, distances, capture and exit evidence.
- [9-world input matrix](panel-summary.json) and [virtual standard gamepad](input.json) cover separate scenarios. [Partner metadata](partner-assets.json) pins four original finite GLBs. Each partner capture went through the shipped import and hash checks with the exact local source bytes in a local replay.
- [Device attempts](device-attempts.json) and [paired metrics](device.json) give the exact source for every run. System sampling is independent of document focus. Inspect the raw intervals even when a percentile is within budget. The before-and-after measurement outside a flight does not determine peak VRAM.
- [Old failure reconstruction](previous) retains both Sakura timing orders before the shadow change. [#115](https://github.com/styayur/Skimmer-Scraper/pull/115) supplies the original measurement harness. The game resets the two finite-district starts explicitly in this test. The stream tests never reposition the player until the separate revisit comparison.
- Historical upgrades were exercised separately with a hash-bound preview harness. The release branch continues to require numeric Stable versions. The preview receipts cannot be used as final release receipts.

## Reproduce

Use Node 24 and run `npm ci` in each checkout. In V2Wpro run `npm test`, `npm run build`, `node tools/contract-manifest.js --check` and `npm run evaluate`. In Jielliuq run `npm test`, `npm run build`, `npm run agent` and the [pinned world checks](https://github.com/styayur/Jielliuq/tree/bd5e2acda08452c635a0095d88233fcc51474dc2/acceptance/morphogenesis). The old finite producer and solver pins are deliberate.

In a clean game checkout at c6a0d70 with Chrome, Playwright Chromium and FFmpeg available, run the following in PowerShell. Use a distinct directory for output. Some existing tests update evidence snapshots. Restore only those generated files in a dedicated test checkout before packaging.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
$env:MORPH_COUNT='160'
$env:MORPH_PROBES='../repeat-probes.json'
node_modules/.bin/vitest.cmd run tests/unit/morphogenesis.test.ts
Remove-Item Env:MORPH_COUNT, Env:MORPH_PROBES
$env:DIST='1'
$env:VIDEO='1'
node scripts/morph-flight.mjs ../video
Remove-Item Env:VIDEO
$env:SEED='80190'
$env:STEER='300'
$env:HEADING='0'
node scripts/morph-flight.mjs ../long luminous-subterra celestial-archipelago silk-expanse
$env:SEED='507816'
$env:STEER='120'
$env:HEADING='-1.37'
node scripts/morph-flight.mjs ../east luminous-subterra celestial-archipelago silk-expanse
$env:SEED='16838'
$env:HEADING='2.23'
node scripts/morph-flight.mjs ../north luminous-subterra celestial-archipelago silk-expanse
Remove-Item Env:SEED, Env:STEER, Env:HEADING, Env:DIST
$env:SKIMMER_D3D11='1'
npm.cmd run test:e2e
$env:SKIMMER_MISSION_BENCH='1'
node_modules/.bin/vitest.cmd run tests/unit/companionMissions.test.ts
python -m unittest discover -s tests/release
```

The 160 evenly spaced seeds are combined with the fixed and distant regression seeds and deduplicated to 170. For the supplemental scripts run Node in the game checkout and supply the path to the script stored here. `world-panel.mjs` runs the nine built-in worlds. `partner-replay.mjs` expects V2Wpro as a sibling checkout with the original commits. `compare.mjs` uses the verified, extracted 0.13.0 ZIP in ../baseline/site. To run the independent npm round trip, place the tarballs under candidate adjacent to the independent folder and use `npm ci` then `node verify.mjs` there.

The [original frame collection code](https://github.com/styayur/Skimmer-Scraper/tree/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation) is shared by both benchmark groups. Use the same-window driver once for the four Sakura positions and again for the other two cities. Use measure-flight with the active build SHA, the directory containing its build-info.json and a unique destination. For the hybrid endurance run use `--city --query 'district=vertical-core&visual=hybrid' --seconds 300 --cycles 12`. The independent observer only tracks the test window. No keyboard injection, background throttling override or synthetic hardware timing is used for the performance comparison.

## Captures

The following stills are from the game. The local gallery includes the full recordings and camera comparisons.

| World | In-game capture |
|---|---|
| 天穹群岛 | ![celestial-archipelago](celestial-archipelago.jpg) |
| 丝域 | ![silk-expanse](silk-expanse.jpg) |
| 光脉地窟 | ![luminous-subterra](luminous-subterra.jpg) |
| 动力都会 · 垂直核心区 | ![vertical-core](vertical-core.jpg) |
| 翠渊 | ![verdant-abyss](verdant-abyss.jpg) |
| 樱色巨城 | ![city](city.jpg) |
| 动能之城 | ![kinetic-city](kinetic-city.jpg) |
| 龙脊幻境 | ![dragonspine](dragonspine.jpg) |
| 层岩回廊 | ![worldforge](worldforge.jpg) |
| 道岔区 | ![switchyard](switchyard.jpg) |
| 连续体城区 | ![continuum](continuum.jpg) |
| 中继城区 | ![relay-district](relay-district.jpg) |
| 贴面飞行甲板 | ![contact-deck](contact-deck.jpg) |
