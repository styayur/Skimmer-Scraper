# Horizons · 0.22.0

[Continuum](#continuum--0230) · [中文](#中文) · [Archive identities](../acceptance/v0.22.0.json) · [Controls](../README.md#first-flight)

Open **G** on the title screen. The three routes share the same 220 m streaming grid. To try them in a local or installed build, append the listed query to the game address.

| Route | Query | Try this |
| --- | --- | --- |
| Ember Shipyard | `?theme=v2w014-shipyard&seed=8131&gen=4` | Leave the deck to port and find a ferry between the gantry cranes. |
| Turbine Strait | `?theme=v2w014-strait&seed=8207&gen=4` | Bank under a suspension bridge and turn toward the turbines. |
| Cloudrail Harbor | `?theme=v2w014-highport&seed=334458&gen=4` | Climb past the terraced towers to the elevated line. |

![Ember Shipyard, paired lights, deck and ferry](../public/previews/v2w014-shipyard.jpg)
![Approach to a bridge in Turbine Strait](../public/previews/v2w014-strait.jpg)
![Upper channel in Cloudrail Harbor](../public/previews/v2w014-highport.jpg)

## How to fly

1. Start in Free Flight and follow the deck. Each pair of lights scores once as you cross heading along the route. An impact breaks the streak. The lights and water are visual cues. The deck, buildings, ships and shore are solid.
2. Near the centre of the deck, aim ahead with wings level. Press **J**, gamepad Confirm or the on-screen button. **Shift** boosts up to the channel speed command. Expect some lag in the speed response.
3. Steer, press **J** again or use **Space** for Surface Glide to leave guidance. An impact or an excessive offset also cancels it. Challenge requires manual control. Beyond the last pair of lights, the deck and the guide continue.

Older seeds, records, the nine-sky atlas, `v2w013-` Tidal logs and `v2w091-` links retain their original providers. Adding `&motion=legacy` disables channel scoring and guidance and uses the legacy motion and score namespace.

## Steering and speed

The two-plane arc controller is an independent implementation of a familiar look-ahead law. See Park, Deyst and How, *A New Nonlinear Guidance Logic for Trajectory Tracking*, AIAA 2004-4900, and the [ArduPilot L1 implementation](https://github.com/ArduPilot/ardupilot/blob/master/libraries/AP_L1_Control/AP_L1_Control.cpp) for background. We use the angular rate `2 v sin(error) / L`, with horizontal speed in yaw. The game adapts look-ahead to local curvature, banks into the planned turn and subtracts the bank contribution from the rudder command. This keeps momentary position corrections separate from bank intent.

The [controller](../src/flight/channelGuide.ts) samples 120 knots every 10 m on the actual loft and refreshes the Geodesia plan every 110 m. A target of 5.8 m/s² normal acceleration, 0.16 rad/s angular speed and 10 m/s³ normal jerk guides the plan. Throttle takes the lowest of current reference speed, reference one response time ahead and `v_ref + a_ref / response + g * forward.y`, bounded by the aircraft's speed range. The last term compensates for the flight model's nose-dependent speed response. These are commands to a lagged actuator. They cannot guarantee a hard acceleration bound.

The guide can issue inputs and throttle settings only. The same 120 Hz stream step, coverage check, collision system and shield logic still apply. Incomplete coverage suspends a step. Collision-corrected crossings award no credit.

## Reproduction and limits

Run `npm ci`, then `node scripts/horizons-flight.mjs test-results/horizons.json` with a fresh destination file in an existing directory. The [record](../acceptance/horizons-flight.json) uses the real stream, BVHs and moving vessels, shield on, boost held and no companions or renderer. **Straight** holds zero steering. **Unpaced** uses the same turn commands with the normal throttle limits. **Guided** also uses Geodesia's speed plan. Peak turn load is the change in unit velocity times mean speed divided by the 1/120 s step. Offset is the distance to the reference at equal longitudinal position.

| World and seed | Lights, straight / steering / guided | Peak turn load, steering / guided (m/s²) | Guided peak offset (m) | Guided advance (m) |
| --- | --- | --- | --- | --- |
| Shipyard 8131 | 7 / 16 / 16 | 10.813 / 5.897 | 0.173 | 12704.542 |
| Strait 8207 | 7 / 16 / 16 | 10.798 / 5.883 | 0.16 | 3969.662 |
| Highport 334458 | 6 / 16 / 16 | 10.809 / 5.879 | 0.158 | 3990.081 |

Each run lasted 45 simulation seconds except the 145-second guided shipyard run, which crossed a render-origin rebase. Origin fingerprints matched after returning and no impacts occurred. All routes scored 16 with steering alone. Pacing reduced peak load at the cost of slower progress. These are three seeded examples. They do not establish a bound across seeds or off-axis joins. The measured SDK archive predates a declaration fix. Comparing its unpacked contents to the shipped pin showed a single change in `dist/exchange.d.ts`. All executable bytes matched.

The [browser captures](../acceptance/horizons-web.json) record three short runs with SwiftShader, each 264 scripted steps and three moving vessels. They check the playable scene and coverage on a development build. Use `npm run build` and `npm run test:e2e -- horizons.spec.ts` for a production bundle check. Balanced quality on software WebGL bounds the color buffer to 640 × 360 pixels in area and omits bloom and the shadow pass. High retains those effects. GPU frame rate and installation results require separate hardware tests.

## 中文

在标题界面按 **G**。选择赤焰船坞，飞过红色吊机和渡船。风轮海峡适合低空穿桥，云轨山港可以沿梯田式楼群爬升至高架轨道。上表中的参数可直接接在游戏地址后。

自由飞行时在桥面中线上方放平机翼，沿航道按 **J**、手柄确认键或屏幕按钮。按住 **Shift**，飞机会根据前方弯道调整目标速度。转向、再次按 **J** 或按 **空格** 贴面滑翔可以接管。偏离过远或发生碰撞也会解除引导。挑战模式全程手动。

正向穿过十六对航灯，碰撞会中断连击，护盾修正后穿门不计分。越过终点可以沿航道继续飞行。航灯和水面只提供视觉引导，桥面、岸坡、建筑和船体参与碰撞。九境图鉴、潮门日志和旧版航线保持原有身份。加入 `&motion=legacy` 可使用旧运动与独立计分，此时不启用航道引导和航灯计数。

引导器用水平与垂直两个平面内的圆弧逼近目标，按曲率调整前视距离，用未来弯向估算滚转，并从偏航输入中扣除滚转造成的转向。每前进 110 米更新一次 Geodesia 规划，按 10 米间隔采样 120 个桥面站点。速度命令同时参考当前位置、一个响应时间后的速度以及加速度与俯仰补偿。引导只生成操纵量和目标速度。覆盖不足时暂停推进，逐步碰撞检查仍然生效。

上表对照零转向直飞、只引导方向和同时引导方向与速度的结果。三者都按住加速键。5.8 米每二次方秒是规划目标，受速度响应滞后影响，实测转弯加速度会略有超出。长航程测试使用真实碰撞几何，不含伴机与渲染。浏览器截图使用软件渲染，只验证画面、交互和碰撞覆盖。实际显卡性能和 Windows 安装结果需单独核验。

## Continuum · 0.23.0

On the title screen, open **G** or tap **World Library** and pick a living coast. Go to **U → Continuum** to set the Free Flight director to **Off**, **Subtle** (default) or **Vivid**. **J** independently follows the channel. On a touchscreen, use the channel button below Pause to join or leave. Steering returns control. Challenge leaves the director and channel assistance off.

| Coast | Example |
| --- | --- |
| Copper Delta | `?theme=v2w015-shipyard&seed=8131&gen=4` |
| Windward Isles | `?theme=v2w015-strait&seed=8207&gen=4` |
| Hanging Quays | `?theme=v2w015-highport&seed=334458&gen=4` |

The amber diamond points out scenery. The aqua hexagon is optional. It appears only for an imported, impact-free wharf policy with a compatible speed, while flying forward along the opening section and with a locally clear prediction. The aircraft stays under your control. A suggestion can cross a hazard if actual motion differs from the prediction. Never rely on either marker for clearance.

Use **Export map** to move a V2Wpro 0.15 Atlas between devices. A seed reproduces the starting geography. A local `atlas` URL points to a slot on this device. The eight-slot library accepts JSON up to 256 KiB and keeps up to 256 visited cells and 72 representative flight records per map. These are aggregates, so some repeated flights replace an earlier record or leave it unchanged. They include no input recording. Retry starts the same traffic and sky phase. Reopening a map resumes its furthest saved clock from the starting deck. Use **Open a remixed copy** to try another shore. Your current map remains a separate entry. Export before clearing site data or cycling through eight more maps.

### How a sight is chosen

At 120 Hz, the [director](../src/game/continuumRun.ts) accepts only covered flight steps. Every fifteenth step it fits a cubic to seven velocity samples spaced 125 ms apart. For each component with sample times centred at zero, the design matrix has rows `[1,t,t²,t³]`. The last three fitted coefficients times 1, 2 and 6 give acceleration, jerk and snap at a common instant 375 ms ago. The curvature estimate is `|v × a| / max(1, |v|³)`. A shield correction resets the sample window. The delayed fit influences presentation only.

Near-surface time, height, steering changes and motion contribute to the estimated load. The two low-pass time constants are 1.5 and 15 seconds. Contacts add an eight-second decaying recovery term. Consecutive gates, time spent in one cell, archived outcomes and distance change the target openness. This is a design heuristic without individual physiological calibration.

Once per simulated second a frozen eye pose starts a five-heading scan. A target and four intervening terrain samples per heading spread the cost over 25 steps. Height and development pressure approximate visibility. Familiar cells lose novelty in proportion to `1/√(1+visits)`. Turn cost and a score margin keep landmarks from switching on every scan. The depth buffer can still hide a target behind a structure. Cloud and mist adjustments fade in gradually. The day cycle and ship poses follow the saved clock even when the director is off.

A requested remix starts with Mnemosyne's recovery or exploration proposal. A background worker compares up to four sites, prioritising return visits and recency even well beyond the lighted deck. The ranking combines terrain contrast, visits and change with a two-point approximation of development pressure. A launch without history falls back to the channel. Existing brushes keep their owners. Close the panel to cancel. Every accepted edit affects a separate map and takes one Atlas undo to reverse. In-flight tiles and collision geometry always use the immutable map from launch.

A single ray can fall directly inside a freight cut. For the selected site, integrate two strips extending 110 to 220 metres left and right from the visited cell centre over its full 220-metre length. Map the two Gauss–Legendre nodes ±1/√3 to each axis. Averaging eight evaluations is exact on tensor cubics. The actual response is only piecewise smooth because of drainage, traffic and clipping. Probe the industry limit and move along that secant within the allowed interval. Accept the candidate only if resampling improves absolute error by more than 0.01. The limit also bounds the step when a target is unattainable.

This design borrows visibility scoring from [FUEL](https://github.com/HKUST-Aerial-Robotics/FUEL/blob/main/fuel_planner/active_perception/src/frontier_finder.cpp), revisit avoidance from [EPICON](https://github.com/ZikangYuan/epicon/blob/main/global_planner/frontier_manager/src/global_planning.cpp), and comparison of candidate maps against target features from [IPCGRL](https://github.com/bic4907/instructed_pcgrl/blob/main/instruct_rl/reward_set.py). [GCOPTER](https://github.com/ZJU-FAST-Lab/GCOPTER/blob/main/gcopter/include/gcopter/minco.hpp) motivates tracking high-order derivatives. Our local estimator neither solves a minimum-snap trajectory nor trains a policy. The [Dynamis sighting](../src/flight/continuumProbe.ts) performs a one-second bounded point-mass sweep. Unknown coverage withholds the cue.

### Reproduce a flight

Run `node scripts/horizons-flight.mjs test-results/coasts.json --continuum` with a fresh path in an existing directory. The [flight record](../acceptance/continuum-flight.json) uses the same seeds and motion comparisons as Horizons, with an extra pair of observers set to Off and Vivid. The observers must export identical histories from the same accepted trajectory. Each run checks origin geometry after returning. Scene counts are 8 Hz observations of the selected bearing, which may be hidden by buildings. They cannot tell us what a human pilot noticed.

Use `node scripts/horizons-flight.mjs test-results/shores.json --remix` for the [synthetic map comparison](../acceptance/continuum-remix.json). Across three coasts, six seeds and four stations, each history has eight visits and one low pass. At eight separate shore points we measured the mean of `0.7 × pressure + 0.3 × clamp(height/110, 0, 1)`. The table gives mean absolute error from a design target, using the same points after each edit.

| Prior low pass | Target | Mnemosyne proposal | Site and profile | Centre-ray adjustment¹ | Area adjustment | Preserve terrain if useful |
| --- | --- | --- | --- | --- | --- | --- |
| Clear | 0.58 | 0.1431 | 0.0749 | 0.0426 | 0.0359 | 0.0337 |
| Impact | 0.18 | 0.2577 | 0.1237 | 0.0484 | 0.0442 | 0.0440 |

¹ The [previous centre-ray approach](https://github.com/styayur/Skimmer-Scraper/blob/9e8b74c/acceptance/continuum-remix.json) improved 134 of 144 cases. The revised visit weight and area estimate together improved 136 cases over the SDK proposal. Eight exploration cases became worse. In Shipyard 8207 at station −16 the full intervention moved from 0.5703 to 0.5320 against a target of 0.58.

When industry reaches the relevant limit with absolute error over 0.01, try the same architecture and weather on the existing watershed, first retaining the industry limit, then omitting the industry override. Each alternative must reduce the current estimated error by more than 0.01. This costs sixteen more surveys in 59 of the 144 histories. Seven histories chose an alternative. The final profiles improved 137, tied once and worsened six against the SDK proposal. Shipyard 8207 kept its local pressure and height with new architecture and canopy. Highport 8207 at station −3 still changed 0.5793 to 0.5558. The proposal often leaves later stations untouched. This is a landscape response comparison on synthetic histories. It does not measure pilot preference or safety.

[![Approach at Amber Heights with a pilot cue](../acceptance/continuum/wharf-aim.png)](https://github.com/styayur/Skimmer-Scraper/actions/runs/53104354538)

[After the first gate, back under manual control](../acceptance/continuum/amber-flight.png). Linux Chromium software rendering at 720 × 352 pixels. The small cyan hexagon shows a suggested position. The amber diamond marks a view. Neither steers the aircraft.

After building, run `npm run test:e2e -- living-coasts.spec.ts` to try the menu, file import, **J**, manual yaw and export in Chromium. Its [fixture](../tests/fixtures/wharf-highport-66107.json) contains the three retained policies from two rounds of V2Wpro wharf search in Highport 66107. The client selects the +67 m policy and carries all three records through export, including the −71 m impact. The installed Windows smoke flies all three routes on the ordinary clock, switches the director, checks local memory and opens a remixed copy. Its single rendering sample per crossing is diagnostic only. The installation and upgrade checks run separately from software WebGL tests.

### 连续世界

在标题页按 **G** 或轻触世界库进入三条新航线，按 **U** 展开「连续世界」。触屏可用暂停键下方的航道按钮加入或解除引导。可将自由飞行导演设为关闭、轻柔或鲜明。独立的 **J** 航道引导可随时用方向键接管，挑战模式保持手动。琥珀色菱形指示景物。导入带有无碰撞低空试飞策略的地图后，可以打开青色六边形提示。它只预估一秒内的局部运动。遇到不确定的地形就隐藏，实际飞行请自行避障。

地图库保存在本机，最多保留八张地图。每张地图最多记录 256 个访问区域和 72 条代表性航迹摘要。重试沿用本次加载时的船队和昼夜相位。重新打开地图时，从起飞区恢复到已保存的最远时刻。换设备请先导出地图，种子和本机槽位链接无法携带编辑记录。选择生成副本时，导演会参考低空失误、重复访问和两岸起伏，优先比较最近反复飞过的区域，也保留远离主航道的横向位置。后台选定位置后，用两岸八点高斯求积估算局部开发程度，再用有界割线调整工业强度。关闭面板即可取消。本次飞行周围的碰撞地貌保持不变。

运动估计每秒采样八次，用七点三次最小二乘拟合同时求加速度、加加速度和四阶导数，估计延迟为 375 毫秒。接触护盾会重置窗口。短期与持续负荷、航灯连击、停留时间和历史结果共同调整视野目标。五个方位共 25 次地形采样分散到连续的模拟步中，选景时兼顾遮挡、转向代价和陌生程度。它是可调的景观提示，实际体感仍需玩家评估。

用 `--remix` 可重现上表的合成历史对照。八个检查点与择址、求积点均分开，误差表示两岸开发压力及地形起伏的加权值与设定目标的距离。144 例中，旧版中线取样有 134 例改善。更新重访权重并改用面积估算后，相对原始建议有 136 例改善，8 例变差，全部发生在探索模式。开发强度触及边界而误差仍超过 0.01 时，保留原流域并比较两种改造。先保留开发强度边界值，再只改建筑、植被和天气。每种方案都要使估算误差再减小 0.01 以上才会采纳。59 例各补测 16 点，7 例采用新方案。独立检查点上最终 137 例改善，1 例持平，6 例变差。后段部分站位不在原建议的影响范围内。该对照只衡量具体地点的景观调整幅度，不能推断玩家偏好或碰撞概率。
