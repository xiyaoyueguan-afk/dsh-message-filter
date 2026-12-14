window.__ModuleLoader__.load({
  id: 'dsh-message-filter',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const STORAGE_KEY = 'dsh.message-filter.mode';
    const ATTR = 'data-dsh-msg-filter';
    const STYLE_ID = 'dsh-message-filter-style';
    const MODES = ['all', 'user', 'agent'];
    const LABELS = [
      ['all', '全部'],
      ['user', '只看我的'],
      ['agent', '只看结果'],
    ];

    // 「我的消息」= user + steering + turn-trigger（turn-trigger 也走 UserMessageNodeView）
    const USER_KINDS = ['user', 'steering', 'turn-trigger'];
    // 「只看结果」时要隐掉的节点
    const AGENT_HIDDEN = [
      'user', 'steering', 'turn-trigger', 'context', 'system-prompt', 'command',
      'manual-compaction', 'compaction', 'turn-process', 'model-retry',
      'turn-error', 'turn-max-tokens',
    ];

    const negations = USER_KINDS.map((k) => ':not([data-chat-flow-kind="' + k + '"])').join('');
    const agentList = AGENT_HIDDEN.map(
      (k) => 'html[' + ATTR + '="agent"] [data-chat-flow-kind="' + k + '"]'
    ).join(',\n');

    // 头部动作区原本紧跟在标题面包屑后面（左对齐），前面「N 个后台任务运行中」
    // 的文案宽度一变，我这两组控件就左右跑。把它推到标题行右端后，它的右边界
    // 固定，前面的东西再变宽也只是向左长，控件不再移动。
    const CSS = [
      '[class*="headerActions"]{margin-left:auto}',
      // ---- 只看我的 ----
      'html[' + ATTR + '="user"] [data-chat-flow-kind]' + negations + '{display:none !important}',
      'html[' + ATTR + '="user"] [data-step-process]{display:none !important}',
      'html[' + ATTR + '="user"] [data-chat-running]{display:none !important}',
      'html[' + ATTR + '="user"] [data-chat-flow-kind="turn-tail"]{display:none !important}',
      // ---- 只看结果 ----
      agentList + ',\nhtml[' + ATTR + '="agent"] [data-step-process],\nhtml[' + ATTR + '="agent"] [data-chat-running]{display:none !important}',
      // 助手思考过程（reasoning 分支）与正式回答是两个独立 flow item
      'html[' + ATTR + '="agent"] [data-chat-flow-kind="assistant-step"][data-chat-group-part="reasoning"]{display:none !important}',
    ].join('\n');

    function readMode() {
      let value = null;
      try {
        value = window.localStorage.getItem(STORAGE_KEY);
      } catch (e) {
        value = null;
      }
      return MODES.indexOf(value) >= 0 ? value : 'all';
    }

    let mode = 'all';
    const listeners = new Set();

    function paint(next) {
      const root = document.documentElement;
      if (next === 'all') root.removeAttribute(ATTR);
      else root.setAttribute(ATTR, next);
    }

    function setMode(next) {
      mode = MODES.indexOf(next) >= 0 ? next : 'all';
      paint(mode);
      try {
        window.localStorage.setItem(STORAGE_KEY, mode);
      } catch (e) {
        /* storage unavailable: session-only filter */
      }
      listeners.forEach((fn) => fn());
    }

    function subscribe(fn) {
      listeners.add(fn);
      return function unsubscribe() {
        listeners.delete(fn);
      };
    }

    function useMode() {
      const [current, setCurrent] = React.useState(mode);
      React.useEffect(() => subscribe(() => setCurrent(mode)), []);
      return current;
    }

    function ensureStyle() {
      if (document.getElementById(STYLE_ID) !== null) return;
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    // ---------------- 展开全部更早历史 / 收起 ----------------
    // 「加载更早」走 Session.loadOlder()：每次 prepend 一页（≥50 条、2 个轮次起点，上限 500 条）。
    // 展开 = 反复 loadOlder 到 hasMore === false；收起 = Session.resync() 重开只保留尾页。

    const MAX_PAGES = 500;
    const POLL_MS = 140;

    function delay(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }

    function bindingOf(ctx, sessionId) {
      try {
        if (typeof ctx.sessions === 'undefined' || ctx.sessions === null) return null;
        const binding = ctx.sessions.binding(sessionId);
        return binding === undefined || binding === null ? null : binding;
      } catch (e) {
        return null;
      }
    }

    // 头部先于 Chat 流渲染，binding 可能还没物化；这里不带缓存地重新解析。
    function resolveBinding(ctx, sessionId) {
      if (sessionId === undefined) return null;
      return bindingOf(ctx, sessionId);
    }

    // 兜底：直接点页面上的「加载更早」，不依赖会话控制层。
    const LOAD_OLDER_LABELS = ['加载更早', 'Load earlier', '加载中', 'Loading'];

    function findLoadOlderButton() {
      const nodes = document.querySelectorAll('button');
      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        const text = (node.textContent || '').trim();
        for (let j = 0; j < LOAD_OLDER_LABELS.length; j += 1) {
          if (text === LOAD_OLDER_LABELS[j]) return node;
        }
      }
      return null;
    }

    async function loadAllEarlierByDom(onPage) {
      let pages = 0;
      for (let guard = 0; guard < MAX_PAGES; guard += 1) {
        const button = findLoadOlderButton();
        if (button === null) break;
        if (button.disabled) {
          await delay(POLL_MS);
          continue;
        }
        const before = document.querySelectorAll('[data-chat-flow-kind]').length;
        button.click();
        await delay(POLL_MS);
        const after = document.querySelectorAll('[data-chat-flow-kind]').length;
        pages += 1;
        if (onPage !== undefined) onPage(pages);
        if (after <= before && findLoadOlderButton() === null) break;
      }
      return pages;
    }

    function stateOf(binding) {
      try {
        return binding.session.getSnapshot();
      } catch (e) {
        return null;
      }
    }

    function entryCount(binding) {
      try {
        const source = binding.eventSource;
        const snapshot = typeof source.getSnapshot === 'function' ? source.getSnapshot() : null;
        return snapshot && snapshot.entries ? snapshot.entries.length : 0;
      } catch (e) {
        return 0;
      }
    }

    /** 反复 loadOlder 直到没有更早的历史；无进展即停，避免空转。 */
    async function loadAllEarlier(binding, onPage) {
      if (binding === null) return 0;
      const session = binding.session;
      if (typeof session.loadOlder !== 'function') return 0;
      let pages = 0;
      for (let guard = 0; guard < MAX_PAGES; guard += 1) {
        const state = stateOf(binding);
        if (state === null || state.openState !== 'open') break;
        if (!state.hasMore) break;
        if (state.loadingOlder) {
          await delay(POLL_MS);
          continue;
        }
        const before = entryCount(binding);
        try {
          await session.loadOlder();
        } catch (e) {
          break;
        }
        const after = entryCount(binding);
        pages += 1;
        if (onPage !== undefined) onPage(pages);
        if (after <= before) break;
      }
      return pages;
    }

    const SEGMENT_STYLE = {
      appearance: 'none',
      border: '0',
      background: 'transparent',
      color: 'inherit',
      cursor: 'pointer',
      font: 'inherit',
      fontSize: '11px',
      lineHeight: '18px',
      padding: '0 7px',
      borderRadius: '5px',
      whiteSpace: 'nowrap',
      opacity: 0.62,
    };

    const ACTIVE_STYLE = {
      background: 'color-mix(in srgb, currentColor 16%, transparent)',
      opacity: 1,
      fontWeight: 600,
    };

    const GROUP_STYLE = {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '1px',
      padding: '1px',
      borderRadius: '7px',
      border: '1px solid color-mix(in srgb, currentColor 14%, transparent)',
    };

    function FilterSwitch() {
      const current = useMode();
      const children = LABELS.map(([value, label]) =>
        h(
          'button',
          {
            key: value,
            type: 'button',
            title: label,
            'aria-pressed': current === value ? 'true' : 'false',
            onClick: () => setMode(value),
            style: current === value ? Object.assign({}, SEGMENT_STYLE, ACTIVE_STYLE) : SEGMENT_STYLE,
          },
          label
        )
      );
      return h(
        'div',
        { role: 'group', 'aria-label': '消息过滤', style: GROUP_STYLE },
        children
      );
    }

    function createHistoryToggle(ctx) {
      return function HistoryToggle({ sessionId }) {
        const [pages, setPages] = React.useState(0);
        const [busy, setBusy] = React.useState(false);
        const [expanded, setExpanded] = React.useState(false);
        const [binding, setBinding] = React.useState(() => resolveBinding(ctx, sessionId));

        // 会话切换时重新解析；首个 tick 解析不到就持续重试，直到 Chat 流把 scope 物化。
        React.useEffect(() => {
          setExpanded(false);
          setPages(0);
          setBinding(resolveBinding(ctx, sessionId));
          const timer = setInterval(() => {
            const next = resolveBinding(ctx, sessionId);
            setBinding((prev) => (prev === next ? prev : next));
            if (next !== null) clearInterval(timer);
          }, 400);
          return () => clearInterval(timer);
        }, [sessionId]);

        const state = React.useSyncExternalStore(
          React.useCallback(
            (onChange) => {
              if (binding === null) return function noop() {};
              return binding.session.subscribe(onChange);
            },
            [binding]
          ),
          React.useCallback(() => {
            if (binding === null) return null;
            return stateOf(binding);
          }, [binding]),
          () => null
        );

        const hasMore = state !== null && state.hasMore === true;

        const onExpand = async () => {
          if (busy) return;
          setBusy(true);
          setPages(0);
          try {
            // 本来就没有更早的历史：不进入展开态
            if (findLoadOlderButton() === null) {
              const live = resolveBinding(ctx, sessionId);
              if (live === null || stateOf(live) === null || stateOf(live).hasMore !== true) {
                setExpanded(false);
                return;
              }
            }
            let loaded = 0;
            const live = resolveBinding(ctx, sessionId);
            if (live !== null) {
              setBinding(live);
              loaded = await loadAllEarlier(live, setPages);
            }
            // 控制层走不通（binding 未物化或无进展）时改用页面按钮兜底
            if (loaded === 0 || findLoadOlderButton() !== null) {
              loaded += await loadAllEarlierByDom(setPages);
            }
            // 一页都没拉到就不进展开态，避免把「本来就没有更早历史」误标成已展开
            setExpanded(loaded > 0);
          } finally {
            setBusy(false);
          }
        };

        const onCollapse = async () => {
          if (busy) return;
          setBusy(true);
          try {
            const live = resolveBinding(ctx, sessionId);
            if (live !== null && typeof live.session.resync === 'function') {
              await live.session.resync();
            }
          } catch (e) {
            /* resync 失败时保留当前已加载的窗口 */
          } finally {
            setExpanded(false);
            setPages(0);
            setBusy(false);
          }
        };

        const label = busy
          ? (pages > 0 ? '展开中 ' + pages : '展开中…')
          : expanded
            ? '收起'
            : '展开全部';

        const title = busy
          ? '正在把更早的历史拉进来'
          : expanded
            ? '回到只显示最近一批历史'
            : '自动把全部更早的历史都加载进来';

        const active = busy || expanded;

        return h(
          'div',
          { role: 'group', 'aria-label': '历史展开', style: GROUP_STYLE },
          h(
            'button',
            {
              type: 'button',
              title: title,
              'aria-pressed': active ? 'true' : 'false',
              'aria-busy': busy ? 'true' : 'false',
              disabled: busy,
              onClick: expanded ? onCollapse : onExpand,
              style: active
                ? Object.assign({}, SEGMENT_STYLE, ACTIVE_STYLE, busy ? { opacity: 0.8 } : null)
                : SEGMENT_STYLE,
            },
            label
          )
        );
      };
    }

    return {
      inject: ['slots', 'sessions'],
      apply(ctx) {
        ctx.effect(() => {
          ensureStyle();
          mode = readMode();
          paint(mode);
          return () => {
            const style = document.getElementById(STYLE_ID);
            if (style !== null) style.remove();
            document.documentElement.removeAttribute(ATTR);
          };
        });
        ctx.slots.inject('conversation.session.header.actions', () => {
          const disposers = [
            ctx.slots.register(
              {
                name: 'conversation.session.header.actions',
                id: 'message-filter',
                order: 30,
              },
              FilterSwitch
            ),
            ctx.slots.register(
              {
                name: 'conversation.session.header.actions',
                id: 'message-history',
                order: 31,
              },
              createHistoryToggle(ctx)
            ),
          ];
          return () => {
            disposers.forEach((dispose) => dispose());
          };
        });
      },
    };
  },
});
