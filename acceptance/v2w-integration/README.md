# Integration · stream acceptance

This study used the regular build at `4eb9822` and Jielliuq 0.6.0. Append `?theme=v2w091-estuary&seed=8131` or `?theme=v2w091-snowmelt&seed=66107` to the game URL. Production approval was still pending at the time. The [0.18.0 release](../../release-notes/v0.18.0.md) later used Jielliuq 0.7.0 for these links and documented the legacy switch.

The clean JSON and JPG files are from 4eb9822 using the normal production build, the browser game clock and keyboard capture/release. The runner is [V2Wpro tools/stream-contact.js](https://github.com/styayur/V2Wpro/blob/435ce0bcff66e536d222c25f577d600b218bbb93/tools/stream-contact.js). Use the built dist, theme without prefix, seed, new output path and 1100. The companion [runs.json](runs.json) preserves dirty build flags and unsuccessful earlier attempts. The two 10 km studies (`port-long` and `diagonal6`) used different inputs on a modified `f3851f5` checkout. They do not establish general flight safety.

Local Chromium smoke test on the development checkout completed 92 of 96 cases successfully. Four initial failures included provenance and three timing-sensitive assertions. A clean rebuild at 4eb9822 and a D3D11 retry of the four files passed all six cases there. The CI suite ran the full matrix independently. No native desktop distribution or device performance qualification.

两条链接可在当时的常规构建中打开对应航线。两份 clean 记录来自干净提交，使用浏览器键盘事件完成吸附、持续贴面和主动释放。早期构建和失败样本单独保留。测试时尚未获准上线，后来发布的 0.18.0 为这两条航线采用了 Jielliuq 0.7.0，仍可显式切回旧版运动模型。
