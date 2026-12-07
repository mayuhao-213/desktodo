# Artwork provenance / 图标来源

## Project illustrations / 项目介绍图

The following illustrations were created for this project on 2026-12-07 using the built-in imagegen tool. The cover uses the owner's existing HAO² character as its identity reference: dark hair, black glasses and a navy hoodie. It is a conceptual illustration of an agent companion, not evidence of native pet integration in a particular host.

以下两张图于 2026-12-07 使用内置 imagegen 制作。海报沿用项目所有者提供的 HAO² 形象参考；架构图依据当前任务服务与接口实现绘制。海报为概念插画，真实应用截图仍为 `docs/preview.png`；图中桌宠原生入口标为待适配。

| File / 文件 | Role / 用途 |
| --- | --- |
| `docs/hero-hao2.png` | Project cover featuring HAO² as an agent companion / HAO² Agent 项目海报 |
| `docs/architecture.png` | Shared local task architecture and pending pet integration / 本地共享任务架构与待适配桌宠入口 |

This provenance entry does not assign a separate artwork license or establish compatibility with third-party hosts.

## Existing application icons / 既有应用图标

DeskTodo's source code is licensed under [MIT](LICENSE). This file records the evidence available for the existing app artwork; it does not assign an additional artwork license or identify an unverified creator or model.

DeskTodo 代码采用 MIT。本文记录现有图标可以核实的来源信息，不额外指定图片许可，也不推断未经证实的作者或模型。

| File / 文件 | Role / 用途 | SHA-256 |
| --- | --- | --- |
| `build/icon-src.png` | Historical original retained outside the public archive / 历史源图，保留在公开归档之外 | `2d0c18360c86e30ad048cea244d7982431a66f238aacdad06a68ef12b86fdba9` |
| `build/icon.png` | PNG build icon / PNG 构建图标 | `923259b0f78b1480526d35909d66ef8b0efb75419cfc2e8c250d199f9e0c86f5` |
| `build/icon.icns` | macOS build icon / macOS 构建图标 | `c0e1c9bdaa1f5e3b0899e6f9a44103b2ce09edf3a443d66a439dbbe8cbb97ac3` |
| `assets/tray.png` | Tray icon / 托盘图标 | `cfe6fa818514bc5984b2225f46ffa93fcb91b135aca0d508f2a3ebb8c8d9f9ba` |

The historical `build/icon-src.png` is not part of the public source archive. The required `build/icon.png`, `build/icon.icns` and `assets/tray.png` are included; building from this source does not require the historical original.

历史源图 `build/icon-src.png` 不在公开源码归档中。构建所需的 `build/icon.png`、`build/icon.icns` 和 `assets/tray.png` 均已包含；从本源码构建不依赖历史源图。

The provenance record for the historical original and the included PNG build/tray icons reports embedded XMP metadata with the credit **“Made with Google AI”** and the digital source type `trainedAlgorithmicMedia`. Metadata in the included PNGs is retained. No generation prompt, specific model name, creator attribution or separate artwork license was found in the project records reviewed on 2026-11-25. The ICNS file is the existing macOS build asset; its presence alone does not establish a separate source or license.

历史源图与所含 PNG 构建图标、托盘图标的来源记录均记载 XMP 中的 **“Made with Google AI”** 和 `trainedAlgorithmicMedia`；所含 PNG 的原有元数据保留。2026-11-25 核对的工程记录中没有找到生成提示词、具体模型名、作者署名或独立图片许可。ICNS 是现有 macOS 构建资源，不能仅凭文件存在推断另一套来源或许可。

Packaged Electron builds include third-party components. Keep the Electron and Chromium license notices supplied with the runtime when distributing binaries; the project's MIT text does not replace those notices.

Electron 安装包含第三方组件。分发二进制时保留运行时随附的 Electron 与 Chromium 许可说明；本项目 MIT 正文不替代这些说明。
