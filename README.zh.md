# dsh-message-filter

> DeepSeek Harness 客户端插件：**三态消息过滤**（全部 / 只看我的 / 只看结果）+ **一键展开全部历史**。

[English](./README.md) · [更新日志](./CHANGELOG.md) · [MIT 许可](./LICENSE)

![头部控件](docs/screenshots/header.png)

> 所有截图均为合成演示数据，不含任何真实会话内容。

---

## 为什么做这个

DeepSeek Harness 会把你说的话和 Agent 说的话渲染在同一条时间线里。会话一长，有两个地方特别难受：

1. **看不到自己的发言**。Agent 的思考、工具调用、命令输出填满滚动区，想翻回「三天前我到底问了什么」，只能穿过几百个过程块往上滚。
2. **历史是分页的**。会话视图只保留尾部窗口，更早的内容藏在一个「加载更早」按钮后面，点一次只来一页，要点很多次。

这个插件在会话标题栏加了两组控件，把这两件事一起解决。

## 功能

### 1. 消息过滤 —— 三种显示模式

| 模式 | 标签 | 效果 |
|---|---|---|
| `all` | 全部 | 默认视图，你和 Agent 的内容都在。 |
| `user` | 只看我的 | 只留你自己发的消息（含插话与轮次触发）。Agent 的思考、工具调用、过程分组、运行中指示器全部隐藏。 |
| `agent` | 只看结果 | 只留 Agent 的最终回答。你的提问、过程分组、工具步骤、思考块全部隐藏。 |

当前模式写入 `localStorage` 的 `dsh.message-filter.mode`，刷新后保持。

### 2. 展开全部历史

* **展开全部** —— 反复调用会话自身的 `loadOlder()` 分页接口（附带一条 DOM 兜底路径：直接点页面上的「加载更早」按钮），直到 `hasMore` 变成 false，也就是这个会话的第一条消息都进了 DOM。
* **收起** —— 调 `Session.resync()`，重建历史窗口、只保留尾页，内存立刻还回去。

展开和收起可以反复切换。

## 截图

| 全部（默认） | 只看我的 | 只看结果 |
|---|---|---|
| ![all](docs/screenshots/all.png) | ![user](docs/screenshots/user.png) | ![agent](docs/screenshots/agent.png) |

| 展开全部 | 收起 |
|---|---|
| ![expand](docs/screenshots/expand.png) | ![collapse](docs/screenshots/collapse.png) |

## 介绍视频

110 秒中文讲解视频不随本仓库提供，仅提供[脚本与发布文案](docs/video/SCRIPT.md)。

## 实现方式

这是一个**纯客户端模块**，不碰宿主、不碰数据库、不碰你的会话内容。

* 在官方插槽里注册两项：
  * `conversation.session.header.actions` → `message-filter`（order 30），三态切换
  * `conversation.session.header.actions` → `message-history`（order 31），展开/收起
* 注入一段作用域 `<style>`，在 `<html>` 上切换单个属性 `data-dsh-msg-filter`。过滤全部靠 CSS 属性选择器，挂在官方 Chat 视图**本来就输出**的 DOM 属性上：
  * `data-chat-flow-kind` —— 节点类型（`user`、`steering`、`turn-trigger`、`assistant-step`、`turn-process` 等）
  * `data-chat-group-part` —— `reasoning` / `response`，思考过程与正式回答因此可以分开隐藏
  * `data-step-process` / `data-chat-running` —— 步骤分组与运行中指示器
* 因为是纯 CSS 过滤，切换模式**零重渲染**，不触碰 transcript 里任何 React 状态。
* 对头部动作区加了 `margin-left: auto`，把控件钉在标题行右端，前面「N 个后台任务运行中」的文案变宽时控件不再左右跑。
* 分页参数取自宿主（`HISTORY_PAGE_OPTIONS = { maxMessages: 500, turnWindow: { minMessages: 50, minTurns: 2 } }`），所以一次展开最多 prepend 500 条消息。

## 安装

### 从本地目录安装

```powershell
# 1. 把插件放到稳定位置，例如
#    C:\Users\<你>\.dsh\local-plugins\dsh-message-filter

# 2. 加进桌面 profile
#    C:\Users\<你>\.dsh\profiles\desktop\package.json
#    - dependencies:  "dsh-message-filter": "file:C:/Users/<你>/.dsh/local-plugins/dsh-message-filter"
#    - dsh.profile.bundles: 加一项 "dsh-message-filter"

# 3. 安装
cd C:\Users\<你>\.dsh\profiles\desktop
pnpm install --prefer-offline
```

然后刷新界面（`Ctrl+R`）。profile 监听会在文件变化后重新组合，通常不需要整进程重启。

### 怎么确认加载成功

会话标题栏出现四个控件：`全部 | 只看我的 | 只看结果 | 展开全部`。

## 环境要求

* DeepSeek Harness `>=0.1.7-rc.1`（在 `0.2.1-rc.5` 上实测）
* 官方 `@deepseek-ai/dsh-client-ui-chat` 视图。如果把 transcript 换成第三方视图，依赖 DOM 属性的过滤不会生效。

## 已知限制

* 过滤只作用于**当前已加载的窗口**。还没分页进来的历史不在 DOM 里，所以「只看我的」只显示已加载部分里的用户消息。要过滤整个会话，先点「展开全部」。
* 插件依赖 `data-chat-flow-kind` / `data-chat-group-part`，这是 `dsh-client-ui-chat` 的实现细节。上游改名会让 CSS 失效。已在 `0.2.1-rc.5` 上核对。
* 界面文案目前只有中文，没有接 DSH 的 locale 服务。

## 许可

MIT © YG
