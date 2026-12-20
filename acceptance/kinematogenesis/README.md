# Migration Deck

Opt into the experimental region with `?motion=kinematogenesis&region=migration`.
Use the ordinary player controls and surface toggle. Clear the query for the previous path.
The fixed step, camera, shield and rule owner stay in the client. Jielliuq 0.7.0 is restricted
to the opt-in region and the unchanged gallery fixture with an explicit motion query.
The region consumes a sidecar from styayur/V2Wpro#22, seed 8131 at tick 0.
The 60-second exchange ends with a one-second prediction reserve. Respawn on planning failure.
No default route or production qualification changes.

After npm ci and npm run build, serve with npm run preview -- --port 4541.
Run node acceptance/kinematogenesis/play.mjs in another shell.
Use the separate Vitest configuration in acceptance/kinematogenesis.config.ts.
Set MORPH_PROBES to an absolute output file, MORPH_COUNT to 10, JIELLIUQ_96 to
the absolute Jielliuq acceptance/confluence folder and JIELLIUQ_96_OUT to another output file.
Compare the complete rows using Jielliuq verification/frozen.mjs with the original frozen file.
The host keeps its existing shared BVH patch. During flight press K to save one local checkpoint and L to replay it from spawn.
The entry is isolated from existing saves. Replay checks world, SDK, rules and controls,
resimulates shaped input at 120 Hz and compares position, velocity, phase, contact ID and
shield counts on every tick before returning control. It does not restore companion dialogue.
The browser test reloads the client, disconnects the network and runs all 336 saved steps,
rejects another identity, then reconnects and checks the default kernel. The browser needs
the site on initial load. The Windows lifecycle job tests registered installs, same-version payload changes and restoration from a closed WebView2 and SQLite snapshot. This does not certify physical devices.

The Migration Deck world is 1.0.1, revision 2. Every display triangle matches its collision triangle. The client reserves 0.06 m for the shield. In the crossing test, a 1 m lateral shift can reach the shield when planning for the hull alone. Local planning cannot guarantee escape or continuous support at junctions.

在正式构建的 URL 后加 ?motion=kinematogenesis&region=migration 进入迁移平台，按 K 保存、L 回放。移除参数恢复原路径。世界寿命 60 秒，末秒留作预测。默认世界资格不变，复杂交界可能失去支撑。

## Occupied crossing and oblique exit

The original host neutral strike remains in surfacePatchGraph.test.ts. The added candidate
crossing uses the original panel dimensions, velocity, 3.2 m radius, precision controls and
neutral input. It applies bounded avoidance to the host free-flight acceleration. Both host
collision and shield queries observe every executed chord. The minimum gap is the 16-step
binary search lower bound over a 0–10 m swept sphere radius, less the hull radius.
This is a narrow success. Other intersecting or ambiguous surfaces remain unqualified.

The first 15 rows in issue96.json have the unchanged capture/release schedule, including
the original speed 66 and yaw −0.45 case first. At ticks 223, 229 and 235 its planning depth
was 2, 2 and 1 while center distance stayed near 6 m. The last GLIDING sample was 238.
The path entered REACQUIRE on 239, RECOVERY on 249 and FLIGHT on 250, before LB at 276.
The separate no-release control lost support at the same tick. Close proximity alone does
not supply a continuous reachable tangent across the bend. The extra release at tick 160
tests a different intervention and returns to FLIGHT at 191. Neither intervention replaces
the original 2.300 s gate or demonstrates uninterrupted glide.
