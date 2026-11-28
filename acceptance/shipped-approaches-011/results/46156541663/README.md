# 正式 Web 2636dcaa 的三个预登记手动入口

Canopy、Caldera 和 Lattice 各实飞一次。三个入口均捕获指定顶面，第二次 LB 生效并最终回到自由飞行。三次均为零护盾受击、零采样机身侵入。托管 Chromium 通过普通世界库保存并重开原始 GLB，使用预登记出生位置、航向与标准映射手柄输入。游戏以 120 Hz 运行。[冻结设计与判定](https://github.com/styayur/Skimmer-Scraper/blob/1ccf35240747aeb7405679d1b517823a7b3f072b/acceptance/shipped-approaches-011/DESIGN.md) · [托管运行](https://github.com/styayur/Skimmer-Scraper/actions/runs/46156541663) · [逐世界判定](raw/directed-summary.json)

| 世界与顶面 | 出生位置，米 | 航向 | 捕获、释放区间 | 连续目标样本 | 目标弦长 | 全程最小采样实体间距 | 实飞原件 |
| --- | --- | ---: | --- | ---: | ---: | ---: | --- |
| Canopy · box-64 | (−29, 15.8, −23.5) | −90° | 4、8 | 16 | 16.075 m | 6.321 m | [细采样](raw/attempts/canopy/1/frames.json) · [原诊断](raw/attempts/canopy/1/flight.json) · [读回](raw/attempts/canopy/1/reader.json) |
| Caldera · mound-49 | (−4.85, 26.4, −49.5) | 180° | 6、8 | 8 | 7.190 m | 6.510 m | [细采样](raw/attempts/caldera/1/frames.json) · [原诊断](raw/attempts/caldera/1/flight.json) · [读回](raw/attempts/caldera/1/reader.json) |
| Lattice · box-0 | (−22, 7.84, 57.2) | −45° | 6、8 | 8 | 7.190 m | 5.885 m | [细采样](raw/attempts/lattice/1/frames.json) · [原诊断](raw/attempts/lattice/1/flight.json) · [读回](raw/attempts/lattice/1/reader.json) |

与正式 `67a56870` 逐条配对后，75 个 64 ms 原始飞行样本与每个世界的 18 项指标均相同。两个独立浏览器会话产生了不同的 Three 几何 UUID，291 个 16 ms 细采样在此字段上有原始差异。按实例一一映射 UUID 后，全部细采样、12 个手柄按钮边沿和碰撞探点均一致。比较文件保留两次的原始 UUID、每项指标的两份数值和差异索引。[逐样本与指标对照](compare-previous.json) · [67a56870 原始实飞](https://github.com/styayur/Skimmer-Scraper/blob/c74fbcdd824341b83da430a5cd9799ac63af6274/acceptance/shipped-approaches-011/results/46141440292/README.md)

浏览器加载 `/assets/index-Bi3uLL--.js`，1,309,102 字节，SHA-256 为 `d801b2b027fd9bbfbe954f163d138a402d75fcd05446a986430c200fb2c72c98`。正式源码为 `2636dcaa7a807c978d745938744dfcfa00758907`。托管 runner 的 105 个文件与正式主线工件 `15267273616` 逐一匹配。起飞前的真实碰撞调查单独上传，随后完整存档三次尝试。此项覆盖模拟标准手柄下的定向入口，三个入口单独计数。[正式 CI](https://github.com/styayur/Skimmer-Scraper/actions/runs/46156195974) · [产物与 105 文件核验](distribution.json) · [起飞前的探点](raw/geometry-survey.json) · [归档及逐成员 SHA-256](run.json) · [同包的 34＋5 托管运行](https://github.com/styayur/Skimmer-Scraper/actions/runs/46156531674)
