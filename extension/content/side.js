// 右侧边栏（划词解释、被引论文介绍）和引用浮层。网页和 PDF 阅读页共用，放在 Shadow DOM 里。
(() => {
  const PT = (globalThis.PT ||= {});

  const { el } = PT;
  const link = (text, href) => Object.assign(el('a', '', text), { href, target: '_blank', rel: 'noopener noreferrer' });

  // 模型返回的纯文字 → 段落；偶尔混进来的 markdown 记号去掉
  const paragraphs = (text) => text.replace(/\*\*|`/g, '').replace(/^#+\s*/gm, '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => el('p', '', p));

  // ---------- 一条文献怎么显示：参考文献里写的优先，联网查到的补全 ----------

  function describe(ref) {
    const info = ref.info || null;
    const own = PT.shortVenue(ref);
    const names = info?.authors.length ? info.authors : null;
    return {
      title: info?.title || ref.title || ref.raw,
      authors: names || [],
      authorCount: info?.authorCount || names?.length || 0,
      authorText: names ? '' : ref.authors,
      institutions: (info?.institutions || []).map((s) => s.replace(/\s*\([^)]*\)$/, '')),
      venue: (own !== 'arXiv' && own) || info?.venue || own,
      year: ref.year || (info?.year ? String(info.year) : ''),
      citations: info?.citations || 0,
      abstract: info?.abstract || '',
      doi: ref.doi || info?.doi || '',
      arxiv: ref.arxiv || info?.arxiv || '',
      pdf: info?.pdf || '',
      source: info?.source || '',
    };
  }

  const some = (list, n, unit, total = list.length) => (list.length > n ? T`${list.slice(0, n).join(T('、'))} 等 ${total} ${unit}` : list.join(T('、')));

  // 联网查一次，结果记在 ref 上
  function load(ref, paper) {
    ref.loading ??= PT.api('paper', { paper, ref: { raw: ref.raw, authors: ref.authors, title: ref.title, year: ref.year, doi: ref.doi, arxiv: ref.arxiv, url: ref.url } })
      .then((info) => {
        ref.info = info;
        ref.state = info ? 'found' : 'none';
      }, () => {
        ref.state = 'failed';
        ref.loading = null; // 下次再试
      });
    return ref.loading;
  }
  const lookupNote = (ref) => ({ none: T`公开论文库里没有查到这一条`, failed: T`论文库暂时查不了，稍后再试` })[ref.state] || (ref.state ? '' : T`正在查作者单位`);

  const CSS = `${PT.BASE_CSS}
    .dim { color: var(--dim); font-size: 13px; line-height: 1.55; }

    .side { position: fixed; top: var(--top); right: 0; bottom: 0; width: min(${PT.SIDE_WIDTH}px, 100vw); display: flex; flex-direction: column; background: var(--bg); border-left: 1px solid var(--line); }
    .head { flex: none; display: flex; align-items: center; gap: 4px; height: 44px; padding: 0 8px 0 18px; border-bottom: 1px solid var(--line); }
    .head b { flex: 1; font-size: 14px; }
    .body { flex: 1; overflow: auto; overscroll-behavior: contain; padding: 16px 18px 28px; overflow-wrap: anywhere; }
    .quote { margin: 0 0 14px; padding: 9px 12px; background: var(--quote); border-radius: 8px; font-size: 13px; line-height: 1.55; max-height: 116px; overflow: auto; }
    h2 { margin: 0 0 8px; font-size: 17px; line-height: 1.4; font-weight: 650; text-wrap: pretty; }
    h3 { margin: 18px 0 6px; font-size: 13px; font-weight: 600; color: var(--dim); }
    dl { margin: 0 0 12px; display: grid; grid-template-columns: max-content 1fr; gap: 4px 12px; font-size: 13px; line-height: 1.55; }
    dt { color: var(--dim); }
    dd { margin: 0; }
    .links { display: flex; flex-wrap: wrap; gap: 7px; font-size: 12.5px; }
    .links > * { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border: 1px solid var(--line); border-radius: 8px; color: var(--fg); white-space: nowrap; }
    .links > :hover { border-color: var(--dim); background: var(--hover); text-decoration: none; }
    .links svg { flex: none; color: var(--dim); }
    .cited h2 { margin-bottom: 7px; font-size: 18px; }
    .by { font-size: 13.5px; line-height: 1.6; }
    .at { margin-top: 3px; color: var(--dim); font-size: 12.5px; line-height: 1.55; }
    .whole { white-space: nowrap; }
    .tags { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 9px; }
    .tags:empty { display: none; }
    .tags .chip { display: inline-block; padding: 0 7px; border-radius: 5px; font-size: 11px; font-weight: 650; line-height: 19px; }
    .save { position: relative; margin: 15px 0 9px; }
    .save .add { display: flex; align-items: center; justify-content: center; gap: 7px; width: 100%; padding: 8px 12px; border-radius: 10px; background: var(--accent); color: var(--bg); font-weight: 600; }
    .save .add:hover { background: color-mix(in srgb, var(--accent) 88%, var(--fg)); }
    .save .add:disabled { background: var(--quote); color: var(--dim); cursor: default; font-weight: 400; }
    .in { display: flex; align-items: center; gap: 7px; padding: 5px 5px 5px 12px; border: 1px solid var(--line); border-radius: 10px; }
    .in > svg { flex: none; color: #0c9d63; }
    .in .where { flex: 1; min-width: 0; display: inline-flex; align-items: center; gap: 4px; padding: 3px 6px; text-align: left; }
    .in .where span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .in .where svg { flex: none; color: var(--dim); }
    .in .go { flex: none; padding: 3px 13px; border-radius: 7px; background: var(--accent); color: var(--bg); font-weight: 600; }
    .hint { margin: 6px 2px 0; color: var(--dim); font-size: 12px; line-height: 1.5; }
    .hint.error { color: var(--danger); }
    .hint:empty { display: none; }
    .folders { position: absolute; z-index: 2; top: calc(100% + 6px); left: 0; right: 0; display: flex; flex-direction: column; max-height: 320px; padding: 6px; background: var(--bg); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 14px 40px rgb(0 0 0 / .2); font-size: 13px; }
    .folders .note { margin: 0; padding: 5px 9px 6px; color: var(--dim); font-size: 12px; }
    .folders .list { overflow: auto; overscroll-behavior: contain; }
    .folders button { display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 9px 6px calc(9px + var(--depth, 0) * 16px); text-align: left; }
    .folders button span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .folders button svg { flex: none; color: var(--dim); }
    .folders button[aria-current] { font-weight: 600; }
    .folders button[aria-current] svg:last-child { color: var(--accent); }
    .folders input { width: 100%; margin-top: 6px; padding: 6px 9px; font: inherit; color: inherit; background: var(--quote); border: 1px solid transparent; border-radius: 8px; }
    .cited section { margin-top: 20px; }
    .cited section h3 { margin: 0 0 6px; color: var(--fg); font-size: 13.5px; font-weight: 650; }
    .cited section p:last-child { margin-bottom: 0; }
    .cited .why { padding: 12px 14px; background: color-mix(in srgb, var(--accent) 6%, var(--bg)); border-radius: 12px; }
    .cited .why h3 { color: var(--link); }
    .cited .folds { margin-top: 22px; border-top: 1px solid var(--line); }
    .cited details { margin: 0; border-bottom: 1px solid var(--line); }
    .cited summary { display: flex; align-items: center; margin: 0; padding: 10px 2px; list-style: none; color: var(--fg); font-weight: 400; }
    .cited summary::-webkit-details-marker { display: none; }
    .cited summary span { flex: 1; }
    .cited summary svg { color: var(--dim); transition: transform .12s; }
    .cited details[open] summary svg { transform: rotate(180deg); }
    .cited details p { padding: 0 2px 4px; color: var(--dim); line-height: 1.65; }
    .more { padding: 0 4px; color: var(--link); font-size: 13px; }
    details { margin-top: 18px; font-size: 13px; }
    summary { cursor: pointer; color: var(--dim); font-weight: 600; margin-bottom: 6px; }
    .wait::after { content: ""; display: inline-block; width: 1.2em; text-align: left; animation: dots 1.2s steps(1) infinite; }
    @keyframes dots { 0% { content: ""; } 25% { content: "."; } 50% { content: ".."; } 75% { content: "..."; } }
    .error { color: var(--danger); }
    .who { padding: 0; text-align: left; border-radius: 2px; text-decoration: underline dotted; text-decoration-color: var(--dim); text-underline-offset: 3px; }
    .who:hover { background: none; color: var(--link); text-decoration-style: solid; }
    .back { display: block; margin: -4px 0 10px -4px; }
    .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; margin: 16px 0; background: var(--line); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
    .stats div { padding: 9px 12px; background: var(--bg); }
    .stats b { display: block; font: 600 17px/1.3 var(--mono); font-variant-numeric: tabular-nums; }
    .stats span { font-size: 12px; color: var(--dim); }
    .work { font-size: 13px; line-height: 1.5; }
    .note { margin-top: 18px; }

    .card { position: fixed; width: 340px; max-width: calc(100vw - 16px); max-height: 320px; overflow: auto; padding: 12px 14px; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 8px 28px rgb(0 0 0 / .18); font-size: 13px; line-height: 1.5; cursor: default; overflow-wrap: anywhere; }
    .card .title { font-weight: 600; font-size: 14px; line-height: 1.4; margin-bottom: 4px; }
    .card dl { margin: 6px 0 0; gap: 2px 10px; }
    .card .tip { margin-top: 8px; }
    .pick { display: block; width: calc(100% + 16px); margin: 0 -8px; padding: 6px 8px; text-align: left; white-space: normal; }
    .pick + .pick { margin-top: 2px; }
    .pick span { display: block; }
    @media (prefers-reduced-motion: reduce) { .wait::after { animation: none; content: "..."; } }`;

  PT.Side = class {
    /**
     * top       边栏离窗口顶部的距离
     * paper     { title, abstract, paper }，正在读的论文；paper 是它在文献库里的编号，登记后才有
     * onLayout  (open, anchor) 边栏打开或关闭，页面腾出或收回右侧空间
     * onClose   边栏关闭
     * onJump    (ref) 跳到参考文献列表里的那一条
     */
    constructor({ top = 0, paper, onLayout, onClose, onJump }) {
      Object.assign(this, { paper, onLayout, onClose, onJump });
      this.abort = new AbortController();
      this.host = document.createElement('paper-translator-side');
      const shadow = this.host.attachShadow({ mode: 'closed' });
      const root = el('div', 'root');
      root.style.setProperty('--top', `${top}px`);
      this.card = el('div', 'card');
      this.card.hidden = true;
      this.heading = el('b');
      this.body = el('div', 'body');
      const close = Object.assign(el('button', '', '✕'), { title: T`关闭（Esc）`, onclick: () => this.close() });
      close.setAttribute('aria-label', T`关闭边栏`);
      this.side = el('aside', 'side', el('div', 'head', this.heading, close), this.body);
      this.side.setAttribute('aria-label', T`论文阅读边栏`);
      this.side.addEventListener('click', (e) => {
        if (this.folders && !e.composedPath().includes(this.folders.parentNode)) this.folders.hidden = true;
      });
      this.side.hidden = true;
      root.append(this.side, this.card);
      shadow.append(el('style', '', CSS), root);
      document.documentElement.append(this.host);
      this.card.addEventListener('mouseenter', () => clearTimeout(this.hideTimer));
      this.card.addEventListener('mouseleave', () => this.#hideSoon());
      document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (!this.card.hidden) this.#hide();
        else if (this.folders && !this.folders.hidden) this.folders.hidden = true;
        else this.close();
      }, { signal: this.abort.signal });
      addEventListener('scroll', () => this.#hide(), { capture: true, passive: true, signal: this.abort.signal });
    }

    get isOpen() {
      return !this.side.hidden;
    }

    #open(heading, anchor) {
      this.#hide();
      this.heading.textContent = heading;
      this.body.scrollTop = 0;
      if (this.isOpen) return;
      this.side.hidden = false;
      this.onLayout(true, anchor);
    }

    close() {
      if (!this.isOpen) return;
      this.#stop();
      this.current = null; // 还在查论文信息的话，查完也不再去问模型
      this.side.hidden = true;
      this.onLayout(false, null);
      this.onClose?.();
    }

    remove() {
      this.close();
      this.#stop();
      this.abort.abort();
      clearTimeout(this.showTimer);
      clearTimeout(this.hideTimer);
      this.host.remove();
    }

    // ---------- 向模型提问 ----------

    #stop() {
      clearTimeout(this.ackTimer);
      this.port?.disconnect();
      this.port = null;
    }

    /** render(text, done) 会在文字到达时反复调用 */
    #ask(kind, payload, render, fail) {
      this.#stop();
      let port;
      try {
        port = chrome.runtime.connect({ name: 'pt-ask' });
      } catch {
        return fail(T`插件重新加载过，请刷新这个页面`); // 页面里的旧脚本已经和插件断开
      }
      this.port = port;
      let finished = false;
      // 后台收到请求会马上回一条；没有回音说明后台是旧版，不认识这种请求
      clearTimeout(this.ackTimer);
      this.ackTimer = setTimeout(() => {
        if (this.port !== port) return;
        this.#stop();
        fail(T`插件后台还是旧版，请在 chrome://extensions 里重新加载插件，再刷新这个页面`);
      }, 4000);
      port.onMessage.addListener((m) => {
        if (this.port !== port) return;
        clearTimeout(this.ackTimer);
        if (m.type === 'start') return;
        if (m.type === 'error') {
          finished = true;
          fail(m.message);
        } else {
          finished = m.type === 'done';
          if (m.text) render(m.text, finished);
        }
        if (finished) this.#stop();
      });
      port.onDisconnect.addListener(() => {
        if (this.port !== port) return;
        this.port = null;
        if (!finished) fail(T`插件后台被中断，请重试`);
      });
      port.postMessage({ kind, payload });
    }

    // 等待提示；等得久了显示秒数，让人知道没有卡死
    #waiting(text) {
      const node = el('p', 'dim wait', text);
      const from = Date.now();
      const timer = setInterval(() => {
        if (!node.isConnected) return clearInterval(timer);
        const s = Math.round((Date.now() - from) / 1000);
        if (s >= 6) node.textContent = T`${text}（已等 ${s} 秒）`;
      }, 1000);
      return node;
    }

    #failure(message, retry, code = '') {
      const again = Object.assign(el('button', 'more', T`重试`), { onclick: retry });
      const settings = code === 'budget'
        ? Object.assign(el('button', 'more', T`填免费密钥`), { onclick: () => PT.api('openOptions', { section: 'reading' }) })
        : Object.assign(el('button', 'more', T`设置`), { onclick: () => PT.api('openOptions') });
      return el('p', 'error', message, ' ', again, settings);
    }

    /** { selection, passage, translation, before, after }；anchor 用来保持阅读位置 */
    explain(request, anchor) {
      this.#open(T`划词解释`, anchor);
      this.current = null;
      const answer = el('div', '', this.#waiting(T`正在结合上下文解释`));
      answer.setAttribute('aria-live', 'polite');
      this.body.replaceChildren(el('div', 'quote', request.selection), answer);
      this.#ask('explain', { ...request, ...this.paper }, (text) => answer.replaceChildren(...paragraphs(text)), (message) => {
        answer.replaceChildren(this.#failure(message, () => this.explain(request, null)));
      });
    }

    // ---------- 被引论文介绍 ----------

    openPaper(ref, passage, anchor) {
      Object.assign(this, { lastRef: ref, lastPassage: passage });
      this.#open(ref.label ? T`引用的论文 [${ref.label}]` : T`引用的论文`, anchor);
      this.#stop();
      const token = (this.current = {});
      const meta = el('div');
      const save = el('div', 'save', Object.assign(el('button', 'add', T`正在查这篇论文`), { disabled: true }));
      const links = el('div', 'links');
      const about = el('div', '', this.#waiting(T`正在写介绍`));
      const why = el('div');
      const whyBox = el('section', 'why', el('h3', '', T`本文为什么引用它`), why);
      whyBox.hidden = true;
      const fold = (name, text) => el('details', '', el('summary', '', el('span', '', name), PT.icon('down', 14)), el('p', '', text));
      const folds = el('div', 'folds', fold(T`参考文献原文`, ref.raw));
      this.body.replaceChildren(el('div', 'cited', meta, save, links, el('section', '', el('h3', '', T`介绍`), about), whyBox, folds));
      this.#meta(meta, links, ref);

      const write = () => {
        if (this.current !== token) return;
        const tags = this.#meta(meta, links, ref);
        const d = describe(ref);
        this.#shelf(save, tags, ref, d);
        if (d.abstract) folds.prepend(fold(T`原文摘要`, d.abstract));
        const cited = [d.title, d.authors.join(', ') || d.authorText, d.venue, d.year].filter(Boolean).join('. ');
        const part = (text, tag) => (text.match(new RegExp(`<${tag}>([\\s\\S]*?)(?:</${tag}>|$)`))?.[1] || '').replace(/<[^>]*$/, '').trim();
        const run = () => this.#ask('paper', {
          cited, abstract: d.abstract, label: ref.label, passage, title: this.paper.title, paper: this.paper.paper,
          refTitle: ref.title, doi: ref.doi, arxiv: ref.arxiv, raw: ref.raw,
        }, (text) => {
          const a = part(text, 'about') || (text.trimStart().startsWith('<') ? '' : text);
          const w = part(text, 'why');
          if (a) about.replaceChildren(...paragraphs(a));
          if (w) why.replaceChildren(...paragraphs(w));
          whyBox.hidden = !w;
        }, (message) => about.replaceChildren(this.#failure(message, () => {
          about.replaceChildren(this.#waiting(T`正在写介绍`));
          run();
        })));
        run();
      };
      // 先查到摘要再写介绍，介绍才有依据
      load(ref, this.paper.paper).then(write);
    }

    /** 标题、作者、单位、发表处和一排链接。返回放标签的地方 */
    #meta(box, links, ref) {
      const d = describe(ref);
      const long = (list, n) => {
        if (list.length <= n) return el('span', '', list.join(T('、')));
        const more = Object.assign(el('button', 'more', T`等 ${list.length} 个`), { onclick: () => more.parentNode.replaceChildren(list.join(T('、'))) });
        return el('span', '', list.slice(0, n).join(T('、')), ' ', more);
      };
      const tags = el('div', 'tags');
      const cited = d.citations ? Object.assign(el('span', 'whole', T`被引 ${d.citations.toLocaleString()} 次`), { title: d.source }) : '';
      const facts = [d.venue, d.year, cited].filter(Boolean).flatMap((x, i) => (i ? [' · ', x] : [x]));
      box.replaceChildren(...[
        el('h2', '', d.title),
        d.authors.length ? el('div', 'by', this.#people(d.authors, d.authorCount, ref)) : d.authorText && el('div', 'by', d.authorText),
        el('div', 'at', d.institutions.length ? long(d.institutions, 4) : ref.state === 'found' ? T`论文库里没有记录单位` : lookupNote(ref)),
        facts.length && el('div', 'at', ...facts),
        tags,
      ].filter(Boolean));
      const go = (icon, text, href, title = href) => {
        const a = Object.assign(link('', href), { title });
        a.append(PT.icon(icon, 13), text);
        return a;
      };
      const list = [];
      if (d.doi && !/arxiv/i.test(d.doi)) list.push(go('globe', T`主页`, `https://doi.org/${d.doi}`));
      else if (d.arxiv) list.push(go('globe', 'arXiv', `https://arxiv.org/abs/${d.arxiv}`));
      if (d.arxiv) list.push(go('doc', 'PDF', `https://arxiv.org/pdf/${d.arxiv}`));
      else if (/^https?:/.test(d.pdf)) list.push(go('doc', 'PDF', d.pdf));
      if (!list.length && /^https?:/.test(ref.url)) list.push(go('globe', T`打开链接`, ref.url));
      list.push(go('find', 'Scholar', `https://scholar.google.com/scholar?q=${encodeURIComponent(d.title.slice(0, 200))}`, T`在 Google Scholar 搜索`));
      if (this.onJump) list.push(Object.assign(el('button', '', PT.icon('jump', 13), T`参考文献`), { title: T`跳到参考文献`, onclick: () => this.onJump(ref) }));
      links.replaceChildren(...list);
      return tags;
    }

    // ---------- 添加到文献库 ----------

    /** 查这篇在不在文献库里，顺便拿到发表处的标签 */
    async #shelf(box, tags, ref, d) {
      const token = this.current;
      const paper = { title: d.title, doi: d.doi, arxiv: d.arxiv, pdf: d.pdf, url: ref.url || '' };
      const s = await PT.api('refState', { paper, venue: d.venue, year: d.year }).catch(() => null);
      if (this.current !== token) return;
      if (!s) return box.replaceChildren();
      tags.replaceChildren(...s.labels.map((l) => {
        const chip = Object.assign(el('span', 'chip', l.name), { title: l.full });
        Object.assign(chip.style, { background: l.color, color: PT.ink(l.color) });
        return chip;
      }));
      this.#save(box, s, paper, d.abstract);
    }

    /** 没加过：按钮，点开选文件夹；加过了：显示在哪，可以换文件夹、打开 */
    #save(box, s, paper, abstract) {
      const hint = el('p', 'hint');
      const menu = (this.folders = el('div', 'folders'));
      menu.hidden = true;
      const put = async (folder) => {
        menu.hidden = true;
        try {
          if (s.saved) await PT.api('setFolder', { ids: [s.saved.id], folder });
          else await PT.api('addRef', { paper, folder, abstract });
          const next = await PT.api('refState', { paper });
          if (box.isConnected) this.#save(box, next, paper, abstract);
        } catch (e) {
          hint.className = 'hint error';
          hint.textContent = e.message;
        }
      };
      const choice = (f) => {
        const here = s.saved?.folder === f.id;
        const b = Object.assign(el('button', '', PT.icon('shelf', 14), el('span', '', f.name), here ? PT.icon('check', 14) : ''), { type: 'button', onclick: () => (here ? (menu.hidden = true) : put(f.id)) });
        b.style.setProperty('--depth', f.depth);
        if (here) b.setAttribute('aria-current', 'true');
        return b;
      };
      const name = Object.assign(el('input'), { placeholder: T`新建文件夹，按回车放进去`, maxLength: 40 });
      name.setAttribute('aria-label', T`新建文件夹`);
      name.onkeydown = async (e) => {
        e.stopPropagation(); // 网页自己的快捷键不要抢走输入
        if (e.isComposing) return;
        if (e.key === 'Escape') menu.hidden = true;
        if (e.key === 'Enter' && name.value.trim()) put(await PT.api('addFolder', { name: name.value }));
      };
      menu.append(el('p', 'note', s.saved ? T`换到哪个文件夹` : T`放进哪个文件夹（只添加，不翻译）`), el('div', 'list', ...[{ id: '', name: T`未分类`, depth: 0 }, ...s.folders].map(choice)), name);
      const toggle = (b) => Object.assign(b, { type: 'button', onclick: () => {
        menu.hidden = !menu.hidden;
        b.setAttribute('aria-expanded', !menu.hidden);
      } });
      if (s.saved) {
        const where = toggle(el('button', 'where', el('span', '', s.saved.path || T`未分类`), PT.icon('down', 13)));
        where.title = T`在文献库里的位置，点这里换文件夹`;
        const open = Object.assign(el('button', 'go', T`打开`), { type: 'button', title: T`在新标签页打开`, onclick: () => PT.api('openPaper', { id: s.saved.id, newTab: true }) });
        if (!s.saved.done) {
          hint.textContent = {
            pdf: T`还没翻译。打开后点“译文”才开始。`,
            page: T`没有找到公开的 PDF，打开的是论文主页，在那里点插件图标翻译。`,
            search: T`没有查到它的网址，打开时会在 Google Scholar 搜索。`,
          }[s.opens];
        }
        return box.replaceChildren(el('div', 'in', PT.icon('check', 16), where, open), menu, hint);
      }
      const add = toggle(el('button', 'add', PT.icon('plus', 15), s.can ? T`添加到文献库` : T`这条参考文献没有认出标题`));
      add.disabled = !s.can;
      add.setAttribute('aria-haspopup', 'true');
      box.replaceChildren(add, menu, hint);
    }

    // ---------- 作者 ----------

    // 可以点的作者名单，太长时先显示前 6 个
    #people(names, count, ref, limit = 6) {
      const box = el('span');
      const show = (n) => {
        box.replaceChildren(...names.slice(0, n).flatMap((name, i) => [i ? T('、') : '', Object.assign(el('button', 'who', name), { title: T`看这位作者`, onclick: () => this.openAuthor(name, ref) })]).filter(Boolean));
        if (n < names.length) box.append(' ', Object.assign(el('button', 'more', T`等 ${count} 人`), { onclick: () => show(names.length) }));
        else if (count > names.length) box.append(T` 等 ${count} 人`);
      };
      show(limit);
      return box;
    }

    /** ref 是这位作者写的那篇论文，用来认准是哪一位 */
    openAuthor(name, ref, anchor = null) {
      this.#open(T`作者`, anchor);
      this.#stop();
      const token = (this.current = {});
      const back = this.lastRef === ref && ref.raw && this.lastPassage !== undefined ? Object.assign(el('button', 'more back', T`← 回到这篇论文`), { onclick: () => this.openPaper(ref, this.lastPassage, null) }) : '';
      const body = el('div', '', this.#waiting(T`正在查作者信息`));
      this.body.replaceChildren(...[back, el('h2', '', name), body].filter(Boolean));
      const find = (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
      // 查到确切地址就直接给，查不到就给搜索链接，并写明是搜索
      const linksOf = (a) => {
        const at = a.institutions[0]?.replace(/\s*\([^)]*\)$/, '') || '';
        const links = el('div', 'links');
        links.append(a.homepage ? link(T`个人主页`, a.homepage) : link(T`搜索个人主页`, find(`"${a.name}" ${at} homepage`)));
        links.append(a.scholar ? link('Google Scholar', a.scholar) : link(T`在 Google Scholar 搜索`, `https://scholar.google.com/citations?view_op=search_authors&mauthors=${encodeURIComponent(`${a.name} ${at}`.trim())}`));
        links.append(a.dblp ? link('DBLP', a.dblp) : link(T`在 DBLP 搜索`, `https://dblp.org/search?q=${encodeURIComponent(a.name)}`));
        return links;
      };
      const run = () => PT.api('author', { name, ref: { raw: ref.raw || ref.title, title: ref.title, doi: ref.doi, arxiv: ref.arxiv }, paper: this.paper.paper }).then((a) => {
        if (this.current !== token) return;
        const links = linksOf(a);
        if (a.orcid) links.append(link('ORCID', `https://orcid.org/${a.orcid}`));
        if (a.id) links.append(link('OpenAlex', `https://openalex.org/${a.id}`));
        const num = (v, label) => el('div', '', el('b', '', v.toLocaleString()), el('span', '', label));
        const parts = [a.institutions.length ? el('p', '', [...new Set(a.institutions.map((s) => s.replace(/\s*\([^)]*\)$/, '')))].join(T('、'))) : null, links,
          a.id ? el('div', 'stats', num(a.cited, T`总被引`), num(a.h, T`h 指数`), num(a.works, T`论文`)) : null];
        if (a.topics.length) parts.push(el('h3', '', T`研究方向`), el('p', '', a.topics.join(T('、'))));
        if (a.top.length) {
          parts.push(el('h3', '', T`被引最多的论文`), ...a.top.map((w) => el('p', 'work', w.doi ? link(w.title, `https://doi.org/${w.doi}`) : link(w.title, `https://scholar.google.com/scholar?q=${encodeURIComponent(w.title)}`), el('span', 'dim', T` ${w.year || ''}，被引 ${w.cited.toLocaleString()} 次`))));
        }
        parts.push(el('p', 'dim note', !a.id ? T`论文库里没有这位作者的记录。` : a.guess ? T`只按姓名搜到的，可能是同名的另一个人。` : T`按这篇论文的作者记录查到，数据来自 OpenAlex。同名作者的论文有时会混在一起。${a.byName ? T`主页和 Google Scholar 是按姓名匹配的，请留意是不是同一个人。` : ''}`));
        body.replaceChildren(...parts.filter(Boolean));
      }, (e) => this.current === token && body.replaceChildren(this.#failure(e.code === 'budget' ? e.message : T`没有查到：${e.message}`, () => {
        body.replaceChildren(this.#waiting(T`正在查作者信息`));
        run();
      }, e.code), linksOf({ name, institutions: [] })));
      run();
    }

    // ---------- 引用浮层 ----------

    /** resolve(target) → { node, refs, passage() } 或 null。悬浮出浮层，点击开边栏。 */
    bindCites(root, resolve) {
      const { signal } = this.abort;
      root.addEventListener('mouseover', (e) => {
        const hit = resolve(e.target);
        if (!hit) return this.#hideSoon();
        clearTimeout(this.hideTimer);
        clearTimeout(this.showTimer);
        // 同一处引用可能折成两行，移过去时浮层不动
        if (!this.card.hidden && this.shownRefs === hit.refs.map((r) => r.id).join()) return;
        this.showTimer = setTimeout(() => this.#show(hit), 130);
      }, { signal });
      root.addEventListener('mouseleave', () => this.#hideSoon(), { signal });
      root.addEventListener('click', (e) => {
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const hit = resolve(e.target);
        if (!hit) return;
        if (!getSelection().isCollapsed) return e.preventDefault(); // 刚刚是在划词，不是点击
        e.preventDefault();
        e.stopPropagation();
        clearTimeout(this.showTimer);
        if (hit.refs.length > 1) this.#show(hit);
        else this.openPaper(hit.refs[0], hit.passage(), hit.node);
      }, { signal, capture: true });
    }

    #hide() {
      clearTimeout(this.showTimer);
      this.card.hidden = true;
      this.shown = null;
    }

    #hideSoon() {
      clearTimeout(this.showTimer);
      clearTimeout(this.hideTimer);
      this.hideTimer = setTimeout(() => this.#hide(), 220);
    }

    #show(hit) {
      if (!hit.node.isConnected) return;
      clearTimeout(this.hideTimer);
      this.shown = hit.node;
      this.shownRefs = hit.refs.map((r) => r.id).join();
      const { refs } = hit;
      if (refs.length === 1) this.#fillOne(refs[0]);
      else {
        this.card.replaceChildren(...refs.map((ref) => {
          const d = describe(ref);
          const who = d.authors[0] || d.authorText.split(/,|\sand\s/)[0];
          return Object.assign(el('button', 'pick', el('span', '', `${ref.label ? `[${ref.label}] ` : ''}${d.title}`), el('span', 'dim', [who, d.venue, d.year].filter(Boolean).join(' · '))), {
            onclick: () => this.openPaper(ref, hit.passage(), hit.node),
          });
        }));
      }
      this.card.hidden = false;
      this.#place(hit.node);
      if (refs.length === 1 && !refs[0].state) {
        load(refs[0], this.paper.paper).then(() => {
          if (this.shown !== hit.node || this.card.hidden) return;
          this.#fillOne(refs[0]);
          this.#place(hit.node);
        });
      }
    }

    #fillOne(ref) {
      const d = describe(ref);
      const rows = el('dl');
      const row = (name, value) => value && rows.append(el('dt', '', name), el('dd', '', value));
      row(T`作者`, d.authors.length ? some(d.authors, 4, T`人`, d.authorCount) : d.authorText.length > 110 ? `${d.authorText.slice(0, 110)}…` : d.authorText);
      row(T`机构`, d.institutions.length ? some(d.institutions, 4, T`个机构`) : el('span', `dim${ref.state ? '' : ' wait'}`, ref.state === 'found' ? T`论文库里没有记录` : lookupNote(ref)));
      row(T`发表`, [d.venue, d.year].filter(Boolean).join('，'));
      row(T`被引`, d.citations ? T`${d.citations.toLocaleString()} 次` : '');
      this.card.replaceChildren(el('div', 'title', d.title), rows, el('div', 'dim tip', T`点击引用，在右侧看这篇论文的介绍`));
    }

    #place(node) {
      // 折行的引用取第一个片段，浮层才会贴着它
      const r = node.getClientRects()[0] || node.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = this.card;
      const right = innerWidth - (this.isOpen ? PT.SIDE_WIDTH : 0) - 8;
      const below = r.bottom + 6 + h < innerHeight - 8 || r.top < h + 14;
      Object.assign(this.card.style, {
        left: `${Math.max(8, Math.min(r.left - 12, right - w))}px`,
        top: `${below ? Math.min(r.bottom + 6, innerHeight - h - 8) : r.top - h - 6}px`,
      });
    }
  };

  // ---------- 划词 ----------

  const CJK = /[\u2e80-\u303f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]/;
  // 选区里的换行：中文之间直接接上，英文之间补空格
  PT.joinLines = (s) => s.replace(/\s*\n\s*/g, (m, i, all) => (CJK.test(all[i - 1] || '') && CJK.test(all[i + m.length] || '') ? '' : ' ')).replace(/\s+/g, ' ').trim();

  /**
   * 松开鼠标时，如果选中了文字就调用 onSelect(selection, event)。
   * enabled() 为 false 时什么也不做。双击、三击会连续改变选区，所以稍等一下再处理。
   */
  PT.watchSelection = ({ root, enabled, onSelect, signal }) => {
    let timer;
    let last = '';
    // 按下的位置恰好在字的正中间时，Chrome 拖动中的选区会一直是空的，这里按起点和当前位置补上
    let from = null;
    let to = null;
    const caret = (e) => document.caretPositionFromPoint(e.clientX, e.clientY);
    const repair = () => {
      if (!from || !to || Math.hypot(to.x - from.x, to.y - from.y) < 6 || !getSelection().isCollapsed) return;
      const [a, b] = [from.at, to.at];
      if (a && b && (a.offsetNode !== b.offsetNode || a.offset !== b.offset)) getSelection().setBaseAndExtent(a.offsetNode, a.offset, b.offsetNode, b.offset);
    };
    root.addEventListener('mousedown', (e) => {
      clearTimeout(timer);
      to = null;
      from = e.button || !enabled() || e.detail > 1 ? null : { x: e.clientX, y: e.clientY, at: caret(e) };
    }, { signal });
    root.addEventListener('mousemove', (e) => {
      if (!from || !(e.buttons & 1)) return;
      to = { x: e.clientX, y: e.clientY, at: caret(e) };
      setTimeout(repair); // 从链接上开始拖时浏览器不会自己开始选
    }, { signal });
    document.addEventListener('selectionchange', repair, { signal });
    root.addEventListener('mouseup', (e) => {
      clearTimeout(timer);
      repair();
      from = null;
      if (e.button || !enabled() || e.target.closest?.('input, textarea, select, button, [contenteditable="true"], paper-translator-side, paper-translator-library, paper-translator-panel')) return;
      timer = setTimeout(() => {
        const sel = getSelection();
        const text = sel.isCollapsed ? '' : sel.toString().trim();
        // 单独点一下会让旧选区短暂留着，不要重复解释
        if (!text) return void (last = '');
        if (text === last || !/[\p{L}\d]/u.test(text)) return;
        last = text;
        onSelect(sel, e);
      }, 320);
    }, { signal });
  };
})();
