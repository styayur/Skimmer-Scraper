# Sakura city static geometry and terminal output

Draft [PR 101](https://github.com/styayur/Skimmer-Scraper/pull/101) contains Kepler's terminal pass commit `be3440c6476d3184c51c5c7569993b811a5a0945` and the independently tested city index change `12a46a42b3777b4b409f8121adb9388fb67d8f41`, applied as `fa5c71467cb5ee9baae0389e1b0031374509cf80`. The base is `67a568705cd0cabe18d467f465ae745e784aa245` and the combined Git tree is `bfaa43091b4ca4c26b6b50c9d1e490dd0e1cbd93`. Only GameRenderer, the city generator, indexCityDraw and its unit test differ from that base. [Kepler's independent PR](https://github.com/styayur/Skimmer-Scraper/pull/100)

## Gameplay pixels

The three-arm observer used the running city, the same resident meshes, materials, camera, lights, shadows, compositor and simulation pose. It drew original geometry with the original Three.js terminal pass, original geometry with Kepler's pass, and combined production geometry and pass. The separate two-arm run exercised indexing on its own. In each run all 12 images matched the repeated baseline pixel for pixel. Removing the city changed 88,150–831,930 pixels in the three-arm control. The trials covered seeds 334458, 479568308 and 501763084 reached through two actual inversions, at 1 and 6 seconds of Q+Shift free flight, on High at 960×540 and 1920×1080. There were three active companions, normal music and shielded Free Flight. The PNGs capture the game framebuffer. [Base PNG](frames/combined/0-1-960-baseline.png) · [Kepler PNG](frames/combined/0-1-960-kepler.png) · [Combined PNG](frames/combined/0-1-960-indexed.png) · [All 12 combined comparisons and controls](frames/combined/summary.json) · [Index-only results](frames/indexed/summary.json)

## Buffers and generation

Across 27 real city chunks, all Float32 position, normal and UV words expanded in original order. Comparisons included 26 double-sided, transparent windowWarm batches. Material batch order, draw order, bounding spheres, chunk bounds, billboards and collision data matched. The three-arm scenes submitted 361–517 draws and 289,524–488,800 triangles per frame, with the same counts in both measured arms. [Raw packets](geometry/packets.json) · [27 focused tests](geometry/tests.json)

| Draw packet | Triangles | Original vertex bytes | Indexed vertex bytes | Index bytes | Indexed total bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Visible surfaces | 218,344 | 20,961,024 | 14,231,232 | 1,310,064 | 15,541,296 |
| Structural shadow | 111,956 | 4,030,416 | 706,968 | 671,736 | 1,378,704 |
| Both passes | 330,300 | 24,991,440 | 14,938,200 | 1,981,800 | 16,920,000 |

The original packets held zero index bytes. Storage for the two measured draw streams fell 32.30%. The 137,796 collision triangles were compared independently. For each arm the full generation trial timed 108 warm chunk preparations outside the correctness checks. Per-chunk median was 4.882 → 6.686 ms and p95 was 6.982 → 10.713 ms. In a separate 108-sample-per-arm run on the same saved production inputs, just running the shipped indexer took median 2.167 ms and p95 4.295 ms. Its pass-through control measured 0.00044 and 0.00237 ms. The two experiments used separate hosted runners. [Packet bytes and full timings](geometry/cost.json) · [Isolated index timings](geometry/index-time.json)

The indexed-only and combined median paired SwiftShader completion-time ratios were 1.032 and 0.988 respectively. Both trials returned zero valid GPU-timer samples. Median ratios of unique submitted vertices and modeled 16-entry cache misses were 0.546 and 0.587. Device timing is still a hardware gate. The original second 901-second Windows comparison failed and is preserved. [Original hardware periods](formal-windows.json)

## Actual worker and saves

Separate Chromium builds ran the production worker handler and source against four world contexts and twelve cell/revision requests. The observed transfers contained 147 new index buffers (829,968 bytes) and detached all 600 listed buffers. For each cell, worker-deserialized and inline-built BVHs matched the base by raw collision positions, every serialized root, index, nearest-hit triangle, distance and point. The comparison also checked assembled mesh bounds, material settings, draw order, fingerprint, explicit inline generation, worker-unavailable fallback and startup generation before the worker was ready. Baseline-written pilot saves and historical journal bytes reopened with identical SHA-256, score keys, share URLs and world fingerprints. [Baseline raw](compatibility/base.json) · [Combined raw](compatibility/candidate.json) · [Verified counts and save hashes](compatibility/verified.json) · [Hosted run](https://github.com/styayur/Skimmer-Scraper/actions/runs/46153017181)

## Unpublished hardware inputs

The Linux artifact downloaded from the staging runner was independently checked against all 105 entries in its sealed manifest. The Windows normal executable extracted from the official expected-SHA NSIS payload matched the hash obtained after real hosted installation. The official installed WebView2 smoke reported an empty error list. These product artifacts use the clean source and omit the hosted observers. [Build and archive hashes](builds/artifacts.json) · [Linux static manifest](builds/served-files.json) · [Windows installed hashes](builds/windows-hashes.json) · [Windows normal smoke](builds/windows-installed-smoke.json) · [Linux artifact](https://github.com/styayur/Skimmer-Scraper/actions/runs/46152214476/artifacts/15266252063) · [Windows artifact](https://github.com/styayur/Skimmer-Scraper/actions/runs/46152142205/artifacts/15266495939) · [Protected PR checks](https://github.com/styayur/Skimmer-Scraper/actions/runs/46153283313)
