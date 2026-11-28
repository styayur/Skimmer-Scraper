# Windows scene occlusion captures

These original full-canvas PNGs come from the depth-only candidate on the hosted Windows D3D11 Microsoft Basic Render Driver. Each image is byte-identical to its corresponding stock PNG in the same run. The camera and scene remained fixed across each row. Only the sensitivity control temporarily bypassed depth testing on opaque scene meshes.

| Scene | Normal scene depth | Opaque depth tests bypassed | Depth tests restored | Pixels changed by bypass | Pixels changed after restoration |
| --- | --- | --- | --- | ---: | ---: |
| Sakura Megacity | [Normal PNG](sakura-normal.png) | [Bypassed PNG](sakura-bypass.png) | [Restored PNG](sakura-restored.png) | 185,737 | 0 |
| Kinetic City | [Normal PNG](kinetic-normal.png) | [Bypassed PNG](kinetic-bypass.png) | [Restored PNG](kinetic-restored.png) | 145,632 | 0 |

Both scenes retained an offscreen 24-bit depth attachment. The candidate's default framebuffer had zero depth bits and four MSAA samples. [Depth and pixel audit](../audit.json) · [Original Sakura ZIP](../windows-2022-sakura.zip) · [Original Kinetic ZIP](../windows-2022-kinetic.zip)
