# Vertical Core 历史联合验收复核 / Historical joint review

2026-12-12 复核了 [#115](https://github.com/styayur/Skimmer-Scraper/pull/115) 的固定提交。
归档完整性与跨仓身份核对通过。**性能资格仍未通过。** 以下数据来自 Vertical Core 历史归档，
本次没有重跑物理 GPU 实验，也没有用旧记录给 Verdant Abyss 授予运动资格。

## 证据索引

| 角色 | 固定来源 |
| --- | --- |
| 历史验收分支 | [Skimmer ed89a565a5c9f4118488bbf12eaa969c02e0e9d1](https://github.com/styayur/Skimmer-Scraper/tree/ed89a565a5c9f4118488bbf12eaa969c02e0e9d1/acceptance/metropolis-foundation) |
| Web 构建来源 | [Skimmer eee5c1aad687e174492a7d265807f48c5ee2ee2b](https://github.com/styayur/Skimmer-Scraper/commit/eee5c1aad687e174492a7d265807f48c5ee2ee2b) |
| 世界包 | [V2Wpro 272c0135d6fef314148c9458b402e142e03061e7](https://github.com/styayur/V2Wpro/tree/272c0135d6fef314148c9458b402e142e03061e7/examples/vertical-core) |
| 运动证据 | [Jielliuq 5f3c9907f49e8ce5cf72939ef79b9955b11d6ff5](https://github.com/styayur/Jielliuq/tree/5f3c9907f49e8ce5cf72939ef79b9955b11d6ff5/acceptance/vertical-core-phase1) |

相对于受测游戏提交，#115 仅在 `acceptance/metropolis-foundation/` 下新增 578 个文件，
Git 对象原始内容合计 278,347,277 字节。其中 110 张 PNG 共 260,452,036 字节。
两份 Web ZIP 分别对应旧版焦点故障和修复后的构建。截图、原始测量与旧包有复查价值，
全部保留在固定历史提交。Alpha 分支只收录本索引和复核脚本。

| 历史材料 | 文件数 | 字节 | 用途 |
| --- | ---: | ---: | --- |
| [hardware](https://github.com/styayur/Skimmer-Scraper/blob/ed89a565a5c9f4118488bbf12eaa969c02e0e9d1/acceptance/metropolis-foundation/hardware/index.json) | 492 | 257,680,236 | 文件摘要、截图、逐帧采样和失败记录 |
| [records](https://github.com/styayur/Skimmer-Scraper/tree/ed89a565a5c9f4118488bbf12eaa969c02e0e9d1/acceptance/metropolis-foundation/records) | 57 | 6,397,610 | 离线输入、程序身份、窗口状态和审计凭据 |
| [packages](https://github.com/styayur/Skimmer-Scraper/tree/ed89a565a5c9f4118488bbf12eaa969c02e0e9d1/acceptance/metropolis-foundation/packages) | 2 | 14,123,714 | 故障与修复的离线 Web 构建 |
| [报告及工具](https://github.com/styayur/Skimmer-Scraper/blob/ed89a565a5c9f4118488bbf12eaa969c02e0e9d1/acceptance/metropolis-foundation/PHASE1_REPORT.md) | 27 | 145,717 | 复现步骤及原始验收条件 |

## 复核结果与未决问题

- `verify-records.py` 调用 `verify-panel.py` 复算 75 次尝试中的 73 次有效测量。归档保留了两次失败，
  `final-quad-chrome-default` 的视口为 1442 × 822，未满足 1920 × 1080，
  `final-focus-web-mesh` 在性能采集阶段等待远景超时。旧包的按键超时和隐藏按钮误触仍保存在 `records/zip-entry/b4a8406/`。
- 9 项城区测量和 2 对历史比较超出原门槛。一次 Hybrid 长测出现 46 个至少 500 毫秒的间隔。
  两次后续观察各有 343 个样本，均未确认 Windows 前台归属。长帧问题仍然开放。
- 复核了 8 组离线输入、12 次快速关窗、Windows 客户端身份及 50 轮远景开关和资源回收记录。
  Windows 检查依据保存的安装及运行凭据，本次没有重新下载历史安装器。
- `verify-bundle.py` 逐字节核对修复版 Web ZIP 与新解压出的 117 个文件。
  `verify-exchange.py` 分别检查生产包、游戏内置包和 ZIP 内的 manifest 与六个资源，
  关联 72 个碰撞身份、5 条声明路线、种子 11、出生点、变换、资格记录和回放哈希。
  [交换回执](https://github.com/styayur/Skimmer-Scraper/blob/ed89a565a5c9f4118488bbf12eaa969c02e0e9d1/acceptance/metropolis-foundation/records/exchange-eee5c1a.json)
  记录了当时与原始构建目录的比较。本次没有该目录，输出 `originalDistCompared: false`。

| 归档内容 | SHA-256 |
| --- | --- |
| Web ZIP，7,061,851 字节 | `a4cba1200724405a2434d2101d0ade02c0860e8d7b687593cb6b83325d4ebc62` |
| Manifest | `5358638989276ef3665b444c9abd0c48c44d645fd4a09769e9c81365056c28ae` |
| 碰撞 | `1c60c0d1ce740ff3fad4836c3dfff8e76abd94ffbd6e4a2359a99d635342d3b5` |
| 运动 | `e6de370b3432bafeab3f15c8b22fdc09002211f10c4122e3b23eadfd166398c7` |
| 回放 | `62d1431372ee12a62f2f598a5eea70f38d1cf8357a468527a9f8ca1537236fe1` |

## Reproduce the review

Use Git and Python 3.10 or newer. Check out the exact report, producer and solver commits above into
three separate directories. Shallow checkouts work. From the Alpha game repository run

```sh
python scripts/verify-history.py ../history-skimmer ../history-v2wpro ../history-jielliuq
```

The [runner](../scripts/verify-history.py) checks each HEAD and reads committed Git blobs into a private
temporary tree. It checks the four Python source digests and the Web ZIP digest before executing the
review scripts in isolated interpreters with assertions enabled. It rejects unsafe paths, duplicate names,
links, unexpected member counts and oversized archives. It never launches an archived game binary.
The last JSON object records the exact input revisions, comparison results and unresolved performance
status. A successful exit confirms historical integrity. The Alpha needs its own build and flight evidence.
