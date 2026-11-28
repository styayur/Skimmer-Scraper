# Switchyard on the two production sites

On 28 November 2026 at 18:12:22 UTC, GitHub-hosted Chromium followed the flight link in the public V2Wpro Inspector, flew Switchyard in public Skimmer, reopened the saved layout, and loaded the first downloaded flight report back into the Inspector. The browser used the English (United States) interface. [Hosted run](https://github.com/styayur/Skimmer-Scraper/actions/runs/46174251254/job/141069266756) · [Original browser receipt](public/handoff.json) · [Flight screenshot](public/switchyard-flight.png)

The Inspector displayed “player-observation · 114.4 m continuous glide · 6.00 m minimum glide clearance · 0 impacts · 2636dcaa7a80”. It read the original download through its local file input. [First player JSON](public/player-observation.json) · [Inspector result](public/handoff.json)

| Game opening | Downloaded samples | Observed phases | Sampled glide | Shield impacts |
| --- | ---: | --- | ---: | ---: |
| [Confirmed catalog import](public/player-observation.json) | 38 | FLIGHT, ATTACHING, GLIDING | 114.382 m | 0 |
| [Reopened exact layout](public/reopened-observation.json) | 5 | FLIGHT | 0 m | 0 |

The browser opened the Inspector at `?world=topogenesis`. Its flight link opened the game at `?catalog=switchyard`. The catalog showed the pinned source and digest before the import click. The verifier observed zero requests to the raw asset host up to that click and exactly one Switchyard GET over the entire session, including the reload. The confirmed GLB was 326,792 bytes with SHA-256 `7227e0cfe7d9c4051ea509e298028c7ae7eece2cde0e1d54b324f7f09197a348`. Both downloads identify the same layout, authored spawn, and 6,100 collision triangles. The second download records the restored import identity. [Deployed Inspector](https://styayur.github.io/V2Wpro/?world=topogenesis) · [Game deep link](https://styayur.github.io/Skimmer-Scraper/?catalog=switchyard) · [Layout and source binding](source-binding.json)

| Published site | Source | Entry loaded by Chromium | Entry bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| V2Wpro 0.4.0 | [241bd0ee](https://github.com/styayur/V2Wpro/commit/241bd0eec72439d77a43e8d289cc29c714bf0e4e) | `app.js` | 848,539 | `6fca10c05029ced5abb564460421543b7598075385d0706ae4f0d888d8c4b3a6` |
| Skimmer 0.11.0 | [2636dcaa](https://github.com/styayur/Skimmer-Scraper/commit/2636dcaa7a807c978d745938744dfcfa00758907) | `assets/index-Bi3uLL--.js` | 1,309,102 | `d801b2b027fd9bbfbe954f163d138a402d75fcd05446a986430c200fb2c72c98` |

Both player downloads identify the game entry. The verifier fetched that same URL and hashed its response. The hosted HTTP/1.1 copy also matched the Pages TAR byte for byte. For the Inspector, Chromium recorded the script URL and HTTP/2 entity tag. A separate HTTP/1.1 request for that URL returned an entity tag with the same opaque value, and its bytes matched both the served producer manifest and the official producer TAR. All checks after the flight were static-resource reads. [Chromium response headers](headers/browser-responses.json) · [Hosted HTTP/1.1 headers and body digests](headers/http1-responses.json) · [Inspector entry response headers](production/inspector-entry.http1.headers)

The verified Skimmer distribution contains 105 files and 9,938,703 bytes. Recomputing its file digests from the original production TAR reproduced tree SHA-256 `c65cf3973d807e43c526b1a1f5b4b0e8de23c6e7c69493483b09f0a439811bf7` and both independent public file inventories. [Node 24 live proof](production/live-proof.json) · [HTTP/1.1 full-site proof](production/public-http1-2636dca.json) · [Both official deployments](production/deployments.json)

| Original archive | GitHub artifact | ZIP SHA-256 |
| --- | --- | --- |
| [Hosted round trip](raw.zip) | [15274748093](https://github.com/styayur/Skimmer-Scraper/actions/runs/46174251254/artifacts/15274748093) | `ec4d24b55e1a7db160248019dd32ece43fc78ab345576fb379ae6b69665a66db` |
| [Skimmer production Pages](production/skimmer-pages.zip) | [15274407272](https://github.com/styayur/Skimmer-Scraper/actions/runs/46173467036/artifacts/15274407272) | `d66cd715c652442f0cf00d558af56d4647462d69df4f4080a1f8cf25dba137bc` |
| [V2Wpro production Pages](production/v2wpro-pages.zip) | [15251789195](https://github.com/styayur/V2Wpro/actions/runs/46116700677/artifacts/15251789195) | `c2284f85f39a485a34900c53fcf0e5b6c044177af9489837f3c4dec950f55763` |

The runner used Playwright 1.63.0 and Chromium 153.0.8010.12. It invoked the original public verifier with the two published commits and a new output directory. Its keyboard input and both downloads are player observations. [Original verifier](https://github.com/styayur/Skimmer-Scraper/blob/ac943acd6a2c6d21431aa138327bc3e64ed8552f/scripts/verify-partner-handoff.py) · [Hosted workflow](https://github.com/styayur/Skimmer-Scraper/blob/34129d71cdc1c3878f8dc9a1e88d26db9c4c6777/.github/workflows/public-partner-handoff.yml) · [Run provenance](provenance.json) · [Original artifact member hashes](artifact.json)
