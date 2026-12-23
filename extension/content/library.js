// 文献库：按多级文件夹排列的论文树，每篇下面是标签。阅读时放在左侧（可收起）。
// 知识库页面里也用它，那里只列文件夹，论文在右边的清单里。
(() => {
  const PT = (globalThis.PT ||= {});
  const { el } = PT;

  PT.formatSize = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
  PT.formatDay = (t) => {
    const d = new Date(t);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleDateString(T.locale(), { year: sameYear ? undefined : 'numeric', month: 'long', day: 'numeric' });
  };
  PT.paperName = (p) => p.title || p.name || Object.values(p.formats)[0].url;
  /** 发表的年份；没查到发表处的看 arXiv 编号。不知道就是 '' */
  PT.yearOf = (p) => {
    const at = [...(p.labels || []), ...(p.scan?.auto || [])].find((l) => l.id.startsWith('venue:') && /\d\d$/.test(l.text || ''));
    if (!at && p.year) return p.year;
    const yy = at?.text.match(/(\d\d)$/)[1] || p.id.match(/^arxiv:(\d\d)\d\d\./)?.[1];
    return yy ? (yy > 60 ? 1900 : 2000) + Number(yy) : '';
  };
  /** 清单里的作者：Vaswani et al.；whole 时列出记着的名字 */
  PT.byline = (p, whole = false) => {
    const names = p.authors || [];
    if (whole) return names.length < p.authorCount ? T`${names.join(', ')} 等 ${p.authorCount} 人` : names.join(', ');
    const last = (n) => (/^[\x00-\u024f]+$/.test(n) ? n.replace(/,? (Jr\.?|Sr\.?|I{2,3}|IV)$/, '').split(' ').at(-1) : n);
    return p.authorCount > 2 ? `${last(names[0])} et al.` : names.map(last).join(', ');
  };
  PT.latestFormat = (p) => Object.entries(p.formats).sort((a, b) => b[1].at - a[1].at)[0][0];

  const CSS = () => `${PT.BASE_CSS}${PT.LABEL_CSS}${PT.LABEL_SHEET_CSS}
    .shelf { position: fixed; top: var(--top); left: 0; bottom: 0; width: var(--width); display: flex; flex-direction: column; background: var(--bg); border-right: 1px solid var(--line); font-size: 13px; line-height: 1.45; }
    .head { flex: none; display: flex; align-items: center; height: 44px; padding: 0 6px 0 16px; border-bottom: 1px solid var(--line); }
    .head > button { display: inline-flex; flex: none; padding: 6px; color: var(--dim); }
    .head > button:hover { color: var(--fg); }
    .views { flex: 1; min-width: 0; display: flex; align-self: stretch; gap: 14px; }
    .views button { position: relative; padding: 0; border-radius: 0; color: var(--dim); font-size: 14px; white-space: nowrap; }
    .views button:hover { background: none; color: var(--fg); }
    .views [aria-selected=true] { color: var(--fg); font-weight: 600; }
    .views [aria-selected=true]::after { content: ""; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: var(--accent); }
    .tab { position: fixed; left: 0; top: calc(var(--top) + 90px); writing-mode: vertical-rl; letter-spacing: 2px; padding: 12px 6px; font-size: 13px; background: var(--bg); border: 1px solid var(--line); border-left: 0; border-radius: 0 8px 8px 0; box-shadow: 0 2px 10px rgb(0 0 0 / .1); }
    input { font: inherit; color: var(--fg); background: var(--quote); border: 1px solid transparent; border-radius: 7px; padding: 6px 10px; }
    input:focus { outline: none; border-color: var(--accent); }
    .tree { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding-bottom: 12px; }
    .find { flex: none; display: flex; align-items: center; gap: 4px; margin: 10px 8px 4px 12px; }
    .find input { flex: 1; min-width: 0; }
    .find button { display: inline-flex; padding: 7px; color: var(--dim); }
    .find button:hover, .find button[aria-expanded=true] { color: var(--fg); background: var(--hover); }
    .find button.has { color: #fff; background: #2447ff; }
    .active { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 5px; padding: 5px 12px 3px; font-size: 12px; }
    .active .chip { padding: 0 8px; gap: 6px; line-height: 21px; border-radius: 6px; }
    .active .chip > span { padding: 0; }
    .active .chip > span:last-child { font-size: 10px; opacity: .75; }
    .clear { padding: 1px 4px; color: var(--link); }
    .clear:hover { background: none; text-decoration: underline; }
    .menu.wide { display: flex; flex-direction: column; width: 244px; max-width: none; padding: 0; overflow: hidden; border-radius: 12px; box-shadow: 0 14px 44px rgb(0 0 0 / .2); }
    .fhead { flex: none; display: flex; align-items: center; gap: 2px; padding: 9px 8px 9px 16px; border-bottom: 1px solid var(--line); }
    .fhead b { flex: 1; font-size: 13px; }
    .menu .fhead button { display: block; width: auto; padding: 3px 8px; font-size: 12.5px; }
    .menu .fhead .wipe { color: var(--link); }
    .menu .fhead .x { color: var(--dim); }
    .menu .fhead [hidden] { display: none; }
    .fbody { overflow: auto; overscroll-behavior: contain; padding: 4px 8px 10px; }
    .fname { padding: 10px 8px 3px; color: var(--dim); font-size: 11.5px; }
    .menu button.opt { display: flex; align-items: center; gap: 10px; width: 100%; height: 30px; padding: 0 8px; border-radius: 7px; }
    /* 写成 .menu .opt i，才盖得过下面菜单里小色块的 .menu i */
    .menu .opt i { flex: none; display: flex; align-items: center; justify-content: center; width: 16px; height: 16px; margin: 0; border: 2px solid; border-radius: 5px; }
    .opt i svg { flex: none; display: block; stroke-width: 2.4; }
    .menu .fseek { flex: none; margin: 10px 12px 2px; padding: 6px 10px; }
    .menu button.more { width: auto; margin-left: 26px; padding: 5px 8px; color: var(--link); font-size: 12.5px; }
    .fnone { padding: 14px 8px; color: var(--dim); }
    .opt span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
    .opt em { flex: none; color: var(--dim); font: 400 11.5px/1 var(--mono); }
    .opt[aria-checked=true] span { font-weight: 600; }
    .row { position: relative; display: flex; align-items: flex-start; }
    .row:hover { background: var(--hover); }
    .folder { padding: 0 34px 0 calc(8px + var(--depth, 0) * 14px); margin-top: 1px; }
    .folder > button.name { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 7px 4px; text-align: left; font-weight: 600; }
    .folder > button.name:hover { background: none; }
    .folder .label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .folder svg { flex: none; width: 10px; height: 10px; fill: none; stroke: var(--dim); stroke-width: 1.8; transition: transform .12s; }
    .folder [aria-expanded=true] svg { transform: rotate(90deg); }
    /* 知识库左栏：每行一个文件夹，都是 32 像素高 */
    .place { align-items: center; height: 32px; margin: 1px 8px 0; padding: 0 30px 0 calc(var(--depth, 0) * 16px); border-radius: 7px; }
    .place > button.name { height: 100%; gap: 7px; padding: 0; font-weight: 400; }
    .place > .fold { display: inline-flex; flex: none; padding: 6px 4px; margin-right: 1px; }
    .place > .fold:hover { background: none; }
    .place > .fold[hidden] { display: inline-flex !important; visibility: hidden; }
    .place > button.name svg { width: 15px; height: 15px; stroke: var(--dim); stroke-width: 1.5; transform: none; }
    .place .label { flex: 1; }
    .place .count { position: absolute; right: 9px; }
    .place:hover .dots ~ .count, .place:has(.dots[aria-expanded=true]) .count { opacity: 0; }
    .place .dots { right: 3px; top: 4px; }
    .place.on { background: var(--hover); }
    .place.on > button.name { font-weight: 600; }
    .place.on > button.name svg { stroke: var(--accent); }
    .place input { margin: 0; }
    .ptitle { flex: 1; font-size: 14px; font-weight: 600; }
    .gap { height: 9px; }
    .count { color: var(--dim); font: 400 11px/1.4 var(--mono); }
    .folder input { flex: 1; min-width: 0; margin: 3px 0; padding: 4px 8px; }
    .drop { background: var(--hover); box-shadow: inset 0 0 0 2px var(--accent); }
    .row.above::before, .row.below::after { content: ""; position: absolute; z-index: 1; left: 12px; right: 10px; height: 2px; border-radius: 1px; background: var(--accent); pointer-events: none; }
    .row.above::before { top: -1px; }
    .row.below::after { bottom: -1px; }
    .row.moving { opacity: .4; }
    .row.moving, .row.moving * { cursor: grabbing; }
    .edge { position: absolute; top: 0; right: -4px; bottom: 0; width: 8px; cursor: col-resize; touch-action: none; }
    .edge::after { content: ""; position: absolute; left: 3px; top: 0; bottom: 0; width: 2px; background: var(--accent); opacity: 0; transition: opacity .12s; }
    .edge:hover::after, .edge:focus-visible::after, .edge.on::after { opacity: 1; }
    .edge:focus-visible { outline: none; }
    .tidy { padding: 2px 12px 8px 28px; font-size: 12.5px; color: var(--dim); }
    .tidy button { padding: 3px 0; color: var(--link); text-align: left; }
    .tidy button:hover { background: none; text-decoration: underline; }
    .tidy button + button { margin-left: 12px; }
    .todo { display: inline-block; margin-top: 3px; padding: 0 5px; border: 1px solid var(--line); border-radius: 5px; color: var(--dim); font-size: 10.5px; line-height: 15px; vertical-align: 1px; white-space: nowrap; }
    .paper { display: block; padding: 7px 10px 8px calc(28px + var(--depth, 0) * 14px); cursor: pointer; }
    .paper > button.name { display: block; width: 100%; padding: 0 22px 0 0; text-align: left; border-radius: 0; }
    .paper > button.name:hover { background: none; }
    .paper .labels { margin: 5px 22px 0 0; } /* 右边统一在标题换行的那条边，不伸到“⋯”下面 */
    .seen { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 5px 22px 0 0; color: var(--dim); font-size: 12px; }
    .seen button { padding: 1px 0; color: var(--link); white-space: nowrap; }
    .seen button:hover { background: none; text-decoration: underline; }
    .tidy.recent { display: flex; align-items: baseline; gap: 12px; padding: 6px 12px 4px 16px; }
    .tidy.recent span { flex: 1; }
    .tidy.recent button { flex: none; margin: 0; }
    .paper.recent { padding-left: 16px; }
    .paper.current { background: var(--quote); box-shadow: inset 3px 0 var(--accent); }
    .paper .title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; overflow-wrap: anywhere; }
    .dots { position: absolute; right: 6px; top: 5px; padding: 1px 6px; color: var(--dim); opacity: 0; }
    .row:hover .dots, .dots:focus-visible, .dots[aria-expanded=true] { opacity: 1; }
    .empty { padding: 10px 16px 10px 28px; color: var(--dim); }
    .foot { flex: none; display: flex; align-items: center; padding: 8px 8px 8px 16px; border-top: 1px solid var(--line); font-size: 12px; color: var(--dim); }
    .foot span { flex: 1; }
    .foot.said { padding-block: 10px; background: color-mix(in srgb, var(--accent) 12%, var(--bg)); color: var(--fg); font-size: 13px; }
    .foot button { color: var(--link); }
    .menu { position: fixed; min-width: 150px; max-width: 230px; max-height: 320px; overflow: auto; padding: 5px; background: var(--bg); border: 1px solid var(--line); border-radius: 9px; box-shadow: 0 8px 28px rgb(0 0 0 / .18); font-size: 13px; line-height: 1.45; }
    .menu button { display: block; width: 100%; padding: 6px 10px; text-align: left; }
    .menu:not(.wide) button.on::before { content: "✓ "; color: var(--accent); font-weight: 700; }
    .menu i { display: inline-block; width: 10px; height: 10px; margin-right: 7px; border-radius: 3px; vertical-align: -1px; }
    .danger { color: var(--danger); }`;

  const caret = () => {
    const t = document.createElement('template');
    t.innerHTML = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3 1.5 7 5 3 8.5"/></svg>';
    return t.content.firstChild;
  };

  PT.Library = class {
    /** 正在看的论文页面设置：onSpot(标签 id, 网址) 跳到原文里提到代码、数据集的地方，找不到返回 false */
    onSpot = null;

    /**
     * top       离窗口顶部的距离
     * open      一开始是否展开；窗口太窄时会临时收起
     * url       正在看的论文
     * width     宽度，可以拖右边框改
     * onLayout  展开、收起或改变宽度后调用
     * onPlace   给了就只列文件夹：换了文件夹、论文或筛选有变化时调用，见 place、inPlace、hit
     * place     一开始选中的文件夹：'*' 全部，'recent' 浏览记录，'' 未分类，其余是文件夹编号
     */
    constructor({ top = 0, open = true, width = PT.LIBRARY_WIDTH, url = '', onLayout, onPlace, place = '*' }) {
      Object.assign(this, { url, width, onLayout, onPlace, place, view: 'library', papers: [], recent: [], folders: [], labels: [], kinds: {}, bytes: 0, current: null, revealed: null, shown: null, peek: new Set(), filter: '', picks: [], editing: null });
      this.wanted = open;
      this.roomy = true;
      this.forced = false;
      this.host = document.createElement('paper-translator-library');
      const shadow = this.host.attachShadow({ mode: 'closed' });
      this.root = el('div', 'root');
      this.root.style.setProperty('--top', `${top}px`);
      this.#setWidth(width);
      this.search = Object.assign(el('input'), { type: 'search', placeholder: T`搜索标题、标签或概念`, oninput: () => {
        this.filter = this.search.value.trim().toLowerCase();
        this.#render();
      } });
      this.search.setAttribute('aria-label', T`搜索标题、标签或概念`);
      this.funnel = Object.assign(el('button', '', PT.icon('filter')), { type: 'button', title: T`按标签筛选`, onclick: () => this.openFilter(this.funnel) });
      this.funnel.setAttribute('aria-label', T`按标签筛选`);
      this.funnel.setAttribute('aria-haspopup', 'menu');
      this.finder = el('div', 'find', this.search, this.funnel);
      this.active = el('div', 'active');
      this.tree = el('div', 'tree');
      this.foot = el('span');
      const tool = (name, text, onclick) => {
        const b = Object.assign(el('button', '', PT.icon(name)), { type: 'button', title: text, onclick });
        b.setAttribute('aria-label', text);
        return b;
      };
      const tags = tool('tag', T`管理标签`, () => PT.openLabels(this));
      this.adder = tool('folder', T`新建文件夹`, () => this.#newFolder());
      this.views = el('div', 'views', ...[['library', T`文献库`], ['recent', T`浏览记录`]].map(([view, text]) => {
        const b = Object.assign(el('button', '', text), { type: 'button', onclick: () => this.#look(view) });
        b.dataset.view = view;
        b.setAttribute('role', 'tab');
        return b;
      }));
      this.views.setAttribute('role', 'tablist');
      const hide = tool('hide', T`收起文献库`, () => this.#toggle(false));
      const kb = Object.assign(el('button', '', T`打开知识库`), { onclick: () => PT.api('openKb') });
      this.shelf = el('nav', 'shelf', el('div', 'head', onPlace ? el('span', 'ptitle', T`文献库`) : this.views, tags, this.adder, onPlace ? '' : hide), ...(onPlace ? [] : [this.finder, this.active]), this.tree, el('div', 'foot', this.foot, onPlace ? '' : kb), this.#edge());
      this.shelf.setAttribute('aria-label', T`文献库`);
      this.tab = Object.assign(el('button', 'tab', T`文献库`), { onclick: () => this.#toggle(true) });
      this.menu = el('div', 'menu');
      this.menu.hidden = true;
      this.root.append(this.shelf, this.tab, this.menu);
      // 点了菜单项以后它可能已经被子菜单换掉，所以看事件经过的路径，不看 e.target
      this.root.addEventListener('click', (e) => !e.composedPath().some((n) => n === this.menu || n === this.funnel || n.className === 'dots') && this.#closeMenu());
      // 网页自己的快捷键不要抢走这里的输入
      for (const type of ['keydown', 'keyup', 'keypress']) this.host.addEventListener(type, (e) => e.key !== 'Escape' && e.stopPropagation());
      // 菜单重画后焦点可能已经不在里面，所以在整页上听
      this.onKey = (e) => {
        if (e.key !== 'Escape' || this.menu.hidden) return;
        e.stopPropagation();
        this.#closeMenu();
      };
      document.addEventListener('keydown', this.onKey, true);
      this.outside = (e) => e.target !== this.host && !e.composedPath().includes(this.opener) && this.#closeMenu();
      document.addEventListener('mousedown', this.outside);
      // 在别的标签页里译过、加入过的，切回来时要是最新的
      this.onBack = () => !document.hidden && this.refresh();
      document.addEventListener('visibilitychange', this.onBack);
      shadow.append(el('style', '', CSS()), this.root);
      document.documentElement.append(this.host);
      this.#show();
      this.refresh();
    }

    // ---------- 宽度 ----------

    #setWidth(width) {
      this.width = Math.round(Math.max(this.onPlace ? 180 : 220, Math.min(this.onPlace ? 420 : 560, innerWidth * 0.6, width)));
      this.root.style.setProperty('--width', `${this.width}px`);
      // 页面据此让出位置，见 html.css、viewer.css、kb.css
      document.documentElement.style.setProperty('--pt-library', `${this.width}px`);
      this.edge?.setAttribute('aria-valuenow', this.width);
    }

    #edge() {
      const edge = this.edge = Object.assign(el('div', 'edge'), { tabIndex: 0, title: T`拖动调整宽度，双击恢复默认` });
      for (const [k, v] of Object.entries({ role: 'separator', 'aria-orientation': 'vertical', 'aria-label': T`文献库宽度`, 'aria-valuemin': this.onPlace ? 180 : 220, 'aria-valuemax': this.onPlace ? 420 : 560, 'aria-valuenow': this.width })) edge.setAttribute(k, v);
      const done = () => {
        this.onLayout?.();
        PT.api(this.onPlace ? 'setKbWidth' : 'setLibraryWidth', { width: this.width });
      };
      edge.onpointerdown = (e) => {
        if (e.button) return;
        e.preventDefault();
        edge.setPointerCapture(e.pointerId);
        edge.classList.add('on');
        const offset = e.clientX - this.width;
        edge.onpointermove = (m) => this.#setWidth(m.clientX - offset);
        edge.onpointerup = edge.onpointercancel = () => {
          edge.onpointermove = edge.onpointerup = edge.onpointercancel = null;
          edge.classList.remove('on');
          done();
        };
      };
      edge.ondblclick = () => {
        this.#setWidth(this.onPlace ? 230 : PT.LIBRARY_WIDTH);
        done();
      };
      edge.onkeydown = (e) => {
        const step = { ArrowLeft: -16, ArrowRight: 16 }[e.key];
        if (!step) return;
        e.preventDefault();
        this.#setWidth(this.width + step);
        done();
      };
      return edge;
    }

    get visible() {
      return this.wanted && (this.roomy || this.forced);
    }

    #show() {
      this.shelf.hidden = !this.visible;
      this.tab.hidden = this.visible;
    }

    /** 换到“文献库”或“浏览记录” */
    #look(view) {
      this.view = view;
      this.tree.scrollTop = 0;
      this.#render();
      this.refresh(); // 浏览记录会过期，切过来时重新取一遍
    }

    /** 这一栏里现在列的论文 */
    get listed() {
      return this.view === 'recent' ? this.recent.filter((p) => p.until > Date.now()) : this.papers;
    }

    #toggle(open) {
      this.wanted = open;
      this.forced = open && !this.roomy; // 自己点开的，窄一点也给看
      this.#show();
      PT.api('setLibrary', { open });
      this.onLayout?.();
    }

    /** 页面告诉它还放不放得下 */
    fit(roomy) {
      if (roomy === this.roomy) return;
      this.roomy = roomy;
      this.forced = false;
      this.#show();
    }

    async refresh(current = this.current) {
      this.current = current;
      const got = await PT.api('library').catch(() => null);
      // 正在改文件夹名、正在拖动时先不重画，免得打断；弄完再画
      if (got && (this.dragging || (this.editing && this.tree.querySelector('.folder input')))) {
        this.later = true;
        Object.assign(this, got);
        return;
      }
      if (got) Object.assign(this, got); // papers、recent、folders（按上下级排好）、labels、kinds、bytes（全部缓存占用）
      const now = this.papers.find((p) => p.id === current);
      const found = now && this.revealed !== current;
      if (found) {
        // 正在读的这篇第一次出现：它在折起来的文件夹里也要露出来。只是这次展开，不改用户记住的折叠状态
        this.revealed = current;
        this.peek = new Set([this.#placeOf(now)]);
        for (let f = this.folders.find((x) => x.id === now.folder); f; f = this.folders.find((x) => x.id === f.parent)) this.peek.add(f.id);
      }
      // 新打开的论文还没进文献库：侧栏直接停在浏览记录，“添加到文献库”就在它下面
      if (!this.onPlace && !now && this.shown !== current && this.recent.some((p) => p.id === current)) {
        this.shown = current;
        this.view = 'recent';
      }
      this.#render();
      if (found) this.tree.querySelector('.paper.current')?.scrollIntoView({ block: 'nearest' });
    }

    async #change(name, args) {
      this.#closeMenu();
      await PT.api(name, args).catch(() => {});
      await this.refresh();
    }

    remove() {
      document.removeEventListener('mousedown', this.outside);
      document.removeEventListener('visibilitychange', this.onBack);
      document.removeEventListener('keydown', this.onKey, true);
      document.documentElement.style.removeProperty('--pt-library');
      if (!document.documentElement.getAttribute('style')) document.documentElement.removeAttribute('style');
      this.host.remove();
    }

    // ---------- 树 ----------

    /** 这篇符不符合搜索的字和选中的标签 */
    hit(p) {
      if (!PT.passes(p, this.picks, this.labels)) return false;
      if (!this.filter) return true;
      if (`${p.title} ${p.name || ''} ${(p.tags || []).join(' ')} ${(p.authors || []).join(' ')} ${p.id}`.toLowerCase().includes(this.filter)) return true;
      return PT.searchLabel(this.filter, Object.values(PT.labelsOf(p, this)).flat().flatMap(({ def, item }) => [...PT.labelNames(def, item), def.full || '']));
    }

    /** 选中或取消一个标签 */
    toggleLabel(id) {
      this.picks = this.picks.includes(id) ? this.picks.filter((x) => x !== id) : [...this.picks, id];
      this.#render();
    }

    #clearPicks() {
      this.picks = [];
      this.#render();
    }

    // ---------- 给知识库页面用的 ----------

    /** 搜索的字 */
    find(text) {
      this.filter = text.trim().toLowerCase();
      this.#render();
    }

    go(place) {
      this.place = place;
      this.view = place === 'recent' ? 'recent' : 'library';
      this.#render();
    }

    /** 选中的文件夹里的论文，连同子文件夹 */
    get inPlace() {
      if (this.view === 'recent' || this.place === '*') return this.listed;
      return this.papers.filter((p) => (this.place ? this.#within(p, this.place) : !this.#placeOf(p)));
    }

    /** 这篇在哪些文件夹：[{ id, name, path }]。正看着一个文件夹时只说它里面的 */
    foldersOf(p, all = false) {
      const at = this.#placesOf(p).filter((id) => all || !this.here || this.#under(id, this.here)).map((id) => this.folders.find((f) => f.id === id));
      return at.length ? at : [{ id: '', name: T`未分类`, path: T`未分类` }];
    }

    /** 正看着的是哪个文件夹；看全部、浏览记录、未分类时是空的 */
    get here() {
      return this.onPlace && !['*', 'recent'].includes(this.place) ? this.place : '';
    }

    clearFilter() {
      this.filter = '';
      this.#clearPicks();
    }

    /** 打开这几篇论文的菜单。at 是按钮，或者鼠标的位置 { left, bottom } */
    menuFor(list, at) {
      if (at instanceof Element && this.opener === at) return this.#closeMenu();
      const recent = this.view === 'recent';
      this.#popup(at, () => (list.length > 1 ? [
        [T`复制 BibTeX`, () => this.#bibtex(list)],
        ...(recent ? [[T`从浏览记录移除`, () => this.#forget(list.filter((p) => !p.kept), list.map((p) => p.id))]] : [[T`移到文件夹`, () => this.#move(list, this.here)], [T`也放进其他文件夹`, () => this.#also(list)], [T`删除`, () => this.#remove(list), 'danger']]),
      ] : recent ? this.#visitedMenu(list[0]) : this.#paperMenu(list[0], this.here)));
    }

    /** 清单里的行可以拖到左边的文件夹上 */
    dragPapers(row, ids, text) {
      this.#draggable(row, () => ({ papers: ids(), from: this.here }), text);
    }

    keep(p) {
      return this.#keep(p);
    }

    move(list, from = this.here) {
      return this.#move(list, from);
    }

    also(list) {
      return this.#also(list);
    }

    removePapers(list) {
      return this.#remove(list);
    }

    say(...args) {
      this.#say(...args);
    }

    /** “未分类”里的“按现有文件夹分配” */
    tidyBox() {
      const loose = this.papers.filter((p) => !this.#placeOf(p));
      return this.folders.length && (loose.length || this.tidied) ? this.#tidy(loose) : '';
    }

    /** 点了 Code、Dataset 右边的箭头：正在看的就地跳过去，别的论文先打开再跳 */
    async spot(p, id, url) {
      if (p.id === this.current && this.onSpot) {
        if (!this.onSpot(id, url)) this.#say(T`原文里没有找到说到它的那句话`, null, 6000);
        return;
      }
      await PT.api('openPaper', { id: p.id, format: PT.latestFormat(p), spot: id }).catch((e) => this.#say(e.message));
    }

    /** 从别处点过来的，论文打开后接着跳 */
    async takeSpot(id) {
      const s = await PT.api('takeSpot', { id }).catch(() => null);
      if (s && !this.onSpot?.(s.label, s.url)) this.#say(T`原文里没有找到说到它的那句话`, null, 6000);
    }

    /** 在底部显示一句话；action 是 [文字, 点了做什么] */
    #say(text, action = null, time = 4000) {
      clearTimeout(this.saying);
      this.said = [`${text} `, ...(action ? [Object.assign(el('button', '', action[0]), { type: 'button', onclick: () => {
        this.said = null;
        action[1]();
      } })] : [])];
      this.foot.replaceChildren(...this.said);
      this.foot.parentNode.classList.add('said');
      this.saying = setTimeout(() => {
        this.said = null;
        this.#render();
      }, time);
    }

    openFilter(button) {
      if (this.opener === button) return this.#closeMenu();
      this.#closeMenu();
      this.opener = button;
      button.setAttribute('aria-expanded', 'true');
      this.menu.replaceChildren(...PT.labelPicker(this, { toggle: (id) => this.toggleLabel(id), clear: () => this.#clearPicks(), close: () => this.#closeMenu() }));
      // 从点的那个按钮往右下展开，不挡住左边筛出来的论文；放不下时往里收
      const r = button.getBoundingClientRect();
      this.menu.className = 'menu wide';
      this.menu.hidden = false;
      const top = r.bottom + 6;
      Object.assign(this.menu.style, { left: `${Math.max(8, Math.min(r.left, innerWidth - this.menu.offsetWidth - 8))}px`, top: `${top}px`, maxHeight: `${Math.min(520, innerHeight - top - 12)}px` });
    }

    #render() {
      this.picks = this.picks.filter((id) => this.labels.some((l) => l.id === id && !l.gone));
      const narrowed = Boolean(this.filter || this.picks.length);
      const recent = this.view === 'recent';
      const listed = this.listed;
      const shown = listed.filter((p) => this.hit(p));
      const labelled = listed.some((p) => p.labels?.length);
      for (const b of this.views.children) b.setAttribute('aria-selected', b.dataset.view === this.view);
      this.adder.hidden = recent;
      this.finder.hidden = listed.length < 6 && !labelled && !narrowed;
      this.funnel.hidden = !labelled;
      this.funnel.classList.toggle('has', this.picks.length > 0);
      this.active.hidden = !this.picks.length;
      this.active.replaceChildren(...this.picks.map((id) => {
        const l = this.labels.find((x) => x.id === id);
        const b = Object.assign(el('button', 'chip', el('span', '', l.name), el('span', '', '✕')), { type: 'button', title: T`取消筛选`, onclick: () => this.toggleLabel(id) });
        Object.assign(b.style, { background: l.color, color: PT.ink(l.color) });
        b.setAttribute('aria-label', T`取消筛选 ${l.name}`);
        return b;
      }), ...(this.picks.length > 1 ? [Object.assign(el('button', 'clear', T`全部清除`), { type: 'button', onclick: () => this.#clearPicks() })] : []));
      this.foot.parentNode.classList.toggle('said', Boolean(this.said));
      if (this.onPlace) return this.#places();
      if (!this.said) this.foot.textContent = recent ? T`${listed.length} 篇` : this.papers.length || this.bytes > 2048 ? T`${this.papers.length} 篇，缓存共 ${PT.formatSize(this.bytes)}` : '';
      if (recent) {
        const wipe = Object.assign(el('button', '', T`清空`), { type: 'button', title: T`文献库里的论文不受影响`, onclick: () => this.#forget(listed.filter((p) => !p.kept), listed.map((p) => p.id)) });
        const top = this.tree.scrollTop;
        this.tree.replaceChildren(...(listed.length ? [el('div', 'tidy recent', el('span', '', T`24 小时后连译文一起删除`), wipe)] : []),
          ...shown.map((p) => this.#visited(p)), ...(shown.length ? [] : [el('div', 'empty', listed.length ? T`没有匹配的论文` : T`最近 24 小时没有看过论文。`)]));
        this.tree.scrollTop = top;
        return;
      }
      const total = (id) => shown.filter((p) => this.#within(p, id)).length; // 在几个子文件夹里的只算一篇
      const branch = (parent) => this.#children(parent).flatMap((f) => {
        const count = total(f.id);
        if (narrowed && !count) return [];
        const open = narrowed || !f.folded || this.peek.has(f.id);
        return [this.#folder(f, count, open), ...(open ? [...branch(f.id), ...shown.filter((p) => this.#placesOf(p).includes(f.id)).map((p) => this.#paper(p, f.depth + 1, f.id))] : [])];
      });
      // “未分类”一直在，不能改名和删除。新译的论文先落在这里，所以放最上面
      const rows = [];
      const loose = shown.filter((p) => !this.#placeOf(p));
      if (!narrowed || loose.length) {
        const open = narrowed || !this.looseFolded || this.peek.has('');
        rows.push(this.#folder({ id: '', name: T`未分类`, depth: 0 }, loose.length, open));
        if (open && !narrowed && this.folders.length && (loose.length || this.tidied)) rows.push(this.#tidy(loose));
        if (open) rows.push(...loose.map((p) => this.#paper(p, 1)));
      }
      rows.push(...branch(''));
      if (!this.papers.length) rows.push(el('div', 'empty', T`还没有论文。在“浏览记录”里点“添加到文献库”，论文和译文就会一直留着。`));
      else if (!shown.length) rows.push(el('div', 'empty', T`没有匹配的论文`));
      const top = this.tree.scrollTop;
      this.tree.replaceChildren(...rows);
      this.tree.scrollTop = top;
      const input = this.tree.querySelector('.folder input');
      if (input) {
        input.scrollIntoView({ block: 'nearest' });
        input.select();
      }
    }

    /** 只列文件夹：全部、浏览记录、未分类，下面是自己建的 */
    #places() {
      if (!this.said) this.foot.textContent = this.papers.length || this.bytes > 2048 ? T`${this.papers.length} 篇，缓存共 ${PT.formatSize(this.bytes)}` : '';
      if (this.place && !['*', 'recent'].includes(this.place) && this.folders.length && !this.folders.some((f) => f.id === this.place)) return this.go('*'); // 选中的文件夹被删了
      const total = (id) => this.papers.filter((p) => this.#within(p, id)).length;
      const branch = (parent) => this.#children(parent).flatMap((f) => [this.#folder(f, total(f.id), !f.folded || this.peek.has(f.id)), ...(!f.folded || this.peek.has(f.id) ? branch(f.id) : [])]);
      const top = this.tree.scrollTop;
      this.tree.replaceChildren(el('div', 'gap'), this.#fixed('*', T`全部论文`, 'files', this.papers.length), this.#fixed('recent', T`浏览记录`, 'clock', this.recent.filter((p) => p.until > Date.now()).length),
        this.#folder({ id: '', name: T`未分类`, depth: 0 }, this.papers.filter((p) => !this.#placeOf(p)).length, true), el('div', 'gap'), ...branch(''));
      this.tree.scrollTop = top;
      const input = this.tree.querySelector('.folder input');
      input?.scrollIntoView({ block: 'nearest' });
      input?.select();
      this.onPlace();
    }

    /** “全部论文”“浏览记录”：不能改名、不能往里拖 */
    #fixed(id, text, icon, count) {
      const name = Object.assign(el('button', 'name', PT.icon(icon, 15), el('span', 'label', text)), { type: 'button', onclick: () => this.go(id) });
      if (this.place === id) name.setAttribute('aria-current', 'true');
      const blank = Object.assign(el('button', 'fold', caret()), { type: 'button', hidden: true });
      return el('div', `row folder place${this.place === id ? ' on' : ''}`, blank, name, el('span', 'count', String(count)));
    }

    #children(parent) {
      return this.folders.filter((f) => f.parent === parent);
    }

    /** f 是不是在 top 里面（包括 top 自己） */
    #under(id, top) {
      for (let f = this.folders.find((x) => x.id === id); f; f = this.folders.find((x) => x.id === f.parent)) if (f.id === top) return true;
      return false;
    }

    /** “未分类”下面的一行：按现有的文件夹分配。放完可以撤销 */
    #tidy(loose) {
      const box = el('div', 'tidy');
      const last = this.tidied;
      if (last) {
        box.append(`${last.placed.length ? T`放好了 ${last.placed.length} 篇` : T`没有放动`}${last.left ? T`，${last.left} 篇没有合适的文件夹` : ''} `);
        if (last.placed.length) {
          box.append(Object.assign(el('button', '', T`撤销`), { onclick: async () => {
            this.tidied = null;
            await this.#change('setFolder', { ids: last.placed, folder: '' });
          } }));
        }
        return box;
      }
      const b = Object.assign(el('button', '', T`按现有文件夹分配这 ${loose.length} 篇`), { title: T`用一次模型。只放进已有的文件夹，不会新建；没有合适的就留在这里`, onclick: async () => {
        b.disabled = true;
        b.textContent = T`正在分配`;
        try {
          this.tidied = await PT.api('assignPapers');
          await this.refresh();
          setTimeout(() => {
            this.tidied = null;
            this.#render();
          }, 20000);
        } catch (e) {
          b.disabled = false;
          b.textContent = T`没有分配成功，点这里重试（${e.message}）`;
        }
      } });
      box.append(b);
      return box;
    }

    #folder(f, count, open) {
      const row = el('div', `row folder${this.onPlace ? ` place${this.place === f.id ? ' on' : ''}` : ''}`);
      row.style.setProperty('--depth', f.depth);
      if (this.editing === f.id && f.id) {
        const input = Object.assign(el('input'), { value: f.name });
        input.setAttribute('aria-label', T`文件夹名`);
        let done = false;
        const finish = (save) => {
          if (done) return;
          done = true;
          this.editing = null;
          if (save && [T`未分类`, '未分类'].includes(input.value.trim())) {
            this.#render();
            this.#say(T`“${input.value.trim()}”是固定的文件夹，请换个名字`);
          } else if (save && input.value.trim() && input.value !== f.name) this.#change('renameFolder', { id: f.id, name: input.value });
          else this.#render();
        };
        input.onkeydown = (e) => {
          if (e.isComposing) return; // 输入法选字时的回车不算
          if (e.key === 'Enter') finish(true);
          if (e.key === 'Escape') finish(false);
        };
        input.onblur = () => finish(true);
        row.append(input);
        return row;
      }
      const fold = () => {
        if (f.id) f.folded = open;
        else this.looseFolded = open;
        this.peek.delete(f.id);
        this.#render();
        PT.api('foldFolder', { id: f.id, folded: open });
      };
      if (this.onPlace) {
        // 箭头只管展开收起，点名字是选中它
        const toggle = Object.assign(el('button', 'fold', caret()), { type: 'button', hidden: !f.id || !this.#children(f.id).length, onclick: fold });
        toggle.setAttribute('aria-expanded', open);
        toggle.setAttribute('aria-label', T`展开或收起“${f.name}”`);
        const name = Object.assign(el('button', 'name', PT.icon(f.id ? 'shelf' : 'tray', 15), el('span', 'label', f.name)), { type: 'button', title: f.name, onclick: () => this.go(f.id) });
        if (this.place === f.id) name.setAttribute('aria-current', 'true');
        row.append(toggle, name);
      } else {
        const name = el('button', 'name', caret(), el('span', 'label', f.name), el('span', 'count', String(count)));
        name.setAttribute('aria-expanded', open);
        name.onclick = fold;
        row.append(name);
      }
      if (f.id) {
        row.append(this.#dots(T`文件夹“${f.name}”`, () => [
          [T`新建子文件夹`, () => this.#newFolder(f.id)],
          [T`重命名`, () => {
            this.editing = f.id;
            this.#closeMenu();
            this.#render();
          }],
          [T`删除文件夹`, () => this.#removeFolder(f), 'danger'],
        ]));
      } else row.append(this.#dots(T`未分类`, () => [[T`清空所有内容`, () => this.#clearLoose(), 'danger']]));
      if (this.onPlace) row.append(el('span', 'count', String(count)));
      row.ondragenter = (e) => this.dragging && e.preventDefault();
      if (f.id) this.#draggable(row, { folder: f.id }, f.name);
      this.#droppable(row, (at) => {
        const { paper, papers, folder, from = '' } = this.dragging;
        if (papers) return ['drop', (copy) => this.#put(papers, f, copy ? { add: true } : { from })];
        // 论文拖到文件夹名上放进去，排在最前
        if (paper) return ['drop', () => this.#change('movePaper', { id: paper, from, folder: f.id, before: this.papers.find((p) => (f.id ? this.#placesOf(p).includes(f.id) : !this.#placeOf(p)))?.id })];
        // 文件夹拖到“未分类”上：移到最外层。拖到另一个文件夹上：靠上、靠下是排在它前后，中间是放进它里面
        if (!f.id) return ['above', () => this.#change('moveFolder', { id: folder, parent: '', before: null })];
        if (this.#under(f.id, folder)) return null;
        if (at < 0.28) return ['above', () => this.#change('moveFolder', { id: folder, parent: f.parent, before: f.id })];
        const inside = open && (this.#children(f.id).length || (count && !this.onPlace));
        if (at > 0.72 && !inside) {
          const mates = this.#children(f.parent).filter((x) => x.id !== folder);
          return ['below', () => this.#change('moveFolder', { id: folder, parent: f.parent, before: mates[mates.findIndex((x) => x.id === f.id) + 1]?.id || null })];
        }
        return ['drop', () => this.#change('moveFolder', { id: folder, parent: f.id, before: null })];
      });
      return row;
    }

    // ---------- 拖动 ----------

    /** 一篇可以放在几个文件夹里；没有就是未分类 */
    #placesOf(p) {
      return [...new Set([p.folder, ...(p.also || [])])].filter((id) => this.folders.some((f) => f.id === id));
    }

    #placeOf(p) {
      return this.#placesOf(p)[0] || '';
    }

    /** 这篇在不在 top 这个文件夹或者它的子文件夹里 */
    #within(p, top) {
      return this.#placesOf(p).some((id) => this.#under(id, top));
    }

    #draggable(row, what, text) {
      row.draggable = true;
      row.ondragstart = (e) => {
        this.dragging = typeof what === 'function' ? what() : what;
        this.#closeMenu();
        e.dataTransfer.effectAllowed = this.dragging.papers ? 'copyMove' : 'move';
        e.dataTransfer.setData('text/plain', text);
        setTimeout(() => row.classList.add('moving')); // 等浏览器截好拖动的影子再变淡
      };
      row.ondragend = () => {
        this.dragging = null;
        row.classList.remove('moving');
        if (this.later) this.#render();
        this.later = false;
      };
    }

    /** plan(在这一行里从上到下的位置，0 到 1) → [提示样式, 放下时做什么]，不能放就返回 null */
    #droppable(row, plan) {
      const clear = () => row.classList.remove('drop', 'above', 'below');
      const at = (e) => {
        const r = row.getBoundingClientRect();
        return this.dragging && plan((e.clientY - r.top) / r.height);
      };
      row.ondragenter = (e) => at(e) && e.preventDefault();
      row.ondragover = (e) => {
        const hit = at(e);
        clear();
        if (!hit) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = e.altKey && this.dragging.papers ? 'copy' : 'move';
        row.classList.add(hit[0]);
      };
      row.ondragleave = clear;
      row.ondrop = (e) => {
        e.preventDefault();
        clear();
        at(e)?.[1](e.altKey);
      };
    }

    /** at 是这一行在哪个文件夹下面；同一篇可能在几个文件夹下面各有一行 */
    #paper(p, depth, at = '') {
      const title = PT.paperName(p);
      const button = Object.assign(el('button', 'name', el('span', 'title', title), Object.values(p.formats).some((f) => f.done) ? '' : el('span', 'todo', T`未翻译`)), { title });
      const row = el('div', `row paper${p.id === this.current ? ' current' : ''}`, button, PT.labelRow(p, this, { filter: (id) => this.toggleLabel(id), spot: (...a) => this.spot(...a) }), this.#dots(title, () => this.#paperMenu(p, at)));
      // 不能直接返回判断结果：onclick 返回 false 会取消点击，标签上的网址就打不开了
      row.onclick = (e) => {
        if (!e.target.closest('.chip, .dots')) this.#open(p, PT.latestFormat(p));
      };
      row.style.setProperty('--depth', depth);
      if (p.id === this.current) button.setAttribute('aria-current', 'page');
      this.#draggable(row, { paper: p.id, from: at }, title);
      this.#droppable(row, (y) => {
        const { paper, from } = this.dragging;
        if (!paper || paper === p.id) return null;
        const after = y > 0.5;
        const mates = this.papers.filter((x) => (at ? this.#placesOf(x).includes(at) : !this.#placeOf(x)) && x.id !== paper);
        const before = after ? mates[mates.indexOf(p) + 1]?.id : p.id;
        return [after ? 'below' : 'above', () => this.#change('movePaper', { id: paper, from, folder: at, before })];
      });
      return row;
    }

    /** 浏览记录里的一篇：还剩多久，要不要加入文献库 */
    #visited(p) {
      const title = PT.paperName(p);
      const button = Object.assign(el('button', 'name', el('span', 'title', title), Object.values(p.formats).some((f) => f.done) ? '' : el('span', 'todo', T`未翻译`)), { title });
      const minutes = Math.max(1, Math.ceil((p.until - Date.now()) / 60000));
      const left = el('span', '', p.noted ? T`写了笔记，会留着` : minutes > 60 ? T`还剩 ${Math.ceil(minutes / 60)} 小时` : T`还剩 ${minutes} 分钟`);
      if (!p.noted) left.title = T`再打开一次会重新算 24 小时`;
      const add = p.kept ? el('span', '', T`已在文献库`) : Object.assign(el('button', 'keep', T`添加到文献库`), { type: 'button', onclick: () => this.#keep(p) });
      const row = el('div', `row paper recent${p.id === this.current ? ' current' : ''}`, button, PT.labelRow(p, this, { filter: (id) => this.toggleLabel(id), spot: (...a) => this.spot(...a) }), el('div', 'seen', left, add), this.#dots(title, () => this.#visitedMenu(p)));
      row.onclick = (e) => {
        if (!e.target.closest('.chip, .dots, .keep')) this.#open(p, PT.latestFormat(p));
      };
      if (p.id === this.current) button.setAttribute('aria-current', 'page');
      return row;
    }

    #visitedMenu(p) {
      return [
        ...this.#openings(p),
        ...(p.kept ? [] : [[T`添加到文献库`, () => this.#keep(p)]]),
        [T`标签`, () => this.#labelMenu(p.id)],
        [T`重新生成标签`, () => this.#relabel(p)],
        [T`复制 BibTeX`, () => this.#bibtex([p])],
        [T`从浏览记录移除`, () => this.#forget(p.kept ? [] : [p], [p.id])],
      ];
    }

    /** 把几篇的引用格式放进剪贴板 */
    async #bibtex(list) {
      this.#closeMenu();
      this.#say(T`正在取引用格式`, null, 60000);
      try {
        await PT.copy(await PT.api('bibtex', { ids: list.map((p) => p.id) }));
        this.#say(list.length > 1 ? T`已复制 ${list.length} 篇的 BibTeX` : T`已复制 BibTeX`);
      } catch (e) {
        this.#say(T`没有复制成功：${e.message}`, null, 6000);
      }
    }

    copyBibtex(list) {
      return this.#bibtex(list);
    }

    /** 从浏览记录添加到文献库：先选文件夹 */
    async #keep(p) {
      this.#closeMenu();
      const to = await PT.pickFolder({ title: T`添加到文献库`, ok: T`添加`, what: PT.paperName(p), folders: this.folders, current: this.lastFolder });
      if (!to) return;
      await this.#change('keepPaper', { id: p.id, folder: to.id });
      this.#say(T`已添加到“${to.path}”`);
    }

    /** 放进文件夹 f，放完可以撤销。how 见 lib/library.js 的 setFolder */
    async #put(ids, f, how = {}) {
      const places = Object.fromEntries(this.papers.filter((p) => ids.includes(p.id)).map((p) => [p.id, this.#placesOf(p)]));
      await this.#change('setFolder', { ids, folder: f.id, ...how });
      this.#say(how.add ? T`也放进了“${f.path || f.name}”` : T`已移到“${f.path || f.name}”`, [T`撤销`, () => this.#change('putBack', { places })], 8000);
    }

    /** 从一个文件夹里拿走，别的文件夹里还有 */
    async #take(list, from) {
      this.#closeMenu();
      const places = Object.fromEntries(list.map((p) => [p.id, this.#placesOf(p)]));
      await this.#change('setFolder', { ids: list.map((p) => p.id), folder: '', from });
      this.#say(T`已从这个文件夹拿走`, [T`撤销`, () => this.#change('putBack', { places })], 8000);
    }

    /** 原来的文件夹都留着，再多放一个 */
    async #also(list) {
      this.#closeMenu();
      const to = await PT.pickFolder({ title: T`也放进其他文件夹`, ok: T`放进去`, what: list.length > 1 ? T`${list.length} 篇论文` : PT.paperName(list[0]), folders: this.folders });
      if (to?.id) await this.#put(list.map((p) => p.id), to, { add: true });
    }

    /** where 是从哪个文件夹移走，别处的留着；没有的话就只放在新的文件夹里 */
    async #move(list, where = '') {
      this.#closeMenu();
      const from = where || this.#placeOf(list[0]);
      const to = await PT.pickFolder({ title: T`移到文件夹`, ok: T`移动`, what: list.length > 1 ? T`${list.length} 篇论文` : PT.paperName(list[0]), folders: this.folders, current: from });
      if (!to || (list.length === 1 && to.id === from)) return;
      await this.#put(list.map((p) => p.id), to, { from: where });
    }

    async #remove(list) {
      this.#closeMenu();
      const ids = list.map((p) => p.id);
      if (!await PT.confirmDelete(ids.length, ids.length === 1 ? PT.paperName(list[0]) : '')) return;
      await this.#change('removePapers', { ids });
      this.#say(ids.length > 1 ? T`${ids.length} 篇已移到回收站，在设置里能找到` : T`已移到回收站，在设置里能找到`, [T`撤销`, () => this.#change('restorePapers', { ids })], 12000);
    }

    /** 删文件夹：默认里面的移到上一级；勾上以后连里面的子文件夹和论文一起删 */
    async #removeFolder(f) {
      this.#closeMenu();
      const subs = this.folders.filter((x) => x.id !== f.id && this.#under(x.id, f.id)).length;
      const inside = this.papers.filter((p) => this.#within(p, f.id));
      const papers = inside.length;
      const stay = inside.filter((p) => this.#placesOf(p).some((id) => !this.#under(id, f.id))).length;
      const n = [papers && T`${papers} 篇论文`, subs && T`${subs} 个子文件夹`].filter(Boolean).join(T('、'));
      const up = this.folders.find((x) => x.id === f.parent);
      const yes = await PT.confirm({
        title: T`删除文件夹“${f.name}”？`, ok: T`删除`,
        text: !n ? T`这个文件夹是空的。` : up ? T`里面的 ${n}会移到“${up.name}”。` : subs ? T`里面的论文会移到“未分类”，子文件夹移到最外层。` : T`里面的 ${n}会移到“未分类”。`,
        check: n ? { label: T`同时删除文件夹里面的所有内容`, text: `${T`里面的 ${n}会一起删除，论文放进回收站。`}${stay ? T`其中 ${stay} 篇还放在别的文件夹里，会留下。` : ''}` } : null,
      });
      if (!yes) return;
      await this.#change('removeFolder', { id: f.id, all: yes === 'checked' });
      if (yes === 'checked' && papers > stay) this.#say(T`${papers - stay} 篇已移到回收站，在设置里能找到`, null, 8000);
    }

    /** 清空“未分类”：里面的论文都放进回收站 */
    async #clearLoose() {
      this.#closeMenu();
      const ids = this.papers.filter((p) => !this.#placeOf(p)).map((p) => p.id);
      if (!ids.length) return this.#say(T`“未分类”里没有论文`);
      if (!await PT.confirm({ title: T`清空“未分类”？`, text: T`里面的 ${ids.length} 篇论文会移到回收站，译文、笔记和标签都留着。其他文件夹不受影响。`, ok: T`清空` })) return;
      await this.#change('removePapers', { ids });
      this.#say(T`${ids.length} 篇已移到回收站，在设置里能找到`, [T`撤销`, () => this.#change('restorePapers', { ids })], 12000);
    }

    /** 从浏览记录里去掉。lost 是其中没进文献库的，译文会跟着删，先问一声 */
    async #forget(lost, ids) {
      this.#closeMenu();
      const lose = lost.filter((p) => p.noted || Object.values(p.formats).some((f) => f.done));
      const n = lose.length;
      const noted = lose.some((p) => p.noted);
      if (n && !await PT.confirm({ title: ids.length > 1 ? T`清空浏览记录？` : T`从浏览记录移除这篇论文？`, what: ids.length > 1 ? '' : PT.paperName(lost[0]), text: ids.length > 1 ? (noted ? T`有 ${n} 篇没有添加到文献库，译文和笔记会一起删除。` : T`有 ${n} 篇没有添加到文献库，译文会一起删除，再看要重新翻译。`) : noted ? T`它没有添加到文献库，译文和笔记会一起删除。` : T`它没有添加到文献库，译文会一起删除，再看要重新翻译。`, ok: ids.length > 1 ? T`清空` : T`移除` })) return;
      await this.#change('forgetRecent', { ids });
    }

    #openings(p) {
      return [['html', T`打开网页版`], ['pdf', T`打开 PDF 版`], ['page', T`打开论文主页`]].filter(([k]) => p.formats[k]).map(([k, text]) => [text, () => this.#open(p, k)]);
    }

    /** at 是从哪个文件夹里点开的 */
    #paperMenu(p, at = '') {
      const items = this.#openings(p);
      items.push([T`标签`, () => this.#labelMenu(p.id)]);
      items.push([T`重新生成标签`, () => this.#relabel(p)]);
      items.push([T`复制 BibTeX`, () => this.#bibtex([p])]);
      items.push([T`导出这一篇`, async () => {
        this.#closeMenu();
        try {
          const { name, text } = await PT.api('exportPaper', { id: p.id });
          const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
          Object.assign(document.createElement('a'), { href: url, download: name }).click();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (e) {
          this.#say(e.message);
        }
      }]);
      items.push([T`移到文件夹`, () => this.#move([p], at)]);
      items.push([T`也放进其他文件夹`, () => this.#also([p])]);
      if (at && this.#placesOf(p).some((id) => !this.#under(id, at))) items.push([T`从这个文件夹拿走`, () => this.#take([p], at)]);
      items.push([T`删除`, () => this.#remove([p]), 'danger']);
      return items;
    }

    /** 按标题重新查这篇的自动标签。正在读的就是它时，顺便从原文里重新认代码和数据集 */
    async #relabel(p) {
      this.#closeMenu();
      this.#say(T`正在重新生成标签`, null, 60000);
      const got = await PT.api('relabel', { id: p.id, ...(p.id === this.current && this.signals ? { signals: this.signals } : {}) }).catch((e) => ({ error: e.message }));
      await this.refresh();
      this.#say(got.error || (got.venue ? T`标签已重新生成` : got.restored ? T`论文库现在查不了，先恢复成上次查到的标签` : got.failed ? T`有的论文库现在查不了，过一会儿再试` : T`没有查到这篇的发表信息`), null, 6000);
    }

    /** 勾选这篇论文的标签；会议标签只列它自己有的，和刚从它上面拿掉的 */
    #labelMenu(id) {
      const p = [...this.papers, ...this.recent].find((x) => x.id === id);
      if (!p) return this.#closeMenu();
      const has = (l) => Boolean(p.labels?.some((x) => x.id === l.id));
      const list = this.labels.filter((l) => !l.gone && (has(l) || p.labelOff?.includes(l.id) || !l.id.startsWith('venue:'))).sort((a, b) => b.id.startsWith('u:') - a.id.startsWith('u:'));
      this.#fillMenu([
        ...list.map((l) => [l.name, async () => {
          const on = !has(l);
          await PT.api('setPaperLabel', { paper: id, id: l.id, on }).catch(() => {});
          await this.refresh();
          this.#labelMenu(id);
          // 这里点一下就生效，点错了要看得见、能撤回
          this.#say(on ? T`已加上 ${l.name}` : T`已拿掉 ${l.name}`, [T`撤销`, () => this.#change('setPaperLabel', { paper: id, id: l.id, on: !on })], 8000);
        }, has(l) ? 'on' : '', l.color]),
        [T`重新生成标签`, () => this.#relabel(p)],
        [T`新建标签…`, () => {
          this.#closeMenu();
          PT.openLabels(this, { paper: id, create: true });
        }],
        [T`管理标签…`, () => {
          this.#closeMenu();
          PT.openLabels(this);
        }],
      ]);
    }

    async #newFolder(parent = '') {
      this.#closeMenu();
      this.editing = await PT.api('addFolder', { name: T`新文件夹`, parent });
      await this.refresh();
    }

    // ---------- 菜单 ----------

    #dots(name, items) {
      const b = el('button', 'dots', '⋯');
      b.setAttribute('aria-label', T`${name} 的操作`);
      b.setAttribute('aria-haspopup', 'menu');
      b.onclick = () => {
        if (this.opener === b) return this.#closeMenu();
        this.#popup(b, items);
      };
      return b;
    }

    /** 在按钮下面、或者鼠标的位置打开菜单 */
    #popup(at, items) {
      this.#closeMenu();
      this.opener = at instanceof Element ? at : null;
      this.opener?.setAttribute('aria-expanded', 'true');
      const r = this.opener ? at.getBoundingClientRect() : at;
      this.#fillMenu(items());
      this.menu.hidden = false;
      Object.assign(this.menu.style, { left: `${Math.max(8, Math.min(r.left, innerWidth - this.menu.offsetWidth - 8))}px`, top: `${Math.min(r.bottom + 2, innerHeight - this.menu.offsetHeight - 8)}px` });
    }

    #fillMenu(items) {
      this.menu.replaceChildren(...items.map(([text, run, cls = '', color = '']) => {
        const dot = color ? el('i') : '';
        if (dot) dot.style.background = color;
        return Object.assign(el('button', cls, dot, text), { onclick: run });
      }));
      if (!this.menu.hidden) this.menu.style.top = `${Math.min(this.menu.offsetTop, innerHeight - this.menu.offsetHeight - 8)}px`;
    }

    #closeMenu() {
      this.menu.hidden = true;
      this.menu.style.maxHeight = '';
      this.menu.className = 'menu';
      this.opener?.setAttribute('aria-expanded', 'false');
      this.opener = null;
    }

    #open(p, format) {
      this.#closeMenu();
      if (p.id === this.current && p.formats[format].url === this.url) return; // 正在看的就是它
      PT.api('openPaper', { id: p.id, format }).catch((e) => this.tree.prepend(el('div', 'empty danger', e.message)));
    }
  };
})();
