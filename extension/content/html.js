// 网页论文：找出正文段落，把译文原位换进去。公式、引用、脚注等节点原样搬到译文里。
(() => {
  if (globalThis.__paperTranslator) return;
  const PT = globalThis.PT;
  if (!PT.modelMenu || !PT.openLabels || !PT.findOpen || !PT.sameLabel) {
    // 插件文件更新了，但后台还是旧版，注入的文件不全
    const box = Object.assign(document.createElement('div'), { textContent: T('插件更新过，请在 chrome://extensions 里重新加载它，再刷新这个页面') });
    box.setAttribute('role', 'alert');
    box.style.cssText = 'all:initial;position:fixed;top:16px;left:50%;transform:translateX(-50%);max-width:460px;box-sizing:border-box;padding:14px 18px;border-radius:10px;background:#0b1020;color:#fff;font:14px/1.6 -apple-system,"PingFang SC",sans-serif;box-shadow:0 8px 30px rgb(0 0 0/.3);z-index:2147483647';
    document.documentElement.append(box);
    setTimeout(() => box.remove(), 9000);
    return;
  }

  // 整块跳过：代码、参考文献、作者名单、导航等。
  const SKIP = [
    'script', 'style', 'noscript', 'template', 'pre', 'textarea', 'select', 'iframe', 'object', 'embed', 'video', 'audio', 'canvas',
    'dialog', 'form', '[hidden]', '[aria-hidden="true"]', 'paper-translator-panel', 'paper-translator-side', '.notranslate', '[translate="no"]',
    '.ltx_bibliography', '.ltx_authors', '.ltx_dates', '.ltx_listing', '.ltx_equation', '.ltx_equationgroup', '.ltx_page_footer',
    '[role="doc-bibliography"]', '#references', '.references', '.ref-list', '.c-article-references', '.reference-list',
  ].join(',');
  const SKIP_GENERIC = 'nav, header, footer, aside, [role="navigation"], [role="banner"], [role="contentinfo"]';

  // 句子里不翻译、整体搬运的节点。
  const ATOM = [
    'math', 'svg', 'img', 'picture', 'br', 'wbr', 'button', 'input', 'object', 'code', 'kbd', 'samp', 'cite', 'canvas', 'script', 'style',
    '.ltx_Math', '.ltx_note', '.ltx_font_typewriter', '.MathJax', '.MathJax_Preview', 'mjx-container', '.katex', '.math', 'a[href^="#bib"]',
  ].join(',');

  const LETTERS = /\p{L}/gu;
  const count = (s, re) => (s.match(re) || []).length;
  const isElement = (n) => n.nodeType === Node.ELEMENT_NODE;
  const isText = (n) => n.nodeType === Node.TEXT_NODE;
  const isUrl = (s) => /^\s*(https?:\/\/|www\.)\S+\s*$/i.test(s);

  // ---------- 收集段落 ----------

  const segments = [];

  // 有的站点把段落设成 inline 来排版（例如列表符号后面的正文），仍然按独立段落处理。
  const BLOCK_TAGS = /^(P|DIV|LI|UL|OL|DL|DT|DD|TABLE|H[1-6]|SECTION|ARTICLE|FIGURE|FIGCAPTION|BLOCKQUOTE|DETAILS|SUMMARY)$/;

  function isInline(el) {
    if (el.matches(ATOM)) return true;
    if (BLOCK_TAGS.test(el.tagName)) return false;
    const d = getComputedStyle(el).display;
    if (d === 'none') return true;
    if (!d.startsWith('inline') && d !== 'contents' && d !== 'ruby') return false;
    for (const child of el.children) if (!isInline(child)) return false;
    return true;
  }

  const source = PT.sourceOf(location.href, document.body.textContent.slice(0, 20000)); // 这个来源哪些话不用翻译
  function worthTranslating(text, parent) {
    const plain = PT.plainText(text);
    if (count(plain, LETTERS) < 3 || isUrl(plain) || source.drop(plain)) return false;
    // 表格里大多是型号和数字，只翻译成句的说明。
    if (parent.closest('td, th') && count(plain, /\b[a-z]{3,}\b/g) < 4) return false;
    return true;
  }

  function serialize(nodes) {
    const atoms = [];
    const groups = [];
    const walk = (node) => {
      if (isText(node)) return node.data.replace(/\s+/g, ' ');
      if (!isElement(node)) return '';
      const text = node.textContent;
      if (node.matches(ATOM) || !/\p{L}/u.test(text) || isUrl(text)) {
        atoms.push(node);
        return `<x${atoms.length}/>`;
      }
      groups.push(node);
      const id = groups.length;
      return `<g${id}>${[...node.childNodes].map(walk).join('')}</g${id}>`;
    };
    const text = nodes.map(walk).join('').replace(/\s+/g, ' ').trim();
    return { text, atoms, groups };
  }

  function addRun(parent, nodes) {
    // 只有一层包裹时直接翻译里面的内容，少用占位符。
    for (;;) {
      const solid = nodes.filter((n) => !(isText(n) && !n.data.trim()) && n.nodeType !== Node.COMMENT_NODE);
      if (solid.length === 1 && isElement(solid[0]) && !solid[0].matches(ATOM) && solid[0].childNodes.length) {
        parent = solid[0];
        nodes = [...parent.childNodes];
      } else break;
    }
    const { text, atoms, groups } = serialize(nodes);
    for (const atom of atoms) collectNotes(atom);
    if (!worthTranslating(text, parent)) return;
    segments.push({ id: segments.length + 1, text, atoms, groups, parent, nodes });
  }

  // 脚注正文藏在句子中间，单独作为一段。
  function collectNotes(atom) {
    if (!atom.matches('.ltx_note')) return;
    const body = atom.querySelector('.ltx_note_content');
    if (body) collect(body);
  }

  function collect(el) {
    let run = [];
    const flush = () => {
      if (run.length) addRun(el, run);
      run = [];
    };
    for (const child of [...el.childNodes]) {
      if (isText(child)) run.push(child);
      else if (isElement(child)) {
        if (child.matches(SKIP) && !child.matches(ATOM)) flush();
        else if (isInline(child)) run.push(child);
        else {
          flush();
          // 目录里折叠的子条目也要翻译，展开时才不会露出原文。
          if (getComputedStyle(child).display !== 'none' || child.closest('nav.ltx_TOC')) collect(child);
        }
      }
    }
    flush();
  }

  let content = null; // 正文容器

  function collectPage() {
    const latexml = document.querySelector('article.ltx_document, .ltx_page_content');
    content = latexml;
    if (latexml) {
      collect(latexml);
      document.querySelectorAll('nav.ltx_TOC').forEach((nav) => !latexml.contains(nav) && collect(nav));
      return;
    }
    // 其他站点：优先取正文容器，找不到再用整个页面，并去掉导航页眉页脚。
    const mains = [...document.querySelectorAll('article, main, [role="main"]')];
    const biggest = mains.sort((a, b) => b.textContent.length - a.textContent.length)[0];
    const root = biggest && biggest.textContent.length > document.body.textContent.length * 0.3 ? biggest : document.body;
    content = root === document.body ? null : root;
    collect(root);
    for (let i = segments.length - 1; i >= 0; i--) {
      const outer = segments[i].parent.closest(SKIP_GENERIC);
      if (outer && root.contains(outer) && !outer.closest('article header')) segments.splice(i, 1);
    }
    segments.forEach((s, i) => (s.id = i + 1));
  }

  // ---------- 换入译文 ----------
  // 段落两端各放一个注释节点当边界，中间的内容在原文和译文之间整体替换。
  // 公式、脚注等节点只有一份，切换时搬到对应位置，所以脚注里嵌套的段落也不会乱。

  function build(seg, translation) {
    const frag = document.createDocumentFragment();
    const stack = [{ id: 0, node: frag }];
    seg.homes = new Map(); // atom → { original, translated } 两处的位置标记
    for (const t of PT.parseTokens(translation)) {
      const top = stack.at(-1).node;
      if (t.text) top.append(t.text);
      else if (t.x) {
        const atom = seg.atoms[t.x - 1];
        if (!atom) continue;
        if (seg.homes.has(atom)) top.append(atom.cloneNode(true));
        else {
          const home = { original: document.createComment(''), translated: document.createComment('') };
          seg.homes.set(atom, home);
          atom.before(home.original);
          top.append(home.translated);
        }
      } else if (t.open) {
        const src = seg.groups[t.open - 1];
        if (!src) continue;
        const el = src.cloneNode(false);
        top.append(el);
        stack.push({ id: t.open, node: el });
      } else if (t.close) {
        const at = stack.findLastIndex((e) => e.id === t.close);
        if (at > 0) stack.length = at;
      }
    }
    seg.start = document.createComment('');
    seg.end = document.createComment('');
    seg.nodes[0].before(seg.start);
    seg.nodes.at(-1).after(seg.end);
    seg.hidden = frag; // 当前没有显示的那一份
    seg.showing = 'original';
  }

  function show(seg, view) {
    if (!seg.hidden || seg.showing === view) return;
    const incoming = seg.hidden;
    for (const [atom, home] of seg.homes) home[view].after(atom);
    const range = document.createRange();
    range.setStartAfter(seg.start);
    range.setEndBefore(seg.end);
    seg.hidden = range.extractContents();
    seg.end.before(incoming);
    seg.showing = view;
  }

  // ---------- 引用 ----------

  const BIB = '.ltx_bibliography, [role="doc-bibliography"], #references, #bibliography, .references, .ref-list, .c-article-references, .reference-list, .bibliography';
  const textOf = (el) => el?.textContent.replace(/\s+/g, ' ').trim() || '';
  const refs = [];

  function readRef(entry, anchor) {
    const all = (sel) => [...entry.querySelectorAll(sel)].map(textOf).filter(Boolean).join(', ');
    const copy = entry.cloneNode(true);
    copy.querySelectorAll('.ltx_bib_cited, .ltx_tag, button, script, style, .c-article-references__links, .annotation, annotation').forEach((n) => n.remove());
    const ref = PT.parseReference(textOf(copy).replace(/^\[?\d{1,3}[\].]\s*/, ''));
    // LaTeX 的 \newblock 已经把作者、标题、出处分好了
    const blocks = [...copy.querySelectorAll('.ltx_bibblock')].map(textOf).filter((s) => s && !/^External Links/.test(s));
    if (blocks.length >= 3) Object.assign(ref, { authors: blocks[0].replace(/[\s.]*\(?((19|20)\d{2}[a-z]?)?\)?[\s.]*$/, ''), title: blocks[1].replace(/[\s.,]+$/, ''), venue: blocks.slice(2).join(' ').replace(/^In:?\s+/, '') });
    const hrefs = [...entry.querySelectorAll('a[href]')].map((a) => a.href).join(' ');
    const tag = (textOf(entry.querySelector('.ltx_tag')) || textOf(anchor)).replace(/^[[(]+|[\]).]+$/g, '');
    return {
      ...ref,
      // LaTeXML 用 BibTeX 数据生成的条目自带结构
      title: all('.ltx_bib_title') || ref.title,
      authors: all('.ltx_bib_author') || ref.authors,
      venue: all('.ltx_bib_inbook, .ltx_bib_journal') || ref.venue,
      year: all('.ltx_bib_year').match(/\d{4}/)?.[0] || ref.year,
      doi: ref.doi || decodeURIComponent(hrefs.match(/doi\.org\/(10\.[^\s?#]+)/)?.[1] || ''),
      arxiv: ref.arxiv || hrefs.match(/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})/)?.[1] || '',
      label: /^\d{1,3}$|^\p{Lu}[\p{L}+]*\d{2}[a-z]?$/u.test(tag) ? tag : '',
      id: refs.length,
      entry,
    };
  }

  // 给正文里指向参考文献的链接加上标记
  function markCites() {
    const byEntry = new Map();
    const here = location.href.split('#')[0];
    for (const a of document.querySelectorAll('a[href*="#"]')) {
      if (!a.getAttribute('href').startsWith('#') && a.href.split('#')[0] !== here) continue;
      if (a.closest(BIB) || !textOf(a)) continue;
      let target;
      try {
        target = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      } catch {
        continue;
      }
      if (!target || /^H\d$/.test(target.tagName) || target.matches(BIB)) continue;
      const item = target.closest('li, .ltx_bibitem, [role="listitem"], [role="doc-biblioentry"], dd, tr') || target;
      const bib = item.closest(BIB);
      if (!(bib && bib !== item) && !(item.tagName === 'LI' && /^(bib|ref|cite|cr|b|r)[-_.\w]*\d+$/i.test(target.id))) continue;
      if (!byEntry.has(item)) {
        const ref = readRef(item, a);
        byEntry.set(item, ref);
        refs.push(ref);
      }
      a.dataset.ptRef = byEntry.get(item).id;
    }
    // “[3–7]”：两端的链接都列出中间的全部文献
    const byLabel = new Map(refs.filter((r) => /^\d+$/.test(r.label)).map((r) => [Number(r.label), r]));
    for (const a of document.querySelectorAll('a[data-pt-ref]')) {
      const b = a.nextElementSibling;
      if (!b?.dataset.ptRef || !/^\s*[–—‑-]\s*$/.test(a.nextSibling?.data || '')) continue;
      const [from, to] = [a, b].map((n) => Number(refs[n.dataset.ptRef.split(' ')[0]].label));
      const ids = [];
      for (let n = from; n && n <= to && ids.length < 30; n++) if (byLabel.has(n)) ids.push(byLabel.get(n).id);
      if (ids.length > 1) a.dataset.ptRef = b.dataset.ptRef = ids.join(' ');
    }
  }

  // ---------- 作者 ----------

  // 不改网页结构，用高亮接口画下划线，点击时再看点中了谁
  let authors = []; // [{ name, range }]
  let people = []; // 论文库给的名单

  function markAuthors(names) {
    const area = '.ltx_authors, [class*="author" i], [id*="author" i], [rel="author"], [itemprop="author"]';
    const find = PT.nameFinder(names);
    const done = new Set();
    for (const box of document.querySelectorAll(area)) {
      if (box.parentElement.closest(area) || box.closest(BIB) || box.localName.startsWith('paper-translator')) continue;
      const nodes = [];
      let text = '';
      const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement.closest('script, style, sup, .ltx_note')) continue;
        nodes.push({ node, at: text.length });
        text += `${node.data} `;
      }
      for (const hit of find(text)) {
        if (done.has(hit.name)) continue;
        const at = (pos) => {
          const n = nodes.findLast((x) => x.at <= pos);
          return [n.node, Math.min(n.node.length, pos - n.at)];
        };
        const range = document.createRange();
        range.setStart(...at(hit.start));
        range.setEnd(...at(hit.end));
        // 网站自己给名字加了链接的就不抢
        if (range.startContainer.parentElement.closest('a[href]:not([href^="#"])')) continue;
        done.add(hit.name);
        authors.push({ name: hit.name, range });
      }
    }
    if (authors.length) CSS.highlights.set('pt-author', new Highlight(...authors.map((a) => a.range)));
  }

  const authorAt = (e) => authors.find(({ range }) => [...range.getClientRects()].some((r) => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom));

  function bindAuthors(ref) {
    const { signal } = side.abort;
    document.addEventListener('mousemove', (e) => document.documentElement.toggleAttribute('data-pt-author', Boolean(authorAt(e))), { signal, passive: true });
    document.addEventListener('click', (e) => {
      const hit = !e.button && getSelection().isCollapsed && authorAt(e);
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      side.openAuthor(hit.name, ref, hit.range);
    }, { signal, capture: true });
    PT.api('authors', { ref }).then((names) => {
      people = names;
      if (side) markAuthors(names);
    }, () => {});
  }

  // ---------- 划词和引用需要的上下文 ----------

  const atomText = (seg) => (i) => {
    const a = seg.atoms[i];
    return a ? (a.matches('math') && a.getAttribute('alttext')) || textOf(a) : '';
  };
  const sourceOf = (seg) => (seg ? PT.fillTokens(seg.text, atomText(seg)).slice(0, 3000) : '');

  function segmentAt(node) {
    let best = null;
    for (const s of segments) if (s.parent.contains(node) && (!best || best.parent.contains(s.parent))) best = s;
    return best;
  }

  function contextOf(node) {
    const seg = segmentAt(node);
    if (!seg) {
      const el = isElement(node) ? node : node.parentElement;
      return { passage: textOf(el.closest('p, li, td, th, figcaption, blockquote, dd, h1, h2, h3, h4') || el).slice(0, 3000) };
    }
    const i = segments.indexOf(seg);
    return {
      passage: sourceOf(seg),
      translation: seg.translation ? PT.fillTokens(seg.translation, atomText(seg)).slice(0, 3000) : '',
      before: sourceOf(segments[i - 1]).slice(-800),
      after: sourceOf(segments[i + 1]).slice(0, 800),
    };
  }

  let side = null;
  let library = null;

  // 网页自己固定在顶部的导航栏、目录会被工具栏挡住，整体往下挪
  const pushed = [];
  function pushDown() {
    const walk = (node, depth) => {
      for (const n of node.children) {
        if (n === content || n.localName.startsWith('paper-translator')) continue;
        const cs = getComputedStyle(n);
        const top = parseFloat(cs.top);
        if (/fixed|sticky/.test(cs.position) && top >= 0 && top < innerHeight / 2 && cs.display !== 'none') {
          pushed.push([n, n.style.getPropertyValue('top'), n.style.getPropertyPriority('top')]);
          n.style.setProperty('top', `${top + PT.BAR_HEIGHT}px`, 'important');
        } else if (depth < 8) walk(n, depth + 1);
      }
    };
    walk(document.body, 0);
  }
  function pullBack() {
    for (const [n, value, priority] of pushed.splice(0)) {
      if (value) n.style.setProperty('top', value, priority);
      else n.style.removeProperty('top');
      if (!n.getAttribute('style')) n.removeAttribute('style');
    }
  }

  // 给左边的文献库和右边的边栏腾地方，并让正在看的那一处留在原来的高度
  function layout(anchor, bar = true) {
    const at = anchor || document.elementFromPoint(innerWidth * 0.45, innerHeight * 0.3);
    const top = at?.getBoundingClientRect().top ?? 0;
    const right = side?.isOpen && innerWidth >= 900 ? PT.SIDE_WIDTH : 0;
    library?.fit(innerWidth - right - PT.LIBRARY_WIDTH >= 900);
    const left = library?.visible && innerWidth >= 900 ? library.width : 0;
    document.documentElement.toggleAttribute('data-pt-bar', bar);
    document.documentElement.toggleAttribute('data-pt-side', right > 0);
    document.documentElement.toggleAttribute('data-pt-library', left > 0);
    // 有的网站（包括 arXiv）正文是固定宽度，不会自己变窄
    if (content) {
      content.style.removeProperty('max-width');
      const box = content.getBoundingClientRect();
      const room = innerWidth - right - 20;
      if (left + right && box.right > room) content.style.setProperty('max-width', `${Math.max(320, room - box.left)}px`, 'important');
    }
    // 停在页面最顶端时就让它留在顶端
    if (anchor || scrollY > 0) scrollBy({ top: (at?.getBoundingClientRect().top ?? 0) - top, behavior: 'instant' });
  }

  function jumpTo(ref) {
    ref.entry.scrollIntoView({ block: 'center' });
    ref.entry.animate?.([{ backgroundColor: 'rgb(255 214 74 / .55)' }, { backgroundColor: 'transparent' }], { duration: 1800 });
  }

  let explainOn = false;

  function startSide(context, config) {
    markCites();
    side = new PT.Side({ top: PT.BAR_HEIGHT, paper: context, onLayout: (_, anchor) => layout(anchor), onJump: jumpTo });
    library = new PT.Library({ top: PT.BAR_HEIGHT, open: config.library, width: config.libraryWidth, url: here, onLayout: () => layout() });
    library.onSpot = jumpToSpot;
    document.addEventListener('mousedown', (e) => e.target !== library?.host && clearSpot(), { signal: side.abort.signal });
    layout();
    addEventListener('resize', () => layout(), { signal: side.abort.signal });
    let nudging;
    addEventListener('scroll', () => {
      nudging ??= setTimeout(() => {
        nudging = null;
        job?.nudge();
      }, 250);
    }, { capture: true, passive: true, signal: side.abort.signal });
    side.bindCites(document, (t) => {
      const node = t.closest?.('a[data-pt-ref]');
      return node && { node, refs: node.dataset.ptRef.split(' ').map((i) => refs[i]), passage: () => contextOf(node).passage };
    });
    const self = { title: context.title, raw: context.title, doi: doiOf(), arxiv: PT.arxivId(here) || metaOf('citation_arxiv_id') };
    bindAuthors(self);
    explainOn = config.explain;
    panel.setExplain(explainOn);
    PT.watchSelection({
      root: document,
      signal: side.abort.signal,
      enabled: () => explainOn,
      onSelect: (sel) => {
        const range = sel.getRangeAt(0);
        const who = PT.whoIs(people, sel.toString());
        if (who) return side.openAuthor(who, self, range); // 划的是作者名：直接查人，不用模型
        side.explain({ selection: PT.joinLines(sel.toString()).slice(0, 3000), ...contextOf(range.startContainer) }, range);
      },
    });
  }

  // ---------- 启动 ----------

  const mode = globalThis.__ptMode || ''; // 见 background.js 的 viewerUrl
  const here = location.href.split('#')[0];
  let viewTranslated = true;
  let job = null;

  const setView = (on) => {
    viewTranslated = on;
    segments.forEach((s) => show(s, on ? 'translated' : 'original'));
    panel.setView(on);
  };
  /** 用户自己切换：还没译过的论文，切到译文就开始翻译 */
  const chooseView = (on) => {
    setView(on);
    if (on && job?.untouched) job.start();
  };
  const markPending = (on) => segments.forEach((s) => {
    if (s.hidden) return;
    if (on) s.parent.dataset.ptState = 'pending';
    else delete s.parent.dataset.ptState;
  });

  const redo = () => {
    close();
    PT.api('restart');
  };
  const models = PT.modelMenu({ onPick: (config) => job.setModel(config), redo: () => job.reused.length > 0, onRedo: redo });
  const more = PT.moreMenu(() => [{ text: T`打开知识库`, run: () => PT.api('openKb') }, { text: T`全部设置`, run: () => PT.api('openOptions') }]);

  const panel = new PT.Panel({
    onView: (on) => chooseView(on),
    onAction: (a) => {
      if (a === 'pause') job.pause();
      else if (a === 'redo') redo();
      else if (job.untouched) chooseView(true);
      else job.start();
    },
    onModel: (anchor) => models.toggle(anchor),
    onMore: (anchor) => more.toggle(anchor),
    onRange: (range) => job && PT.chooseRange(job, range),
    onExplain: () => {
      explainOn = !explainOn;
      panel.setExplain(explainOn);
      PT.api('setExplain', { on: explainOn });
    },
    onClose: close,
  });

  function close() {
    models.close();
    more.close();
    job?.stop();
    setView(false);
    markPending(false);
    clearSpot();
    side?.remove();
    library?.remove();
    library = null;
    pullBack();
    authors = [];
    CSS.highlights.delete('pt-author');
    document.documentElement.removeAttribute('data-pt-author');
    layout(null, false);
    if (content && !content.getAttribute('style')) content.removeAttribute('style');
    document.querySelectorAll('a[data-pt-ref]').forEach((a) => delete a.dataset.ptRef);
    panel.remove();
    chrome.runtime.onMessage.removeListener(onMessage);
    delete globalThis.__paperTranslator;
  }
  const onMessage = (m) => {
    if (m?.type === 'pt-toggle' && job) chooseView(!viewTranslated);
    if (m?.type === 'pt-library') library?.refresh();
  };
  chrome.runtime.onMessage.addListener(onMessage);
  globalThis.__paperTranslator = true;

  function paperContext() {
    const clean = (el) => el?.textContent.replace(/\s+/g, ' ').trim() || '';
    const meta = (n) => document.querySelector(`meta[name="${n}"]`)?.content || '';
    return {
      title: clean(document.querySelector('.ltx_title_document')) || meta('citation_title') || document.title,
      abstract: (clean(document.querySelector('.ltx_abstract .ltx_p')) || clean(document.querySelector('.abstract, #abstract')) || meta('citation_abstract') || meta('description')).slice(0, 2000),
    };
  }

  // 给自动标签用：发表在哪、有没有公开代码和数据集
  function pageSignals() {
    const main = document.querySelector('article, main') || document.body;
    const copy = main.cloneNode(true);
    const links = () => [...copy.querySelectorAll('a[href]')].map((a) => a.href);
    copy.querySelectorAll('.ltx_bibliography, .references, #references, script, style, paper-translator-panel').forEach((n) => n.remove());
    const text = copy.textContent.replace(/\s+/g, ' ');
    const open = PT.findOpen({ text, links: links() });
    // 译文换进去以后就找不到原句了，所以先记住它在哪一段
    for (const label of ['github', 'dataset']) spots[label] = findSpot(main, [open.where[label], label === 'github' ? open.code : typeof open.data === 'string' ? open.data : '']);
    return {
      head: text.slice(0, 9000),
      meta: { venue: metaOf('citation_conference_title', 'citation_journal_title', 'citation_inbook_title'), year: metaOf('citation_publication_date', 'citation_date', 'citation_year') },
      open,
    };
  }

  const spots = {};
  function findSpot(root, candidates) {
    for (const c of candidates) {
      const want = PT.squash(c?.replace(/^https?:\/\//, '')).slice(0, 120);
      if (want.length < 6) continue;
      const holds = (n) => PT.squash(n.textContent).includes(want);
      let hit = [...root.querySelectorAll('p, li, figcaption, dd, td, blockquote, h1, h2, h3, h4, h5, h6, .ltx_p, .ltx_note_content')].filter((n) => !n.closest('.ltx_bibliography, .references, #references') && holds(n)).at(-1);
      hit ||= [...root.querySelectorAll('a[href]')].find((a) => PT.squash(a.href.replace(/^https?:\/\//, '')).includes(want));
      while (hit && !hit.getClientRects().length) hit = hit.parentElement; // 脚注平时是收起的
      if (hit) return hit;
    }
    return null;
  }
  function jumpToSpot(label, url) {
    const node = spots[label]?.isConnected ? spots[label] : findSpot(content || document.body, [url]);
    clearSpot();
    if (!node) return false;
    node.dataset.ptSpot = '';
    node.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return true;
  }
  const clearSpot = () => document.querySelectorAll('[data-pt-spot]').forEach((n) => delete n.dataset.ptSpot);

  const metaOf = (...names) => names.map((n) => document.querySelector(`meta[name="${n}" i]`)?.content).find(Boolean) || '';

  const doiOf = () => metaOf('citation_doi', 'dc.identifier', 'prism.doi').match(/10\.\d{4,9}\/\S+/)?.[0] || '';

  (async () => {
    const context = paperContext();
    panel.setName(context.title);
    collectPage();
    pushDown();
    layout();
    if (!segments.length) return panel.message(T`这个页面没有找到可以翻译的正文`);
    const config = await PT.api('config');
    if (!PT.Side || config.stale || config.build !== globalThis.PT_BUILD) return panel.message(T`插件更新过，请在 chrome://extensions 里重新加载它，再刷新这个页面`);
    startSide(context, config);
    // 离当前屏幕越近越先翻译；目录放到最后。
    const rank = (s) => {
      if (s.parent.closest('nav')) return 1e9;
      const r = s.parent.getBoundingClientRect();
      if (r.bottom < 0) return -r.bottom * 2 + innerHeight;
      return Math.max(0, r.top - innerHeight * 0.5);
    };
    const signals = pageSignals();
    library.signals = { ...signals, doi: doiOf(), arxiv: metaOf('citation_arxiv_id') };
    job = new PT.Job({
      segments,
      context,
      config,
      rank,
      needs: () => (s) => rank(s) <= 2.5 * innerHeight, // 网页没有页：提前译好后面两屏多，差不多就是一页
      mode,
      signals,
      paper: { url: here, title: context.title, doi: doiOf(), arxiv: metaOf('citation_arxiv_id'), format: 'html', refs: refs.map((r) => r.title) },
      onSegment: (seg, text) => {
        seg.translation = text;
        build(seg, text);
        seg.parent.dataset.ptState = 'done';
        if (viewTranslated) show(seg, 'translated');
      },
      onState: (j) => {
        panel.update(j);
        if (j.untouched && viewTranslated) setView(false);
        markPending(j.state === 'running' && !j.resting);
      },
      onSaved: () => {
        side.paper.paper = job.paperId;
        library?.refresh(job.paperId);
        library?.takeSpot(job.paperId);
      },
    });
    job.start();
  })().catch((e) => panel.message(T`启动失败：${e.message}`));
})();
