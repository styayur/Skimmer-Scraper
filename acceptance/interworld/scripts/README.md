# 复验说明

这些脚本用于复核已经完成的试飞记录。游玩请直接双击交付目录的 Play-Windows.cmd 或 Play-Web.cmd。

- 源码使用 Skimmer 60bb8a0 及锁文件依赖。脚本放在独立工作目录，当前目录为游戏仓库。脚本中已将本机固定路径替换为相对路径或 PATH 中的 7z.exe。需要 Node 24、Python 3、Chrome、FFmpeg，提取 CI 数据另需 gh 和 7-Zip。
- 实时录屏使用 record.mjs。脚本旁设 capture 和 RC3/media 两个输出目录。127.0.0.1 端口 4412 提供 RC.2 静态包，8138 提供 RC.3。传入 boost2、boost3、route、air、song、atlas 或 drift 录制单段。对照视频按 Shift 按下时间对齐，左右各缩至 960 × 540，左右拼接，取新版声音。所有视频均来自实际游戏页面。高线复飞参数为 high，单独输出 high.mp4。
- 使用 node cross.mjs repeat 8138 507816 27 和 node steady.mjs steady 8138 507816 27 可分别重复不请求回收及定点回收的跨界检查。模拟手柄使用 pad.mjs。两者使用测试时钟。flights 下的 json.gz 可按 gzip 解压，capture 的 keys、log 和帧数可对照实录。键入与页面回调时间可能因机器而变化。
- 硬件测试使用已构建的 dist，游戏仓库旁的 baseline/site 为 0.13.0 静态版。通过 measure.ps1 的 Series 和 Items 参数逐组运行，每组使用独立目录。chrome1 包含 silk-expanse、celestial-archipelago、luminous-subterra。chrome2 包含 core-mesh、core-hybrid、sakura、legacy。chrome3 单测 sakura。native 对五项主测分别加前缀 wv2-，程序位于脚本旁 isolated-rc3，配合 windows-source.json 核对。hardware 中的 result、samples 和 os 数据按文件 gzip 压缩，解压后用 hardware.py 汇总。图形驱动、焦点和供电会影响结果。
- Windows CI 归档保存为 windows-artifact.zip 并展开至 win-build。verify-win.ps1 核对构建、安装器及程序。portable-check.mjs 复飞现成的 RC3/Interworld-Windows-portable.zip。migration.py 在 CI 产物保留期内可重新拉取候选预演的原始回执。为保留可核验的结果，migration.json 记录了每一份归档摘要和各阶段精简回执。
- 画廊和 Web 的解压验证分别使用 check-gallery.mjs 和 verify-web.py。离线重建说明在交付包 Web-build-cache-win-x64.zip 内。
