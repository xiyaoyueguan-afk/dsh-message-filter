# dsh-message-filter

> A DeepSeek Harness client plugin: **three-way message filter** (all / user only / agent only) plus **one-click full-history expand**.

[中文说明](./README.zh.md) · [Changelog](./CHANGELOG.md) · [MIT License](./LICENSE)

![header controls](docs/screenshots/header.png)

> All screenshots use synthetic demo data. No real session content is shown.

---

## Why

DeepSeek Harness renders your messages and the Agent's messages in one continuous transcript. Once a session grows past a few dozen turns, two things get painful:

1. **You can't see just your own prompts.** The Agent's reasoning, tool calls and command output fill the scroll area, so finding "what did I actually ask three days ago" means scrolling through hundreds of process blocks.
2. **History is paginated.** The transcript only holds the tail window; older content sits behind a *Load earlier* button you have to click again and again.

This plugin adds two control groups to the session header that fix both.

## What it does

### 1. Message filter — three display modes

| Mode | Label | Result |
|---|---|---|
| `all` | 全部 / All | Default. Everything, user and Agent. |
| `user` | 只看我的 / Mine | Only your own messages (including steering interjections and turn triggers). All Agent reasoning, tool calls, process groups and running indicators are hidden. |
| `agent` | 只看结果 / Answers | Only the Agent's final answers. Your messages, process groups, tool steps and reasoning blocks are hidden. |

The mode is persisted to `localStorage` under `dsh.message-filter.mode`, so it survives reloads.

### 2. Full-history expand

* **展开全部 / Expand all** — repeatedly drives the session's own `loadOlder()` paging API (with a DOM fallback that clicks the *Load earlier* button) until `hasMore` is false, i.e. the very first message of the session is in the DOM.
* **收起 / Collapse** — calls `Session.resync()`, which rebuilds the history window and keeps only the tail page. Memory goes back immediately.

Expand and collapse can be toggled any number of times.

## Screenshots

| All (default) | Only mine | Only answers |
|---|---|---|
| ![all](docs/screenshots/all.png) | ![user](docs/screenshots/user.png) | ![agent](docs/screenshots/agent.png) |

| Expand all | Collapse |
|---|---|
| ![expand](docs/screenshots/expand.png) | ![collapse](docs/screenshots/collapse.png) |

## Video

The 110-second walkthrough video is not bundled in this repository. Its [script & publish copy](docs/video/SCRIPT.md) is available here.

## How it works

The plugin is a **pure client module**. It does not touch the host, the database, or your session content.

* Registers two entries in the official header-action slot:
  * `conversation.session.header.actions` → `message-filter` (order 30) — the three-way switch
  * `conversation.session.header.actions` → `message-history` (order 31) — the expand/collapse button
* Injects one scoped `<style>` block and toggles a single attribute (`data-dsh-msg-filter`) on `<html>`. All filtering is done with CSS attribute selectors against the DOM attributes the official chat view already emits:
  * `data-chat-flow-kind` — node kind (`user`, `steering`, `turn-trigger`, `assistant-step`, `turn-process`, …)
  * `data-chat-group-part` — `reasoning` vs `response`, which is how reasoning blocks are hidden separately from answers
  * `data-step-process` / `data-chat-running` — step groups and the running indicator
* Because the filter is CSS-only, switching modes causes **zero re-renders** — no React state in the transcript is touched.
* `margin-left: auto` is applied to the header action cluster so the controls stay pinned to the right edge and do not drift when the "N background tasks running" pill changes width.

Paging constants come from the host (`HISTORY_PAGE_OPTIONS = { maxMessages: 500, turnWindow: { minMessages: 50, minTurns: 2 } }`), so a single expand step prepends at most 500 messages.

## Install

### From a local checkout

```powershell
# 1. put the plugin somewhere stable, e.g.
#    C:\Users\<you>\.dsh\local-plugins\dsh-message-filter

# 2. add it to your desktop profile
#    C:\Users\<you>\.dsh\profiles\desktop\package.json
#    - dependencies:  "dsh-message-filter": "file:C:/Users/<you>/.dsh/local-plugins/dsh-message-filter"
#    - dsh.profile.bundles: add "dsh-message-filter"

# 3. install
cd C:\Users\<you>\.dsh\profiles\desktop
pnpm install --prefer-offline
```

Then reload the GUI (`Ctrl+R`). The profile watcher recombines on file change, so a full restart is usually unnecessary.

### Verifying it loaded

The header should show four controls: `全部 | 只看我的 | 只看结果 | 展开全部`.

## Requirements

* DeepSeek Harness `>=0.1.7-rc.1` (verified on `0.2.1-rc.5`)
* The official `@deepseek-ai/dsh-client-ui-chat` view. If you switch the transcript view to a third-party view, the DOM attribute filters will not apply.

## Known limits

* Filtering acts on the **currently loaded window**. Old turns that have not been paged in are not in the DOM, so `只看我的` shows only the user messages already loaded. Use **展开全部** first if you want the whole session filtered.
* The plugin depends on `data-chat-flow-kind` / `data-chat-group-part`, which are implementation details of `dsh-client-ui-chat`. Upstream renames would break the CSS. Verified against `0.2.1-rc.5`.
* Non-latin UI labels are currently Chinese only; the switch does not consult the DSH locale service.

## License

MIT © YG
