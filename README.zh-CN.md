# Skimmer-Scraper · 掠面飞行

贴着屋顶飞行，俯冲穿过桥洞，跟随风群探索九片相连的天空。可以独自上路，也可以带上最多三架伴机。无需账号。

**[在线游玩](https://styayur.github.io/Skimmer-Scraper/)** · [Windows x64 下载](https://github.com/styayur/Skimmer-Scraper/releases/latest) · [穿越实录](https://github.com/styayur/Skimmer-Scraper/releases/download/v0.17.0/migration.webm) · [English](README.md)

![与伴机一起飞越城市](docs/game-off/zh-CN-flight.png)

*截图来自 [0.9.1 预览版](docs/GAME-OFF.md#listing-screenshots)。*

[![CI](https://github.com/styayur/Skimmer-Scraper/actions/workflows/ci.yml/badge.svg)](https://github.com/styayur/Skimmer-Scraper/actions/workflows/ci.yml) [![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-38776b)](LICENSE)

## 第一次起飞

在**自由飞行**中[从光脉地窟出发](https://styayur.github.io/Skimmer-Scraper/?theme=luminous-subterra&seed=334458&gen=4)。按 **Enter** 沿堤面直飞。风群聚拢时拉起机头，穿过天井。看到丝域的提示后按 **J** 随群穿越，也可以留在原地继续探索。

自由飞行默认开启护盾，可以抵挡撞击。想挑战生存时间，选择**挑战模式**。飞回任意表面 32 米以内即可补满宽限时间（默认 5 秒）。撞击或倒计时归零都会结束本局。个人最佳成绩保存在本机。

| 操作 | 默认按键 |
| --- | --- |
| 压低 / 拉起机头 | W / S 或 ↑ / ↓ |
| 左右滚转 · 左右偏航 | A / D · Q / E |
| 加速 · [贴面滑翔](docs/SURFACE-GLIDE.md) | Shift / RT · Space / LB |
| 切换视角 · 重试 · 暂停 | C · R · Esc |
| 飞行设置 · [迁徙图鉴](docs/EMERGENCE.md) · 世界管理 · 机库 | F · G · U · M |
| 飞行指南 · 电台 | H · T |

## 连续世界 · 0.23.0

山海航线、可选导演和多航迹拱门修订需要 0.23.0。用 V2Wpro 0.15 的世界记忆文件可以带回访问过的地点和保存的操纵策略。

![琥珀山港的飞行建议来自 V2Wpro 试飞记录](acceptance/continuum/wharf-aim.png)

按 **G** 从赤铜河口、迎风列岛或悬岸山港起飞。琥珀色标记指向沿途景物，也可以随心探索。在 **U → 连续世界** 里可调整或关闭飞行导演、导出地图，或根据走过的航线生成一份新海岸。副本单独保存，本机保留最近八张地图。

[山海航线与地图记忆](docs/HORIZONS.md#continuum--0230) · [重飞修订后的潮门](docs/TIDAL.md) · [在 V2Wpro 中编辑地图](https://styayur.github.io/V2Wpro/)

## 远航 · 0.22.0

这三条航线需要 0.22.0。要从源码试飞，请按[本地运行](#本地运行)中的步骤启动游戏。[0.21.1 发行包](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.21.1)尚未包含远航。

按 **G** 选择**赤焰船坞**、**风轮海峡**或**云轨山港**。沿弯曲桥面上方的十六对航灯飞行。自由飞行中按 **J** 跟随航道，按住 **Shift** 体验弯道限速，转向即可接管。挑战模式全程手动。三片海岸独立保留种子和纪录，原有九境迁徙图鉴保持不变。[航线、操作与实测](docs/HORIZONS.md#中文)

## 飞机与世界

在机库导入 [GLB 飞机](docs/MODELS.md)。要重飞同一布局的[自定义世界](docs/WORLD-IMPORT.md)，请同时保存原始 GLB 和种子。模型留在本机。[Windows 客户端](docs/windows-desktop.md)还支持[世界包](docs/world-pack-v1.md)。

本地伴机无需密钥。可选的云端[电台](docs/RADIO.md)和[语音服务](docs/VOICE.md)可能向服务商发送消息、飞行信息、录音或朗读文本，并产生费用。密钥仅保存在页面内存中。麦克风输入默认关闭，启用后按住 **V** 录音，松开发送。

## 潮门与旧航线

[沉浸 II · 0.21.0](docs/TIDAL.md)新增两条潮门航线、十二道拱门和三座浮台。按 **P** 回看最近四秒并拍照，按 **I** 在本机复查，按 **K** 保存首分钟航迹。下载见[已发行版本](https://github.com/styayur/Skimmer-Scraper/releases)。

0.18 版可以从[河口航道](https://styayur.github.io/Skimmer-Scraper/?theme=v2w091-estuary&seed=8131&gen=4)起飞。仅带 `v2w091-` 前缀的世界使用当时的流式接口。详见[航线与兼容性](release-notes/v0.18.0.md)。

集成版在网址后加 `?motion=kinematogenesis&region=migration` 进入[迁移平台](acceptance/kinematogenesis/README.md)。K 存档、L 回放，移除参数恢复常规飞行。

## 本地运行

使用支持 WebGL2 的浏览器。安装 Node.js 和 npm 后，在仓库根目录运行

```sh
npm ci
npm run dev
```

预览生产构建时，依次运行 `npm run build` 和 `npm run preview`。另见[架构](docs/ARCHITECTURE.md)、[验证](docs/ACCEPTANCE.md)和[发行记录](https://github.com/styayur/Skimmer-Scraper/releases)。

## 许可

采用 [AGPL-3.0-only](LICENSE)。0.1.0 和 0.2.0 仍适用原有的 [MIT 许可](licenses/PROJECT-MIT-v0.2.0.txt)。参见[致谢与第三方声明](CREDITS.md)和[许可沿革](docs/LICENSE-AUDIT.md)。
