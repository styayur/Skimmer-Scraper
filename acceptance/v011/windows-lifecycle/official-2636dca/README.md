# Official 0.11.0 Windows installer lifecycle

All four fresh, current-user Windows installations passed on main `2636dcaa7a807c978d745938744dfcfa00758907`. Each lane upgraded to 0.11.0, rolled back to 0.10.0, re-upgraded with the same official NSIS and relaunched the game. [Normal Windows build](https://github.com/styayur/Skimmer-Scraper/actions/runs/46156290478) · [Hosted lifecycle run](https://github.com/styayur/Skimmer-Scraper/actions/runs/46157398983)

| Official file | SHA-256 |
|---|---|
| [Original Actions archive](https://github.com/styayur/Skimmer-Scraper/actions/runs/46156290478/artifacts/15268396199) | `b71b4b6b5c9db09bce268a48c80e87a88bc454bda049fb19899243040581d66e` |
| Current-user NSIS | `7552773bef44263f1f6ac85738a34a751ab0ac38133f60f01947291c297f6c7a` |
| Installed client | `977fad501c068f463ea6aa262a76398578797e3ff9014a58fa83c741009c01cb` |

| Starting version | Hosted Windows job | Original receipt |
|---|---|---|
| 0.8.2 | [141017122368](https://github.com/styayur/Skimmer-Scraper/actions/runs/46157398983/job/141017122368) | [Lifecycle JSON](from-0.8.2/lifecycle.json) · [Complete ZIP](from-0.8.2.zip) |
| 0.9.1 | [141017122411](https://github.com/styayur/Skimmer-Scraper/actions/runs/46157398983/job/141017122411) | [Lifecycle JSON](from-0.9.1/lifecycle.json) · [Complete ZIP](from-0.9.1.zip) |
| 0.9.2 | [141017122369](https://github.com/styayur/Skimmer-Scraper/actions/runs/46157398983/job/141017122369) | [Lifecycle JSON](from-0.9.2/lifecycle.json) · [Complete ZIP](from-0.9.2.zip) |
| 0.10.0 | [141017122405](https://github.com/styayur/Skimmer-Scraper/actions/runs/46157398983/job/141017122405) | [Lifecycle JSON](from-0.10.0/lifecycle.json) · [Complete ZIP](from-0.10.0.zip) |

Each job began with an empty game profile and no existing HKCU uninstall registration. Eight upgrade and re-upgrade installations matched both official digests. The 20 installed WebView2 launches verified the running client’s source and first executed entry script.

All 12 pairs of closed-profile snapshots matched before and after the installer. SQLite integrity and foreign-key checks passed. The game read back the kept GLB variant and verified all 12 tiles in the Dragonspine pack, totaling 807,408 bytes.

The legacy score stayed at 21.75. Reimporting the original pilot preserved the higher ordinary score of 140, and the re-upgraded client retained the Assisted score of 96.5 written by the rollback client. The cockpit view, inverted pitch, one-wingmate line formation, seed 73581 and world fingerprint 1598222733 persisted.

After the first upgrade in each lane, the player opted in and started a flight. Each game recorded a distinct Journey Memory visit. The private journal in `skimmer.journey-memory.v1` retained its digest through rollback, re-upgrade and relaunch. Its visit returned in the re-upgraded UI with model sharing off. Pilot exports excluded the journal.

The index identifies the original Actions artifacts, snapshot digests, Windows jobs and release assembly inputs. Each standalone `lifecycle.json` preserves the bytes of the corresponding file in its ZIP. [Machine-readable receipt index](receipts.json)

The verified Git tree for this main commit is `bfaa43091b4ca4c26b6b50c9d1e490dd0e1cbd93`.

All 18 installed notices matched the source checkout. 18 files used the Windows CRLF representation. Each recorded SHA-256 covers the installed bytes. [Notice digests](installed-notices.json)
