# Two installed Switchyard runs on public main 2636dcaa

Two independent GitHub-hosted Windows 2022 jobs each installed the original NSIS package from main `2636dcaa7a807c978d745938744dfcfa00758907`. Each job confirmed Switchyard in the official catalog, commanded two captures and two active releases with the standard virtual gamepad, exported the layout, returned to a built-in world, and reopened the exact saved layout for another two captures and releases. All eight releases passed. The official V2Wpro 0.4.0 reader accepted all four downloaded player diagnostics. [Official Windows build](https://github.com/styayur/Skimmer-Scraper/actions/runs/46156290478) · [Main push CI](https://github.com/styayur/Skimmer-Scraper/actions/runs/46156195974) · [Source and installation identities](source-binding.json)

| Installation | Opening | Glides before active release | Active releases | Shield strikes | Player samples | Flight samples matching the previous main |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | [Fresh catalog import](install-1/fresh-observation.json) | 40.647 m / 75.431 m | 2 | 0 | 64 | 133/133 |
| 1 | [Reopened exact layout](install-1/reopened-observation.json) | 40.647 m / 75.431 m | 2 | 0 | 64 | 133/133 |
| 2 | [Fresh catalog import](install-2/fresh-observation.json) | 40.647 m / 75.431 m | 2 | 0 | 64 | 133/133 |
| 2 | [Reopened exact layout](install-2/reopened-observation.json) | 40.647 m / 75.431 m | 2 | 0 | 64 | 133/133 |

Between the two fresh installations, 133/133 fresh-import samples and 133/133 reopening samples agreed across time, flight phase, position, velocity, speed, mode, clearance, shield impacts and LB state. The two installations used the same exported layout, authored spawn, variant 0 and 6,100 collision triangles. Each catalog recorded zero external requests before confirmation and one GLB GET across both openings. [Cross-installation comparisons](comparison.json) · [Prior installed main 67a56870](../46142189281/README.md)

| Measured object | Identity |
| --- | --- |
| Main source tree | `bfaa43091b4ca4c26b6b50c9d1e490dd0e1cbd93`, PR #101 over `67a568705cd0cabe18d467f465ae745e784aa245` |
| Original Actions ZIP | Artifact `15268396199`, 9,392,587 bytes, SHA-256 `b71b4b6b5c9db09bce268a48c80e87a88bc454bda049fb19899243040581d66e` |
| NSIS installer | 8,600,999 bytes, SHA-256 `7552773bef44263f1f6ac85738a34a751ab0ac38133f60f01947291c297f6c7a` |
| Installed executable on both runners | 18,226,688 bytes, SHA-256 `977fad501c068f463ea6aa262a76398578797e3ff9014a58fa83c741009c01cb` |
| Entry served by both installed WebView2 clients | `http://tauri.localhost/assets/index-QwjNymNw.js`, 1,309,102 bytes, SHA-256 `d92a2564de90b1cb94ef41512d340f111675718b11d82d3e9ee03b63ea66b299` |
| Pinned Switchyard GLB | 326,792 bytes, SHA-256 `7227e0cfe7d9c4051ea509e298028c7ae7eece2cde0e1d54b324f7f09197a348` |

| Installation | Hosted runner | Completed UTC | Original evidence ZIP | ZIP SHA-256 |
| --- | --- | --- | --- | --- |
| [1 · installation report](install-1/README.md) | [GitHub Actions 1000019874](https://github.com/styayur/Skimmer-Scraper/actions/runs/46157444797/job/141017123520) | 2026-11-28T15:07:12Z | [Artifact 15269005481](install-1/raw.zip) | `65f7c612bb00529c70bfc3e698d2a5cddb9f4c5fc6be1e875b6a197e84fbebfb` |
| [2 · installation report](install-2/README.md) | [GitHub Actions 1000019879](https://github.com/styayur/Skimmer-Scraper/actions/runs/46157444797/job/141019731791) | 2026-11-28T15:16:48Z | [Artifact 15268582467](install-2/raw.zip) | `7bb648e3b362784c6e179bf72fa3d019cc1d9261116b11a61982adb5c57bbe49` |

The original build archive identifies the main revision in its build metadata. Each independent receipt additionally hashes the newly installed executable and the JavaScript bytes served by that executable at its Tauri origin. The package reader, native runtime and four diagnostics agree on the source. The harness read the layout and diagnostic file bytes at the game’s download anchor, before the Windows save dialog. The hosted game used standard virtual gamepads and SwiftShader. The production Inspector round trip is pending public Pages confirmation. [First V2W import](install-1/fresh-producer.json) · [First V2W reopening](install-1/reopened-producer.json) · [Second V2W import](install-2/fresh-producer.json) · [Second V2W reopening](install-2/reopened-producer.json)
