# Artwork provenance / 图标来源

DeskTodo's source code is licensed under [MIT](LICENSE). This file records the evidence available for the existing app artwork; it does not assign an additional artwork license or identify an unverified creator or model.

DeskTodo 代码采用 MIT。本文记录现有图标可以核实的来源信息，不额外指定图片许可，也不推断未经证实的作者或模型。

| File / 文件 | Role / 用途 | SHA-256 |
| --- | --- | --- |
| `build/icon-src.png` | Original image kept with the project / 工程保留的源图 | `2d0c18360c86e30ad048cea244d7982431a66f238aacdad06a68ef12b86fdba9` |
| `build/icon.png` | PNG build icon / PNG 构建图标 | `923259b0f78b1480526d35909d66ef8b0efb75419cfc2e8c250d199f9e0c86f5` |
| `build/icon.icns` | macOS build icon / macOS 构建图标 | `c0e1c9bdaa1f5e3b0899e6f9a44103b2ce09edf3a443d66a439dbbe8cbb97ac3` |
| `assets/tray.png` | Tray icon / 托盘图标 | `cfe6fa818514bc5984b2225f46ffa93fcb91b135aca0d508f2a3ebb8c8d9f9ba` |

The three PNG files contain embedded XMP metadata with the credit **“Made with Google AI”** and the digital source type `trainedAlgorithmicMedia`. That metadata is retained. No generation prompt, specific model name, creator attribution or separate artwork license was found in the project records reviewed on 2026-11-25. The ICNS file is the existing macOS build asset; its presence alone does not establish a separate source or license.

上述三份 PNG 的内嵌 XMP 均记录 **“Made with Google AI”** 和 `trainedAlgorithmicMedia`，原有元数据保留。2026-11-25 核对的工程记录中没有找到生成提示词、具体模型名、作者署名或独立图片许可。ICNS 是现有 macOS 构建资源，不能仅凭文件存在推断另一套来源或许可。

Packaged Electron builds include third-party components. Keep the Electron and Chromium license notices supplied with the runtime when distributing binaries; the project's MIT text does not replace those notices.

Electron 安装包含第三方组件。分发二进制时保留运行时随附的 Electron 与 Chromium 许可说明；本项目 MIT 正文不替代这些说明。
