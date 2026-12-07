# DeskTodo

![DeskTodo 项目海报：HAO² 作为 Agent 搭档，与你共用一份待办清单](docs/hero-hao2.png)

### 桌边的小待办，你和 Agent 的共享清单。

随手记下一件事，在桌面上看见它，也让你的 AI 助手读懂它、更新它。<br>
DeskTodo 把一个轻巧的待办窗口，和一份可供 Agent 调用的任务清单放在了一起。

[从源码试用](#开始试用) · [接入你的 Agent](docs/USAGE.md#连接-agent) · [做进自己的工具](#让你喜欢的入口多一种能力) · [English](#english)

## 从「记下来」到「接着做」

写方案时想起要补一张图，读文章时冒出一个小点子，和 AI 聊完发现还有三件事要跟进。先记下来很容易；过一会儿，你和 AI 还能找到同一个下一步，才有意思。

接入支持本地工具的 Agent 后，DeskTodo 可以这样用：

| 你正在做什么 | DeskTodo 帮你接住什么 |
| --- | --- |
| 在桌面记下「整理周五的演示稿」 | 留在清单里，设置优先级和截止时间，随时回来继续 |
| 对 Agent 说「看看我的待办」 | Agent 读取这份清单，你不用再复制一遍 |
| 对 Agent 说「把演示稿这项改到周五下午」 | Agent 更新任务，你在桌面也能看到变化 |
| 做完一件事，勾选完成 | 桌面端和 Agent 读取到同一个完成状态 |

**一份清单，两种入口。** 桌面端与 Agent 组件在同一台电脑、同一个数据目录下共用任务。你可以自己勾掉下一件事，也可以明确委派给宿主 Agent：由它使用自己的工具完成工作，再更新待办。

记录任务本身不会触发自动执行；DeskTodo 目前负责保存与管理这份清单。

## 小窗口里，放下几件重要的事

- **随手打开，记完继续。** 悬浮计数器、托盘入口和快捷键，方便在手头工作之间记下一件事。
- **轻轻排个先后。** 截止时间、优先级、完成进度和筛选，帮你看清接下来做什么。
- **留在桌边，也可以收起来。** 需要时固定窗口；回车添加、双击编辑、勾选完成。
- **不必为了记事注册账号。** 待办保存在本机，桌面端可独立使用；接入 Agent 时，任务内容会按宿主的方式处理。

冷瓷白的底色、墨蓝的文字、一点钴蓝，把注意力留给清单上的事。

<p align="center">
  <img src="docs/preview.png" width="360" alt="DeskTodo 实际界面：添加待办、设置截止时间、查看进度和勾选完成" />
</p>
<p align="center"><sub>真实应用界面 · 一眼看到下一件事</sub></p>

## 让你喜欢的入口，多一种能力

我们希望这份待办能力可以跟着你常用的工具走。因此，DeskTodo 同时提供独立桌面应用和可单独运行的 Agent 组件。

| 你想怎么用 | 当前可以做到 |
| --- | --- |
| **一个独立的桌面待办** | 从源码运行桌面端，直接添加、编辑和完成任务 |
| **给现有 Agent 加待办能力** | 安装本地组件，通过 MCP 或命令行读写任务；无需启动桌面端 |
| **在对话里打开待办面板** | 支持 MCP Apps 的宿主可调用 `todo_open` 展示面板 |
| **做进自己的桌宠或工具** | 复用任务内核、工具接口与面板；具体菜单、按钮和唤起方式由宿主适配 |

这里的 **Skill 告诉 Agent 如何使用待办，插件把 Skill 和工具入口一起打包**。实际保存任务需要安装并连接运行组件。

![DeskTodo 架构：桌面端与 Agent 通过本地任务服务共用数据，已有桌宠入口仍待宿主适配](docs/architecture.png)

实线表示当前已实现的调用连接；虚线表示仍待适配和验证的桌宠入口。桌面端和 Agent 组件可以分别运行，也可以共用同一个本地数据目录。

我们尤其想探索这样的体验：对你已经喜欢的桌宠说一句话，它就能帮你记下下一步。**目前通用工具接口与共享面板已经完成测试；各产品的原生插件安装、桌宠按钮和唤起链路仍待逐个验证。** 如果你想把它接进自己的桌宠，这正是一个值得一起试的方向。

## 开始试用

当前为 **3.2.0-alpha.1**，源码已公开。桌面安装包、npm 包和可下载的插件 ZIP 尚未正式发布；现在可以从源码试用。

需要 Git、Node.js 20+ 和 npm。运行桌面版：

```bash
git clone https://github.com/mayuhao-213/desktodo.git
cd desktodo
npm ci
npm start
```

打开后，输入一件事并按回车。单击悬浮计数器或托盘图标可再次打开面板，`Cmd/Ctrl+Shift+T` 用于切换。

想先给 Agent 接上待办？[按使用指南安装不含桌面端的组件](docs/USAGE.md#连接-agent)，获取本机配置即可开始连接；想动手二开，可以从[任务内核、工具接口与共用面板](docs/USAGE.md#开发与打包)选一个入口。

<details>
<summary>试用前了解一下当前边界</summary>

- 当前版本仍为 Alpha。桌面与嵌入面板可能在任务已保存、但刷新失败时显示保存错误；重试创建前请先查看清单，避免重复。
- 多个入口共享同一台机器上的同一份数据，尚无跨设备同步或后台自动代办。
- 截止提醒只在桌面端运行期间尝试；系统通知送达、Windows 与 Intel Mac 运行体验尚未完成验证。
- 待办存储在本机；Agent 读取后，宿主可能把内容交给它所使用的模型服务。
- 备份、迁移、构建和兼容性细节见[使用指南](docs/USAGE.md)。

</details>

## 一起把这个小想法做得更有用

我们关心的是：**你记下的一件事，怎样更自然地被自己或 AI 接着做下去。**

如果这个方向也让你感兴趣，欢迎 Star 留意进展。更欢迎[开一个 Issue](https://github.com/mayuhao-213/desktodo/issues)，告诉我们你想接入的 Agent 或桌宠、你希望从它那里完成的一个具体动作。桌宠入口适配、安装体验和真实使用反馈，都是很好的参与起点。

<a id="english"></a>
<details>
<summary>English · A small desktop todo, shared with your agent</summary>

DeskTodo is a lightweight desktop task list with an independently runnable agent component. Capture a task on your desktop, let a connected agent read or update it, and see the same state in both places.

It includes priorities, due dates, a compact desktop panel, a CLI, MCP tools, a Skill, and an embeddable MCP Apps panel. The agent component works without Electron. Clients share a local profile on the same machine; there is no cross-device sync or automatic task execution.

Version 3.2.0-alpha.1 is available as source. Public installers, npm releases, and plugin ZIP downloads are not available yet. Native installation and pet entry points in individual host products still need validation.

Requires Git, Node.js 20+, and npm. Run the commands above to try the desktop app. For agent setup, packaging, data paths, and limitations, see the [usage guide](docs/USAGE.md).

</details>

---

Code: [MIT](LICENSE) · Artwork: [asset notes](ASSETS.md)
