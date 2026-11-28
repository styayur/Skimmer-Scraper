# Installed Switchyard on public main 2636dcaa, installation 2

The installed WebView2 client passed two standard virtual LB captures and active releases on each opening of Switchyard. The GitHub-hosted Windows 2022 run finished at 2026-11-28 15:16:48 UTC. It silently installed the original NSIS from the normal public-main build and measured its executable before launch. [Official Windows build](https://github.com/styayur/Skimmer-Scraper/actions/runs/46156290478) · [Independent installed run](https://github.com/styayur/Skimmer-Scraper/actions/runs/46157444797/attempts/2) · [Original evidence ZIP](raw.zip)

PR #101 is the single commit above parent `67a568705cd0cabe18d467f465ae745e784aa245`. The installed client reported clean main `2636dcaa7a807c978d745938744dfcfa00758907`, tree `bfaa43091b4ca4c26b6b50c9d1e490dd0e1cbd93`. The game’s WebGL2 context request on this source sets both depth and antialiasing to true. [Merged source](https://github.com/styayur/Skimmer-Scraper/commit/2636dcaa7a807c978d745938744dfcfa00758907) · [Main push CI](https://github.com/styayur/Skimmer-Scraper/actions/runs/46156195974) · [Source and binary binding](source-binding.json)

| Opening | First glide | Second glide | Releases from GLIDING | Shield strikes | Downloaded player samples | Matched measured samples against 67a56870 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fresh catalog import | 40.647 m | 75.431 m | 2 | 0 | 64 | 133/133 |
| Reopened saved layout | 40.647 m | 75.431 m | 2 | 0 | 64 | 133/133 |

| Opening / cycle | LB release pressed | First DETACHING sample | First subsequent FLIGHT sample |
| --- | ---: | ---: | ---: |
| Fresh 1 | 1.275 s | 1.308 s | 1.533 s |
| Fresh 2 | 3.392 s | 3.417 s | 3.675 s |
| Reopened 1 | 1.275 s | 1.308 s | 1.533 s |
| Reopened 2 | 3.392 s | 3.417 s | 3.675 s |

The game polled standard Gamepad button 4 at both capture and release. On the fresh and restored layouts 133/133 sampled flight states matched across time, phase, position, velocity, speed, mode, clearance, impact count and LB state. Maximum position and velocity differences were 0 m and 0 m/s. The input trace records 120 Hz physics and 32 ms sampling. [Fresh LB trace](fresh-lb.json) · [Reopened LB trace](reopened-lb.json) · [Paired comparisons](comparison-to-67a56870.json)

The catalog recorded 0 external requests before confirmation and one confirmed GET for the pinned GLB across both openings. The runner exported the layout, kept it, loaded a fresh built-in world and submitted that exact layout through the library. The new observation identified the original import, variant 0, authored spawn and 6,100 collision triangles. [Layout](layout.txt) · [Native flight receipt](joint-flight.json)

The official V2Wpro 0.4.0 reader accepted the two download-anchor outputs as player observations. It reported 111.592 m of sampled glide on the fresh opening and 111.592 m on the reopened layout, with zero impacts on both. Its layout-reopened flag was false for the import and true after restoration. [Fresh player diagnostic](fresh-observation.json) · [Reopened player diagnostic](reopened-observation.json) · [Fresh V2W result](fresh-producer.json) · [Reopened V2W result](reopened-producer.json)

| Measured object | Bytes | SHA-256 |
| --- | ---: | --- |
| Official Windows ZIP `15268396199` | 9,392,587 | `b71b4b6b5c9db09bce268a48c80e87a88bc454bda049fb19899243040581d66e` |
| NSIS installer | 8,600,999 | `7552773bef44263f1f6ac85738a34a751ab0ac38133f60f01947291c297f6c7a` |
| Newly installed EXE | 18,226,688 | `977fad501c068f463ea6aa262a76398578797e3ff9014a58fa83c741009c01cb` |
| Measured WebView2 entry `/assets/index-QwjNymNw.js` | 1,309,102 | `d92a2564de90b1cb94ef41512d340f111675718b11d82d3e9ee03b63ea66b299` |
| v0.4 Switchyard GLB | 326,792 | `7227e0cfe7d9c4051ea509e298028c7ae7eece2cde0e1d54b324f7f09197a348` |
| Independent evidence ZIP `15268582467` | 238,905 | `7bb648e3b362784c6e179bf72fa3d019cc1d9261116b11a61982adb5c57bbe49` |

The installed renderer reported `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. This hosted trial measures installed functional behavior and the bytes emitted by the game’s download control. Physical-pad and hardware frame-time trials are tracked separately. The captured Switchyard GLB is © 2026 V2Wpro contributors, distributed under MIT. [Archive member hashes](artifact.json) · [Previous installed report](../../46142189281/README.md) · [MIT license](../../../../../../licenses/V2Wpro-MIT.txt)
