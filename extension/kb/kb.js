import { listPapers, listFolders, folderTree, readSources } from '../lib/library.js';
import { getSettings } from '../lib/settings.js';
import { relate, related } from './relations.js';
import { Graph } from './graph.js';

const { PT } = globalThis;
const { el } = PT;
const $ = (id) => document.getElementById(id);
const button = (text, onclick, cls = '') => Object.assign(el('button', cls, text), { type: 'button', onclick });

let papers = [];
let folders = [];
let sources = {};
let rel = relate([], {});
let selected = null; // { type: 'paper' | 'concept' | 'ref', id }
let view = 'graph';

const byId = (id) => papers.find((p) => p.id === id);
const placeOf = (p) => (folders.some((f) => f.id === p.folder) ? p.folder : '');
const folderName = (p) => folders.find((f) => f.id === p.folder)?.path || T`未分类`;
const matches = (p) => tree.hit(p);
const narrowed = () => Boolean(tree.filter || tree.picks.length);
const act = { filter: (id) => tree.toggleLabel(id), spot: (...a) => tree.spot(...a) };

// ---------- 数据 ----------

async function load() {
  [papers, folders] = await Promise.all([listPapers(), listFolders().then(folderTree)]);
  Object.assign(tree, { labels: await PT.api('labels'), kinds: (await getSettings()).autoLabels });
  sources = await readSources(papers.map((p) => p.id));
  rel = relate(papers, sources);
  if (selected?.type === 'paper' && !byId(selected.id)) selected = null;
  showBack();
  render();
}

const { libraryWidth } = await getSettings();
document.head.append(el('style', '', PT.LABEL_CSS));
const tree = new PT.Library({
  top: PT.BAR_HEIGHT,
  width: libraryWidth,
  onPick: (p) => select('paper', p.id),
  onFilter: () => {
    if (view === 'graph') graph.match(narrowed() ? new Set(papers.filter(matches).map((p) => p.id)) : null);
    else render();
  },
});

// 阅读页那边译完、归类、改文件夹，这里跟着更新
let timer;
chrome.storage.onChanged.addListener((changes) => {
  if (changes.recent && !changes.library && !changes.labels) tree.refresh();
  if (!changes.library && !changes.folders && !changes.labels && !changes.settings) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    load();
    tree.refresh();
  }, 200);
});

// ---------- 图谱 ----------

const graph = new Graph($('canvas'), {
  onSelect: (n) => (n ? select(n.type, n.id) : select(null)),
  describe: (n) => {
    if (n.type === 'paper') return [n.label, T`${folderName(byId(n.id))} · 和 ${related(n.id, rel).length} 篇有关`];
    if (n.type === 'concept') return [n.label, T`${n.count} 篇论文涉及`];
    return [n.label, T`库里有 ${n.count} 篇引用了它`];
  },
});

let drawn = '';
function drawGraph() {
  const withConcepts = $('with-concepts').checked;
  const withRefs = $('with-refs').checked;
  // 只有一篇涉及的概念连不出关系；论文很少时才画出来，免得图是空的
  const concepts = withConcepts ? rel.concepts.filter((c) => c.by.length > 1 || papers.length <= 4) : [];
  const refs = withRefs ? rel.refs.slice(0, 12) : []; // 太多会盖过论文本身
  const used = [...folders, { id: '', name: folders.length ? T`未分类` : '' }].filter((f) => papers.some((p) => (folders.some((x) => x.id === p.folder) ? p.folder : '') === f.id));
  const groupOf = new Map(papers.map((p) => [p.id, Math.max(0, used.findIndex((f) => f.id === (folders.some((x) => x.id === p.folder) ? p.folder : '')))]));
  const common = (ids) => (ids.every((id) => groupOf.get(id) === groupOf.get(ids[0])) ? groupOf.get(ids[0]) : -1);
  const data = {
    nodes: [
      ...papers.map((p) => ({ id: p.id, type: 'paper', label: PT.paperName(p), group: groupOf.get(p.id) })),
      ...concepts.map((c) => ({ id: c.id, type: 'concept', label: c.name, count: c.by.length, group: common(c.by) })),
      ...refs.map((r) => ({ id: r.id, type: 'ref', label: r.title, count: r.by.length, group: common(r.by) })),
    ],
    links: [
      ...rel.cites.map((c) => ({ ...c, type: 'cite' })),
      ...concepts.flatMap((c) => c.by.map((id) => ({ from: id, to: c.id, type: 'concept' }))),
      ...refs.flatMap((r) => r.by.map((id) => ({ from: id, to: r.id, type: 'ref' }))),
    ],
    groups: used.map((f) => ({ name: f.path ?? f.name })),
  };
  $('graph-note').textContent = papers.length ? T`${papers.length} 篇论文，${rel.cites.length} 处互相引用，${rel.refs.length} 篇被多篇共同引用` : '';
  // 内容没变就不重新排布，免得用户拖好的位置丢了
  const sign = JSON.stringify([data.nodes.map((n) => [n.id, n.label, n.group]), data.links.length, data.groups]);
  if (sign !== drawn) {
    drawn = sign;
    graph.setData(data);
  }
  graph.select(selected?.id || null);
  if (narrowed()) graph.match(new Set(papers.filter(matches).map((p) => p.id)));
}
$('with-concepts').onchange = $('with-refs').onchange = drawGraph;
$('zoom-in').onclick = () => graph.zoom(1.25);
$('zoom-out').onclick = () => graph.zoom(0.8);
$('zoom-fit').onclick = () => graph.fit();
new ResizeObserver(() => view === 'graph' && graph.fit()).observe($('canvas'));

// ---------- 概念索引 ----------

function drawConcepts() {
  const list = rel.concepts.map((c) => ({ ...c, by: c.by.map(byId).filter(matches) })).filter((c) => c.by.length);
  $('concepts').replaceChildren(list.length
    ? el('div', 'index', ...list.map((c) => el('div', 'entry',
      el('h2', '', button(c.name, () => select('concept', c.id)), el('span', '', T`${c.by.length} 篇`)),
      ...c.by.map((p) => button(PT.paperName(p), () => select('paper', p.id), 'plain')))))
    : el('div', 'empty', papers.length ? T`还没有概念。点右上角的“提取概念”，会给每篇论文提取几个。` : T`文献库里还没有论文。`));
}

// ---------- 清单 ----------

const picked = new Set();
let order = ['at', -1];

function drawTable() {
  const value = { title: PT.paperName, folder: folderName, at: (p) => p.at, size: (p) => p.size }[order[0]];
  const list = papers.filter(matches).sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    return order[1] * (typeof x === 'string' ? x.localeCompare(y, 'zh-CN') : x - y);
  });
  for (const id of picked) if (!byId(id)) picked.delete(id);
  if (!list.length) return $('table').replaceChildren(el('div', 'empty', papers.length ? T`没有匹配的论文` : T`文献库里还没有论文。`));
  const redraw = drawTable;
  const check = (checked, onchange, label) => {
    const c = Object.assign(el('input'), { type: 'checkbox', checked, onchange });
    c.setAttribute('aria-label', label);
    return c;
  };
  const all = check(picked.size === list.length, () => {
    if (all.checked) list.forEach((p) => picked.add(p.id));
    else picked.clear();
    redraw();
  }, T`全选`);
  all.indeterminate = picked.size > 0 && picked.size < list.length;
  const move = button(T`移到文件夹…`, async () => {
    const ids = [...picked];
    const to = await PT.pickFolder({ title: T`移到文件夹`, ok: T`移动`, what: ids.length > 1 ? T`${ids.length} 篇论文` : PT.paperName(byId(ids[0])), folders, current: placeOf(byId(ids[0])) });
    if (to) await PT.api('setFolder', { ids, folder: to.id });
  });
  move.disabled = !picked.size;
  const del = button(T`删除`, async () => {
    const ids = [...picked];
    if (!await PT.confirmDelete(ids.length, ids.length === 1 ? PT.paperName(list.find((p) => p.id === ids[0])) : '')) return;
    await PT.api('removePapers', { ids });
    $('status').replaceChildren(T`${ids.length} 篇已移到回收站，在设置里能找到`, ' ', button(T`撤销`, async () => {
      $('status').textContent = '';
      await PT.api('restorePapers', { ids });
    }));
  }, 'danger');
  del.disabled = !picked.size;
  const size = list.filter((p) => picked.has(p.id)).reduce((n, p) => n + p.size, 0);
  const head = (key, text, cls = '') => {
    const b = button(`${text}${order[0] === key ? (order[1] > 0 ? ' ↑' : ' ↓') : ''}`, () => {
      order = [key, order[0] === key ? -order[1] : key === 'at' || key === 'size' ? -1 : 1];
      drawTable();
    });
    const th = el('th', cls, b);
    th.setAttribute('aria-sort', order[0] !== key ? 'none' : order[1] > 0 ? 'ascending' : 'descending');
    return th;
  };
  $('table').replaceChildren(
    el('div', 'bulk', el('span', '', picked.size ? T`选中 ${picked.size} 篇，约 ${PT.formatSize(size)}` : T`${list.length} 篇。选中后可以批量移动或删除`), move, del),
    el('table', '',
      el('thead', '', el('tr', '', el('th', '', all), head('title', T`标题`), el('th', '', T`标签`), head('folder', T`文件夹`), head('at', T`最近打开`, 'num'), head('size', T`大小`, 'num'))),
      el('tbody', '', ...list.map((p) => el('tr', '',
        el('td', '', check(picked.has(p.id), (e) => {
          if (e.target.checked) picked.add(p.id);
          else picked.delete(p.id);
          redraw();
        }, T`选中 ${PT.paperName(p)}`)),
        el('td', '', button(PT.paperName(p), () => select('paper', p.id), 'plain')),
        el('td', 'tags', PT.labelRow(p, tree, act)), el('td', '', folderName(p)), el('td', 'num', PT.formatDay(p.at)), el('td', 'num', PT.formatSize(p.size)))))));
}

// ---------- 详情 ----------

function select(type, id) {
  const resized = Boolean(selected) !== Boolean(type);
  selected = type ? { type, id } : null;
  graph.select(id || null);
  tree.refresh(type === 'paper' ? id : null);
  drawDetail();
  if (view === 'graph' && !resized && type) graph.reveal(id); // 开关详情栏时画布大小会变，由 ResizeObserver 重新缩放
}

const paperRow = (id, why = '') => el('div', 'rel', button(PT.paperName(byId(id)), () => select('paper', id), 'plain'), why ? el('div', 'dim', why) : '');

function drawDetail() {
  const box = $('detail');
  box.hidden = !selected;
  if (!selected) return;
  const close = button('✕', () => select(null));
  close.setAttribute('aria-label', T`关闭详情`);
  const top = (kind) => el('div', 'kind', kind, close);
  if (selected.type === 'concept') {
    const c = rel.concepts.find((x) => x.id === selected.id);
    if (!c) return void (box.hidden = true);
    return box.replaceChildren(top(T`概念`), el('h2', '', c.name), el('h3', '', T`涉及它的论文（${c.by.length}）`), ...c.by.map((id) => paperRow(id)));
  }
  if (selected.type === 'ref') {
    const r = rel.refs.find((x) => x.id === selected.id);
    if (!r) return void (box.hidden = true);
    const search = Object.assign(el('a', '', T`在 Google Scholar 搜索`), { href: `https://scholar.google.com/scholar?q=${encodeURIComponent(r.title)}`, target: '_blank', rel: 'noopener noreferrer' });
    return box.replaceChildren(top(T`共同引用的文献`), el('h2', '', r.title), el('div', 'open', search), el('h3', '', T`库里引用它的论文（${r.by.length}）`), ...r.by.map((id) => paperRow(id)));
  }
  const p = byId(selected.id);
  const open = el('div', 'open', ...[['html', T`打开网页版`], ['pdf', T`打开 PDF`], ['page', T`打开论文主页`]].filter(([k]) => p.formats[k]).map(([k, text]) => button(text, () => PT.api('openPaper', { id: p.id, format: k }))));
  const folder = button('', async () => {
    const to = await PT.pickFolder({ title: T`移到文件夹`, ok: T`移动`, what: PT.paperName(p), folders, current: placeOf(p) });
    if (to && to.id !== placeOf(p)) await PT.api('setFolder', { ids: [p.id], folder: to.id });
  }, 'place');
  folder.append(el('span', '', folderName(p)), PT.icon('down', 13));
  folder.title = T`移到文件夹`;
  const near = related(p.id, rel);
  const notes = Object.assign(el('textarea'), { value: sources[p.id]?.notes || '', placeholder: T`写点笔记，自动保存` });
  notes.setAttribute('aria-label', T`笔记`);
  let saving;
  const save = () => {
    clearTimeout(saving);
    if ((sources[p.id]?.notes || '') === notes.value) return;
    sources[p.id] = { ...sources[p.id], notes: notes.value };
    PT.api('setNotes', { id: p.id, notes: notes.value });
  };
  notes.oninput = () => {
    clearTimeout(saving);
    saving = setTimeout(save, 600);
  };
  notes.onblur = save;
  box.replaceChildren(top(T`论文`), el('h2', '', PT.paperName(p)), PT.labelRow(p, tree, act), open,
    ...(p.gist ? [el('p', '', p.gist)] : []), el('div', 'meta', T`文件夹`, folder),
    ...(p.tags?.length ? [el('h3', '', T`概念`), el('div', 'chips', ...p.tags.map((t) => button(t, () => select('concept', `tag:${t.toLowerCase()}`))))] : []),
    el('h3', '', T`相关论文${near.length ? `（${near.length}）` : ''}`),
    ...(near.length ? near.slice(0, 12).map((r) => paperRow(r.id, r.why.join('；'))) : [el('p', 'dim', T`库里还没有和它有关的论文`)]),
    el('h3', '', T`笔记`), notes);
}

// ---------- 整页 ----------

function render() {
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', b.dataset.view === view);
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== view;
  if (view === 'graph') drawGraph();
  if (view === 'concepts') drawConcepts();
  if (view === 'table') drawTable();
  // 正在写笔记时不要重画详情，免得光标跳走
  if (!$('detail').contains(document.activeElement) || document.activeElement.tagName !== 'TEXTAREA') drawDetail();
  const rest = papers.filter((p) => !p.tags && p.title);
  $('sort').hidden = !rest.length;
  if (!$('sort').disabled) $('sort').textContent = T`提取概念（${rest.length} 篇）`;
  $('sort').onclick = async () => {
    $('sort').disabled = true;
    $('sort').textContent = T`正在提取`;
    $('status').textContent = '';
    try {
      const n = await PT.api('extractConcepts', { ids: rest.map((p) => p.id) });
      $('status').textContent = T`提取了 ${n} 篇`;
    } catch (e) {
      $('status').textContent = T`没有提取成功：${e.message}`;
    }
    $('sort').disabled = false;
    load();
  };
}
for (const b of document.querySelectorAll('.tabs button')) {
  b.onclick = () => {
    view = b.dataset.view;
    render();
  };
}
$('settings').onclick = () => PT.api('openOptions');

async function showBack() {
  const { back } = await chrome.storage.session.get('back');
  const last = [...papers].sort((a, b) => b.at - a.at)[0];
  $('back').hidden = !back && !last;
  $('back').title = back?.title || (last ? PT.paperName(last) : '');
}
$('back').append(PT.icon('back', 15), T`返回论文`);
$('back').onclick = () => PT.api('backToPaper');
chrome.storage.session.onChanged.addListener((c) => c.back && showBack());
PT.api('config').then((c) => PT.warnStale(c, $('update')), () => {});

// 备份状态；打开知识库时顺便同步一次，把别的电脑上新译的读进来
async function showBackup(state) {
  const s = state === undefined ? await PT.api('cloud').catch(() => null) : state;
  $('backup').textContent = !s ? T`还没有备份` : s.error ? T`备份出错` : s.busy ? T`正在同步` : T`已备份 ${s.last ? new Date(s.last).toLocaleTimeString(T.locale(), { hour: '2-digit', minute: '2-digit' }) : ''}`;
  $('backup').title = s?.error || (s ? s.name : T`译文只存在这台电脑的 Chrome 里，点这里设置云盘备份`);
  $('backup').classList.toggle('danger', Boolean(s?.error));
  return s;
}
$('backup').onclick = () => PT.api('openOptions', { section: 'data' });
chrome.storage.local.onChanged.addListener((c) => c.cloud && showBackup());
showBackup().then((s) => s && PT.api('cloudSync').catch(() => {}).then(() => showBackup()));

// 在不像论文的网页上点图标会来到这里。万一认错了，给一个翻译那个网页的入口
async function showFrom() {
  const { from } = await chrome.storage.session.get('from');
  $('from').hidden = !from || Date.now() - from.at > 60000;
  if ($('from').hidden) return;
  const name = from.title.length > 40 ? `${from.title.slice(0, 40)}…` : from.title; // 太长会把后半句挤掉
  $('from-text').textContent = from.abstract ? T`这是摘要页。打开论文的 PDF 或 HTML 全文，再点图标就会翻译。` : T`“${name}”不像论文，所以打开了知识库。`;
  $('from-go').onclick = () => PT.api('translateTab', { id: from.id });
}
$('from-close').onclick = () => {
  $('from').hidden = true;
  chrome.storage.session.remove('from');
};
chrome.storage.session.onChanged.addListener((c) => c.from?.newValue && showFrom());
showFrom();
load();
