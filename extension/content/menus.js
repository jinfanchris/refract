// 顶部工具栏的两个下拉面板：选模型、更多。网页和 PDF 阅读页共用，各自放在 Shadow DOM 里。
(() => {
  const PT = (globalThis.PT ||= {});
  const { el } = PT;

  const icon = (path, size = 16) => {
    const t = document.createElement('template');
    t.innerHTML = `<svg viewBox="0 0 16 16" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    return t.content.firstChild;
  };
  PT.ICONS = {
    gear: '<circle cx="8" cy="8" r="2.1"/><path d="M8 1.6v1.7M8 12.7v1.7M1.6 8h1.7M12.7 8h1.7M3.5 3.5l1.2 1.2M11.3 11.3l1.2 1.2M12.5 3.5l-1.2 1.2M4.7 11.3l-1.2 1.2"/><circle cx="8" cy="8" r="4.7"/>',
    down: '<path d="M4.5 6.5 8 10l3.5-3.5"/>',
    right: '<path d="M6.5 4.5 10 8l-3.5 3.5"/>',
    jump: '<path d="M8.5 3.5h5.7M8.5 8h5.7M8.5 12.5h5.7"/><path d="M1.6 8h4.2M3.9 5.8 6.1 8l-2.2 2.2"/>',
    filter: '<path d="M2 3.5h12M4.3 8h7.4M6.6 12.5h2.8"/>',
    tag: '<path d="M2.2 7.4V3.2a1 1 0 0 1 1-1h4.2L13.8 8.6 8.6 13.8z"/><circle cx="5.3" cy="5.3" r=".9"/>',
    folder: '<path d="M1.8 12.2V4a.9.9 0 0 1 .9-.9h3.1l1.5 1.7h5.9a.9.9 0 0 1 .9.9v6.5a.9.9 0 0 1-.9.9H2.7a.9.9 0 0 1-.9-.9zM8 7.3v3.6M6.2 9.1h3.6"/>',
    check: '<path d="M3.2 8.6 6.4 11.8 12.8 4.6"/>',
    plus: '<path d="M8 3.2v9.6M3.2 8h9.6"/>',
    doc: '<path d="M3.8 1.8h5.4l3 3v9.4H3.8z"/><path d="M9 1.9v3.2h3.1"/>',
    globe: '<circle cx="8" cy="8" r="6"/><path d="M2 8h12M8 2c2.2 2.4 2.2 9.6 0 12M8 2c-2.2 2.4-2.2 9.6 0 12"/>',
    find: '<circle cx="7" cy="7" r="4.4"/><path d="m10.3 10.3 3.5 3.5"/>',
    shelf: '<path d="M1.8 12.2V4a.9.9 0 0 1 .9-.9h3.1l1.5 1.7h5.9a.9.9 0 0 1 .9.9v6.5a.9.9 0 0 1-.9.9H2.7a.9.9 0 0 1-.9-.9z"/>',
    back: '<path d="M9.5 3.5 5 8l4.5 4.5"/>',
    files: '<path d="M5 4.2V2h5.2l2.8 2.8v6.4h-2"/><path d="M3 4.8h5.2L11 7.6V14H3z"/>',
    clock: '<circle cx="8" cy="8" r="6"/><path d="M8 4.6V8l2.3 1.6"/>',
    tray: '<path d="M2 9.2 3.8 3h8.4L14 9.2V13H2z"/><path d="M2 9.2h3.4l1 1.7h3.2l1-1.7H14"/>',
    note: '<path d="M3 2.4h10v7.2l-3.8 4H3z"/><path d="M13 9.6H9.2v4M5.4 5.4h5.2M5.4 8h2.6"/>',
    copy: '<path d="M5.6 5.6h7.6v8H5.6z"/><path d="M3 10.4V2.4h7.4"/>',
    hide: '<path d="M8.5 4.5 5 8l3.5 3.5M12 4.5 8.5 8l3.5 3.5"/>',
  };
  PT.icon = (name, size) => icon(PT.ICONS[name], size);

  const CSS = `${PT.BASE_CSS}
    .pop { position: fixed; z-index: 1; width: 290px; max-height: min(560px, calc(100vh - 70px)); overflow: auto; overscroll-behavior: contain; padding: 6px; background: var(--bg); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 12px 40px rgb(0 0 0 / .22); font-size: 13px; line-height: 1.45; }
    .pop button.item { display: flex; align-items: center; gap: 8px; width: 100%; padding: 8px 10px; text-align: left; border-radius: 8px; }
    .pop .grow { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .group > button.item { font-weight: 600; }
    .group svg { flex: none; color: var(--dim); transition: transform .12s; }
    .group > [aria-expanded=true] svg { transform: rotate(90deg); }
    .state { color: var(--dim); font-weight: 400; font-size: 12px; }
    .models { padding: 0 0 4px 24px; }
    .models button.item { padding: 6px 10px; }
    .models .tick { width: 14px; flex: none; color: var(--accent); font-weight: 700; }
    .models [aria-checked=true] { background: var(--quote); }
    .note { padding: 8px 10px 4px; color: var(--dim); font-size: 12px; }
    .line { height: 1px; margin: 6px 4px; background: var(--line); }
    .field { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 10px; }
    .seg { display: inline-flex; padding: 2px; background: var(--quote); border-radius: 8px; }
    .seg button { padding: 3px 12px; border-radius: 6px; color: var(--dim); }
    .seg button[aria-pressed=true] { background: var(--bg); color: var(--fg); font-weight: 600; box-shadow: 0 1px 3px rgb(0 0 0 / .16); }`;

  const ASK_CSS = `${PT.BASE_CSS}
    dialog { width: min(380px, calc(100vw - 32px)); padding: 22px 22px 18px; border: 1px solid var(--line); border-radius: 16px; background: var(--bg); color: var(--fg); box-shadow: 0 24px 70px rgb(0 0 0 / .3); font-size: 14px; }
    dialog::backdrop { background: rgb(8 12 26 / .42); }
    h2 { margin: 0 0 8px; font-size: 16px; line-height: 1.4; font-weight: 650; }
    p { margin: 0; color: var(--dim); font-size: 13.5px; line-height: 1.6; }
    .what { display: -webkit-box; margin-bottom: 8px; overflow: hidden; color: var(--fg); overflow-wrap: anywhere; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
    .tick { display: flex; align-items: flex-start; gap: 9px; margin-top: 14px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; font-size: 13.5px; line-height: 1.5; cursor: pointer; }
    .tick:hover { background: var(--hover); }
    .tick input { flex: none; width: 15px; height: 15px; margin: 3px 0 0; accent-color: #d3303f; cursor: pointer; }
    .row { display: flex; justify-content: flex-end; gap: 9px; margin-top: 20px; }
    .row button { min-width: 76px; padding: 6px 16px; border: 1px solid var(--line); border-radius: 9px; }
    .row .ok { border-color: transparent; background: #d3303f; color: #fff; font-weight: 600; }
    .row .ok:hover { background: #b92533; }
    .row .ok.calm { background: #2447ff; }
    .row .ok.calm:hover { background: #3d5cff; }
    .row :focus-visible { outline-offset: 2px; }`;

  /**
   * 居中的确认框，等用户选。what 是要处理的东西（可以不写）。返回 true 表示确定；取消、Esc、点空白处都是 false。
   * check 是一个可以勾的选项 { label, text }，勾上后说明换成它的 text；这时确定返回 'plain' 或 'checked'
   */
  PT.confirm = ({ title, what = '', text, ok, check = null, calm = false }) => new Promise((resolve) => {
    const host = document.createElement('paper-translator-ask');
    const cancel = Object.assign(el('button', '', T`取消`), { type: 'button', autofocus: true });
    const yes = Object.assign(el('button', calm ? 'ok calm' : 'ok', ok), { type: 'button' }); // calm：不删东西的，不用红色
    const note = el('p', '', text);
    const tick = check && Object.assign(el('input'), { type: 'checkbox', onchange: () => (note.textContent = tick.checked ? check.text : text) });
    const box = el('dialog', '', el('h2', '', title), what && el('p', 'what', what), note, check ? el('label', 'tick', tick, el('span', '', check.label)) : '', el('div', 'row', cancel, yes));
    box.setAttribute('aria-label', title);
    host.attachShadow({ mode: 'closed' }).append(el('style', '', ASK_CSS), el('div', 'root', box));
    for (const type of ['keydown', 'keyup', 'keypress', 'mousedown']) host.addEventListener(type, (e) => e.stopPropagation()); // 不惊动页面和别的面板
    let sure = false;
    const from = document.activeElement;
    cancel.onclick = () => box.close();
    yes.onclick = () => {
      sure = true;
      box.close();
    };
    // 不能直接返回判断结果：onclick 返回 false 会取消点击，勾选框就勾不上了
    box.onclick = (e) => {
      if (e.target === box && (e.offsetX < 0 || e.offsetY < 0 || e.offsetX > box.offsetWidth || e.offsetY > box.offsetHeight)) box.close();
    };
    box.onclose = () => {
      host.remove();
      from?.focus?.();
      resolve(sure && check ? (tick.checked ? 'checked' : 'plain') : sure);
    };
    document.documentElement.append(host);
    box.showModal();
  });

  /** 删论文前问一句。title 只有一篇时给 */
  PT.confirmDelete = (count, title = '') => PT.confirm({
    title: count > 1 ? T`删除这 ${count} 篇论文？` : T`删除这篇论文？`,
    what: title,
    text: T`会移到回收站，译文、笔记和标签都留着。想找回来，到“设置 → 文献库与备份 → 回收站”里恢复。`,
    ok: T`删除`,
  });

  /** 一个挂在按钮下面的面板。build(面板, 关闭) 往里放内容 */
  PT.Popover = class {
    constructor(name) {
      this.host = document.createElement('paper-translator-menu');
      this.pop = el('div', 'pop');
      this.pop.setAttribute('role', 'dialog');
      this.pop.setAttribute('aria-label', name);
      const root = el('div', 'root', this.pop);
      this.host.attachShadow({ mode: 'closed' }).append(el('style', '', CSS), root);
      for (const type of ['keydown', 'keyup', 'keypress']) this.host.addEventListener(type, (e) => e.key !== 'Escape' && e.stopPropagation());
      this.onDown = (e) => e.target !== this.host && !e.composedPath().includes(this.anchor) && this.close();
      this.onKey = (e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        this.close();
        this.anchor?.focus();
      };
    }

    get isOpen() {
      return this.host.isConnected;
    }

    toggle(anchor, build) {
      if (this.isOpen) return this.close();
      this.anchor = anchor;
      anchor.setAttribute('aria-expanded', 'true');
      document.documentElement.append(this.host);
      build(this.pop);
      const r = anchor.getBoundingClientRect();
      Object.assign(this.pop.style, { top: `${r.bottom + 8}px`, left: `${Math.max(8, Math.min(r.right - 290, innerWidth - 298))}px` });
      document.addEventListener('mousedown', this.onDown, true);
      document.addEventListener('keydown', this.onKey, true);
    }

    close() {
      this.anchor?.setAttribute('aria-expanded', 'false');
      document.removeEventListener('mousedown', this.onDown, true);
      document.removeEventListener('keydown', this.onKey, true);
      this.host.remove();
    }
  };

  const STATES = { ready: '', checking: T`正在检测`, login: T`还没登录`, install: T`没有安装`, host: T`要装连接程序`, setup: T`还没设置`, error: T`检测失败` };

  /**
   * 选模型。选中就生效：还没译的段落改用它，已有的译文不动。
   * onPick(新的 config) 选好以后调用；redo() 返回要不要显示“重译全文”；onRedo 点了它
   */
  PT.modelMenu = ({ onPick, redo, onRedo }) => {
    const pop = new PT.Popover(T`选择模型`);
    let open = null; // 展开的是哪一家
    let data = null;
    const draw = (box) => {
      const groups = data.groups.map((g) => {
        const on = open === g.provider;
        const head = el('button', 'item', PT.icon('right', 14), el('span', 'grow', g.name), el('span', 'state', STATES[g.state] || (g.provider === data.provider && !on ? PT.modelName(g.provider, data.model, g.models) : '')));
        head.setAttribute('aria-expanded', on);
        head.onclick = () => {
          open = on ? null : g.provider;
          draw(box);
        };
        const list = el('div', 'models');
        list.hidden = !on;
        list.setAttribute('role', 'radiogroup');
        list.setAttribute('aria-label', g.name);
        if (g.state !== 'ready' && g.state !== 'checking') list.append(Object.assign(el('button', 'item', el('span', 'grow', T`去设置页完成`)), { onclick: () => PT.api('openOptions') }));
        else list.append(...g.models.map((m) => {
          const mine = g.provider === data.provider && m.id === data.model;
          const b = el('button', 'item', el('span', 'tick', mine ? '✓' : ''), el('span', 'grow', m.name));
          b.title = m.name;
          b.setAttribute('role', 'radio');
          b.setAttribute('aria-checked', mine);
          b.onclick = async () => {
            try {
              const config = await PT.api('setModel', { provider: g.provider, model: m.id });
              Object.assign(data, { provider: g.provider, model: m.id });
              onPick(config);
              draw(box);
            } catch (e) {
              list.append(el('div', 'note', e.message));
            }
          };
          return b;
        }));
        return el('div', 'group', head, list);
      });
      const again = redo() ? [el('div', 'line'), el('div', 'note', T`已有的译文不变，还没译的用新模型。`), Object.assign(el('button', 'item', el('span', 'grow', T`用 ${PT.modelName(data.provider, data.model)} 重译全文`)), { onclick: () => {
        pop.close();
        onRedo();
      } })] : [];
      box.replaceChildren(...groups, ...again);
    };
    return {
      close: () => pop.close(),
      toggle: (anchor) => pop.toggle(anchor, async (box) => {
        box.replaceChildren(el('div', 'note', T`正在读取`));
        try {
          data = await PT.api('models');
          open = data.provider;
          draw(box);
          // 登录状态和模型清单要问本机程序，先显示上次的，查到再更新
          const next = await PT.api('models', { check: true });
          if (!pop.isOpen) return;
          Object.assign(next, { provider: data.provider, model: data.model });
          data = next;
          draw(box);
        } catch (e) {
          box.replaceChildren(el('div', 'note', e.message));
        }
      }),
    };
  };

  /** 更多。items() 返回一组：{ text, run } 是一行按钮，{ label, value, options: [[值, 名字]], pick } 是切换，null 是分隔线 */
  PT.moreMenu = (items) => {
    const pop = new PT.Popover(T`设置`);
    const draw = (box) => box.replaceChildren(...items().map((x) => {
      if (!x) return el('div', 'line');
      if (x.run) return Object.assign(el('button', 'item', el('span', 'grow', x.text)), { onclick: () => {
        pop.close();
        x.run();
      } });
      const seg = el('span', 'seg', ...x.options.map(([value, name]) => {
        const b = Object.assign(el('button', '', name), { onclick: () => {
          x.pick(value);
          draw(box);
        } });
        b.setAttribute('aria-pressed', value === x.value);
        return b;
      }));
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', x.label);
      return el('div', 'field', el('span', '', x.label), seg);
    }));
    return { close: () => pop.close(), toggle: (anchor) => pop.toggle(anchor, draw) };
  };
})();
