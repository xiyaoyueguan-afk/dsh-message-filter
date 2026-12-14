# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-11-24

First public release.

### Added

- **Three-way message filter** in the session header: `全部 / 只看我的 / 只看结果`
  (`all` / `user` / `agent`), persisted to `localStorage` under `dsh.message-filter.mode`.
- **Full-history expand**: `展开全部` drives `Session.loadOlder()` in a loop until
  `hasMore === false`, with a DOM fallback that clicks the built-in *Load earlier*
  button when the session binding is not yet materialized.
- **Collapse**: `收起` calls `Session.resync()` to rebuild the history window and keep
  only the tail page.
- Scoped CSS filter keyed on `data-chat-flow-kind`, `data-chat-group-part`,
  `data-step-process` and `data-chat-running` — zero re-renders on mode switch.
- `margin-left: auto` on the header action cluster so the controls stay pinned to the
  right edge when the "N background tasks running" pill changes width.
- Session binding resolver with 400 ms retry, because the header slot renders before
  the chat flow materializes the session scope.

### Fixed during development

- The expand button no longer enters the expanded state when the session has no older
  history (`setExpanded(loaded > 0)` instead of also treating a missing *Load earlier*
  button as success).
- The expand button no longer stays permanently `disabled` from caching a `null`
  binding in `useMemo`.
