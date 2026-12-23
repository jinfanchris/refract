// 边栏、浮层、文献库共用的样式和小工具。它们都放在各自的 Shadow DOM 里，不受网页影响。
(() => {
  const PT = (globalThis.PT ||= {});
  PT.SIDE_WIDTH = 380; // 右侧边栏，和 html.css、viewer.css 里的宽度一致
  PT.LIBRARY_WIDTH = 260; // 左侧文献库，同上
  PT.BAR_HEIGHT = 44; // 顶部工具栏，同上

  PT.el = (tag, className = '', ...children) => {
    const n = document.createElement(tag);
    if (className) n.className = className;
    n.append(...children.filter((c) => c !== null && c !== undefined && c !== ''));
    return n;
  };

  /** 放进剪贴板。http 网页里没有 navigator.clipboard，用老办法 */
  PT.copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const box = Object.assign(document.createElement('textarea'), { value: text });
      box.style.cssText = 'position: fixed; opacity: 0;';
      document.body.append(box);
      box.select();
      const ok = document.execCommand('copy');
      box.remove();
      if (!ok) throw e;
    }
  };

  /** 后台是旧版时在 box 里显示提示和“重新加载”按钮（只能用在插件自己的页面里） */
  PT.warnStale = (config, box) => {
    box.hidden = !config.stale && config.build === globalThis.PT_BUILD;
    if (box.hidden) return;
    const button = Object.assign(PT.el('button', '', T`重新加载插件`), { type: 'button', onclick: async () => {
      button.disabled = true;
      // 重新加载会关掉插件的所有页面，记下来，后台起来后再打开
      const views = await chrome.runtime.getContexts({ contextTypes: ['TAB'] }).catch(() => []);
      const urls = [...new Set([location.href, ...views.map((v) => v.documentUrl).filter(Boolean)])];
      await chrome.storage.local.set({ reopen: { urls, at: Date.now() } });
      chrome.runtime.reload();
    } });
    box.replaceChildren(PT.el('span', '', T`插件文件更新过，但后台还是旧版，部分功能会出错。`), button);
  };

  PT.modelName = (provider, model, list = []) => {
    const known = provider !== 'claude' && model !== 'default' && list.find((m) => m.id === model)?.name;
    if (known) return known;
    if (provider === 'claude') return `Claude ${model[0].toUpperCase()}${model.slice(1)}`;
    const name = { codex: 'ChatGPT', agy: 'Antigravity' }[provider];
    return name ? (model === 'default' ? name : `${name} ${model}`) : model;
  };

  // 顶部工具栏不分深浅色，一直是深底
  PT.BAR_COLORS = '--bg: #0b1020; --fg: #eaf0ff; --dim: #93a0c2; --line: #1f2947; --accent: #5ce1ff; --hover: #1a2342; --danger: #ff9aa2;';

  // 配色和 theme.css 一致
  PT.BASE_CSS = `
    :host { color-scheme: light dark; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .root {
      --bg: #fff; --fg: #0f1629; --dim: #5a6580; --line: #dfe4f0; --accent: #2447ff; --hover: #eef2ff; --quote: #f4f6fc; --link: #1f4fe0; --danger: #c4283a;
      --mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
      font: 14px/1.65 -apple-system, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif; color: var(--fg);
    }
    @media (prefers-color-scheme: dark) {
      .root { --bg: #0d1120; --fg: #e8edfb; --dim: #95a1bf; --line: #242c45; --accent: #5ce1ff; --hover: #182038; --quote: #141a2e; --link: #7db4ff; --danger: #ff8b94; }
    }
    button { font: inherit; color: inherit; background: none; border: 0; border-radius: 6px; padding: 4px 8px; cursor: pointer; }
    button:hover { background: var(--hover); }
    a { color: var(--link); text-decoration: none; }
    a:hover { text-decoration: underline; }
    :focus-visible { outline: 2px solid var(--accent); outline-offset: -1px; }
    p { margin: 0 0 10px; }`;
})();
