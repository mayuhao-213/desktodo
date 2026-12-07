# DeskTodo

**同一份待办，可以留在桌边，也可以交给你的 Agent。**<br>
**Your tasks, shared by you and your agent.**

一个本地待办工具，两种使用方式：独立 Electron 桌面端，或无需启动 Electron 的 Agent 组件。两者共用任务内核、存储与界面。保持安静的冷瓷白、墨蓝与钴蓝设计；无需账号、模型 API 或云服务。

A local todo app available as an Electron desktop companion and an independent agent capability. Both share the same task core, storage and panel. No account, model API or cloud service is required.

<img src="docs/preview.png" width="380" alt="DeskTodo with three sample tasks" />

**状态 / Status:** 3.2.0-alpha.1 本地候选；完整源码、npm 包和本版本安装包尚未公开发布。下列命令用于取得候选源码或本地包后，不表示公共仓库或 npm 已有可下载的版本。

This is a local alpha candidate, not a published npm package or release. The commands below apply after obtaining the candidate source or local archive.

## 桌面端 / Desktop

需要 Node.js 20+、npm。安装开发依赖时会下载 Electron。

```bash
npm ci
npm start
```

单击悬浮计数器或托盘图标打开面板；`Cmd/Ctrl+Shift+T` 切换。回车添加，双击编辑，日历设置截止时间，旗子设置新任务优先级。圆形复选框完成待办，图钉固定窗口。托盘菜单退出应用。

Click the counter or tray icon to open the panel. Enter adds a task; double-click edits it. Use the calendar, priority flag, completion checkbox and pin controls. Quit from the tray menu.

## Agent 组件 / Agent capability

取得本地包后，可以只安装运行依赖，无需 Electron：

```bash
npm install --omit=dev /absolute/path/desk-todo-3.2.0-alpha.1.tgz
./node_modules/.bin/desktodo list
./node_modules/.bin/desktodo create "整理一个值得分享的 case"
./node_modules/.bin/desktodo config
```

`config` 输出当前安装位置对应的 MCP stdio 配置。将该条目加入支持本地 MCP 的宿主配置；若宿主采用 TOML 或其他格式，使用相同的 `command`、`args`。GUI 宿主找不到 Node 时，以这份绝对路径配置为准。`--data-dir /absolute/path` 或 `DESKTODO_USER_DATA` 可指定独立数据目录。

`config` prints MCP configuration with the actual absolute Node and script paths. Add that server to a host supporting local MCP; translate the fields if its configuration format differs. No host settings are changed automatically.

| 工具 / Tool | 用途 / Purpose |
| --- | --- |
| `todo_list`, `todo_get` | 读取待办及版本 / Read tasks and revisions |
| `todo_create` | 添加待办 / Create a task |
| `todo_update`, `todo_remove` | 按版本修改或删除 / Update or remove using the current revision |
| `todo_open` | 在支持 MCP Apps 的宿主中打开同一套面板 / Open the shared panel in an MCP Apps host |

每次修改带唯一 `operationId`；重试不确定结果时复用相同参数和编号。修改、删除还需读取的 `expectedRevision`，冲突会返回 `CONFLICT`。桌面端与插件可同时工作，不会静默覆盖另一端的新修改。

Mutations use an operation ID for safe retries and a task revision to reject stale updates. Recording a todo does not execute it. The hosting agent can carry out work using its own tools and then update the task; DeskTodo contains no execution worker or background scheduler.

### 插件与桌宠 / Plugins and pets

随包提供 `skills/desktodo/SKILL.md`、[Agent Plugins](https://agent-plugins.org/plugin-authors/mcp-servers) 格式的 `plugin.json` / `mcp.json`。在已安装运行依赖的目录中，兼容宿主可发现 Skill 和 MCP 配置。源码 ZIP 单独解压后仍需 `npm ci --omit=dev --ignore-scripts` 安装运行依赖；不要假设插件管理器会代装。

The package includes a Skill and portable plugin manifests. A compatible host may load them from an installation containing the runtime dependencies. An extracted source archive still needs its production dependencies installed.

另外提供本地构建的独立插件 ZIP，已将运行依赖打入包中，只需 Node.js 20+。解压后可使用该目录的插件清单，或运行 `node bin/desktodo.cjs config` 获取普通 MCP 配置；无需在 ZIP 目录再运行 npm install。宿主是否接受这种插件 ZIP 仍需分别实测。

The separately built portable plugin ZIP bundles its runtime dependencies. It needs Node.js 20+, but no npm install or Electron. Host-specific ZIP import remains unverified.

嵌入面板采用 [MCP Apps](https://apps.extensions.modelcontextprotocol.io/api/documents/Quickstart.html)。没有 MCP Apps 的宿主仍可调用任务工具。具体宿主的插件导入、桌宠按钮与唤起入口需要分别适配；当前未宣称已在 Codex、Claude Code、Qoder 或特定 dsh-pet 版本中完成原生安装验证。

Native pet entry points depend on the host's extension API. The current candidate has been tested with a real MCP SDK client and an isolated MCP Apps host, not installed and accepted in every named product.

## 数据 / Data

默认目录：macOS `~/Library/Application Support/DeskTodo/`，Windows `%APPDATA%/DeskTodo/`，Linux `$XDG_CONFIG_HOME/DeskTodo/`（未设置时 `~/.config/DeskTodo/`）。开发版 Electron 的应用名称可能影响目录，可显式设置同一 `DESKTODO_USER_DATA` 确保共享。

Tasks are stored in `tasks-v1.json`; desktop window settings remain in `settings.json`. The first launch migrates legacy `todos.json` and keeps `todos.legacy-backup.json`. Quit **all** desktop, CLI service and MCP clients before backing up or restoring the profile. Downgrading to 3.1 does not read new edits from `tasks-v1.json`.

数据保留在本机。多个客户端通过本地 Unix socket / Windows named pipe 访问同一份文件；无 HTTP 监听、云同步或遥测。首个连接进程持有服务，其退出后其他客户端按需重新连接。可运行 `desktodo serve` 保持服务。截止提醒只在桌面版运行期间尝试，系统通知送达尚未验证；嵌入面板不发送系统通知。

Agent tools return task text to the configured host, which may pass it to its model provider. Local storage does not mean the host processes all task content offline.

## 二开与验证 / Development

`src/core/` 管任务与迁移；`src/service/` 管本地共享服务；`src/mcp/` 管 Agent 工具；`src/renderer/` 是两种形态共用的 UI；`src/host/` 提供 MCP Apps 与可复用桥接。

```bash
npm test
npm run build:ui  # Rebuild the self-contained MCP Apps HTML after UI changes
npm run build:plugin # Self-contained Node plugin directory in dist-plugin/
npm pack         # Local headless package; no publishing
npm run dist     # macOS Universal DMG + ZIP
npm run dist:win # Windows x64 NSIS + portable
```

Builds are unsigned and not notarized. Automated core, transport and real MCP tests are in `test/`; isolated UI verification covers cross-client changes, persistence and conflict behavior. Windows named pipes, Intel Mac runtime, native pet integration and system notification delivery remain unverified.

Code: [MIT](LICENSE). Artwork provenance: [ASSETS.md](ASSETS.md).
