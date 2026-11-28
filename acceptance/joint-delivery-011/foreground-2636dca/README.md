# 2636dcaa 实机长飞与资源预算

Skimmer v0.10.0 与主线 `2636dcaa7a807c978d745938744dfcfa00758907` 在同一 Radeon 780M、D3D11、1920 × 1080 High 上飞行。每段同时达到 901 秒模拟及墙钟时间，使用相同的 72 次接近姿态、三个种子、两次世界翻转、默认音乐和三台伴机。独立时段交换测试顺序。[预登记规则](https://github.com/styayur/Skimmer-Scraper/blob/52ffe404e3572d852a39ec9ae18d997f7f31c531/acceptance/foreground-qualification/final-repeat.md#cross-period-abba-follow-up)

| 时段 | 平台 | 先飞 | 平均 FPS · 旧 → 新 | p95 毫秒 · 旧 → 新 | 两段间隔 |
| --- | --- | --- | ---: | ---: | ---: |
| 1 | [web](period-1-web.json) | 旧版 | 103.21 → 108.07 | 16.7 → 16.7 | 193.9 秒 |
| 1 | [windows](period-1-windows.json) | 主线 | 100.59 → 106.32 | 10.7 → 10.2 | 195.7 秒 |
| 2 | [windows](period-2-windows.json) | 旧版 | 105.69 → 106.28 | 10.3 → 10.2 | 194.4 秒 |
| 2 | [web](period-2-web.json) | 主线 | 112.21 → 108.06 | 16.6 → 16.7 | 193.4 秒 |

四组均达到平均 FPS 降幅上限 5% 和 p95 增幅上限 10%。最后一组 Web 的帧率下降 3.70%。两时段间另飞 Kinetic City，各端均超过 180 秒。Web 为 107.90 FPS / p95 16.7 毫秒，Windows 为 107.72 FPS / p95 11.0 毫秒。两端最高均为 36/41 个驻留区块，过期任务目标为零。[Kinetic City 结果](kinetic-budget.json) · [每段焦点、温度、时钟、原始文件摘要及未启动准入](readback.json)

复算时将归档中的完整采集目录传给下列脚本，并指定本次的 `compare-foreground.mjs` 路径及输出目录。脚本重新校验真实帧间隔、输入顺序、测量间隔和资源预算。传感器统计只选取完整落在测量时间内的读取。

```sh
python verify-foreground-periods.py COLLECTION COMPARATOR OUTPUT
```
