# Horizons · 0.22.0

[中文](#中文) · [Archive identities](../acceptance/v0.22.0.json) · [Controls](../README.md#first-flight)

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
