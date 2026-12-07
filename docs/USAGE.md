# DeskTodo 使用指南

[返回项目介绍](../README.md)

## 运行桌面端

需要 Git、Node.js 20+ 和 npm。安装开发依赖时会下载 Electron。

```bash
git clone https://github.com/mayuhao-213/desktodo.git
cd desktodo
npm ci
npm start
```

单击悬浮计数器或托盘图标打开面板；`Cmd/Ctrl+Shift+T` 切换。回车添加，双击编辑，日历设置截止时间，旗子设置新任务优先级。圆形复选框完成待办，图钉固定窗口。托盘菜单退出应用。

## 连接 Agent

先完成上面的源码克隆。在源码目录只安装运行依赖，即可使用 CLI 与 MCP，无需 Electron：

```bash
npm ci --omit=dev --ignore-scripts
node bin/desktodo.cjs list
node bin/desktodo.cjs create "整理一个值得分享的 case"
node bin/desktodo.cjs config
```

`config` 输出实际 Node 和脚本绝对路径对应的 MCP stdio 配置。将条目加入支持本地 MCP 的宿主；如果宿主采用 TOML 等格式，保留同样的 `command` 与 `args`。该命令不会自动修改宿主设置。

GUI 宿主找不到 Node 时，以这份绝对路径配置为准。`--data-dir /absolute/path` 或 `DESKTODO_USER_DATA` 可指定独立数据目录。桌面端和 Agent 要共享同一份清单，应指向同一个目录。

| 工具 | 用途 |
| --- | --- |
| `todo_list`, `todo_get` | 读取待办及版本 |
| `todo_create` | 添加待办 |
| `todo_update`, `todo_remove` | 按版本修改或删除 |
| `todo_open` | 在支持 MCP Apps 的宿主中打开面板 |

每次修改带唯一 `operationId`；重试不确定的结果时，复用相同参数和编号。修改、删除还需传入读取时的 `expectedRevision`；冲突会返回 `CONFLICT`，此时重新读取并处理用户想要的改动，避免覆盖另一端的新内容。

记录待办不会执行任务。宿主 Agent 可在用户委派范围内使用自己的工具完成工作，再更新任务；DeskTodo 没有内置执行 Worker 或后台调度器。

## Skill、插件与桌宠

随源码提供 [Skill](../skills/desktodo/SKILL.md)、[plugin.json](../plugin.json) 与 [mcp.json](../mcp.json)。兼容宿主可以加载这些入口；Skill 本身不包含待办运行服务。

源码 ZIP 解压后仍需 `npm ci --omit=dev --ignore-scripts` 安装运行依赖，不假设宿主的插件管理器会代装。需要独立插件目录时：

```bash
npm ci
npm run build:plugin
node dist-plugin/bin/desktodo.cjs config
```

生成的 `dist-plugin/` 已打包运行依赖，需要 Node.js 20+；无需 Electron，也无需在该目录再次安装 npm 依赖。可以使用插件清单，或通过 `config` 输出连接普通 MCP。

嵌入面板采用 MCP Apps；不支持面板的宿主仍可调用任务工具。具体产品的插件格式、ZIP 导入、桌宠按钮及唤起方式需要分别适配。目前通用 MCP SDK 与隔离 MCP Apps 宿主已经测试，尚未在 Codex、Claude Code、Qoder 或某个特定 dsh-pet 版本中完成原生安装验收。

## 数据与备份

| 系统 | 默认目录 |
| --- | --- |
| macOS | `~/Library/Application Support/DeskTodo/` |
| Windows | `%APPDATA%/DeskTodo/` |
| Linux | `$XDG_CONFIG_HOME/DeskTodo/`，未设置时使用 `~/.config/DeskTodo/` |

开发版 Electron 的应用名称可能影响数据目录；可显式设置同一 `DESKTODO_USER_DATA` 确保共享。

任务保存在 `tasks-v1.json`，桌面窗口配置保存在 `settings.json`。首次启动会迁移旧 `todos.json`，保留 `todos.legacy-backup.json`。**备份或恢复前，请退出全部桌面端、CLI 服务和 MCP 客户端。** 降回 3.1 不会读取新 `tasks-v1.json` 中的修改。

多个客户端通过本地 Unix socket / Windows named pipe 访问同一份文件；无 HTTP 监听、云同步或遥测。首个连接进程持有服务，退出后其他客户端按需重连；可运行 `desktodo serve` 保持服务。

截止提醒只在桌面版运行期间尝试，系统通知送达尚未验证；嵌入面板不发送系统通知。Agent 工具会把任务文本交给配置的宿主，宿主可能进一步传给模型服务；本地存储不代表任务内容始终离线处理。

## 开发与打包

| 目录 | 适合从这里开始 |
| --- | --- |
| `src/core/` | 复用任务存储、修改规则与旧数据迁移 |
| `src/service/` | 接入本地共享任务服务 |
| `src/mcp/` | 查看或扩展 Agent 工具 |
| `src/renderer/` | 修改桌面端与嵌入面板共用的界面 |
| `src/host/` | 使用 MCP Apps 面板与宿主桥接 |
| `skills/desktodo/` | 调整 Agent 的使用说明 |

重建 UI、生成 npm tgz 或插件目录需要开发依赖；先前只装运行依赖的情况下，重新运行 `npm ci`。

```bash
npm ci
npm test
npm run build:ui
npm run build:plugin
npm pack
npm run dist
npm run dist:win
```

这些命令依次覆盖依赖安装、测试、面板构建、独立插件目录、本地 npm 归档、macOS Universal DMG/ZIP 与 Windows x64 NSIS/portable 构建。只运行所需命令；`npm pack` 生成本地产物，不发布到 npm。桌面构建未签名、未公证，构建目标不等于该平台运行验收已完成。

本地 npm 包可在另一个目录安装：

```bash
npm install --omit=dev /absolute/path/desk-todo-3.2.0-alpha.1.tgz
./node_modules/.bin/desktodo list
./node_modules/.bin/desktodo config
```

## 当前版本与已知问题

3.2.0-alpha.1 源码已公开，npm 包、桌面安装包、可下载插件 ZIP 和 GitHub Release 尚未公开发布。

- 核心、传输与真实 MCP 测试位于 `test/`；隔离 UI 测试覆盖跨客户端修改、持久化及冲突行为。
- 桌面端与嵌入面板可能在修改保存成功后，因随后刷新失败而显示保存错误。重试创建前先核对列表，避免重复；该问题尚未修复。
- Windows named pipe、Intel Mac 运行、原生宿主与桌宠接入、系统通知送达仍待验证。
- 没有跨设备同步、后台自动代办、Task/Run 执行引擎或自动调度。

## English setup notes

Requires Git, Node.js 20+, and npm. After cloning, run `npm ci && npm start` for the desktop app, or `npm ci --omit=dev --ignore-scripts` for the headless component. Then run `node bin/desktodo.cjs config` to obtain absolute-path MCP configuration for a compatible local host.

The Skill documents how to call the runtime; it does not install it. `npm run build:plugin` creates a self-contained Node plugin directory after development dependencies are installed. Host-specific import and native pet controls remain unverified.

Clients share a local profile. Back up only after closing every desktop, CLI service, and MCP client. Tool results may be sent to the host's model provider. Check the task list before retrying a create after a refresh error, as the first write may already have succeeded.

[返回项目介绍](../README.md) · [MIT](../LICENSE) · [素材说明](../ASSETS.md)
