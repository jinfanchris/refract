// 知识库：左边选文件夹，中间是这个文件夹里的论文，右边是选中那篇的详情。
// “引用脉络”和“值得补充”看的也是左边选中的文件夹。
import { readSources, readTitles } from '../lib/library.js';
import { getSettings } from '../lib/settings.js';
import { relate } from './relations.js';
import { drawPapers } from './papers.js';
import { drawLineage } from './lineage.js';
import { drawMissing } from './missing.js';
import { drawDetail } from './detail.js';

const { PT } = globalThis;
const { el } = PT;
const $ = (id) => document.getElementById(id);
export const button = (text, onclick, cls = '') => Object.assign(el('button', cls, text), { type: 'button', onclick });

// 上次停在哪个文件夹、哪一页、怎么排序，这台电脑上记着
const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem('kb')) || {};
  } catch {
    return {};
  }
})();

export const state = {
  view: ['papers', 'lineage', 'missing'].includes(saved.view) ? saved.view : 'papers',
  order: saved.order || ['at', -1],
  picked: new Set(), // 清单里选中的
  shown: null, // 详情里的：{ type: 'paper' | 'ref', id }
  sources: {},
  rel: relate([], {}),
  fill: null, // 正在补参考文献：{ left, failed }
  how: saved.how ?? true, // “引用关系怎么来的”展开着没有
};
const remember = () => localStorage.setItem('kb', JSON.stringify({ view: state.view, order: state.order, place: tree.place, how: state.how }));

const { kbWidth } = await getSettings();
document.head.append(el('style', '', PT.LABEL_CSS));
export const tree = new PT.Library({ top: PT.BAR_HEIGHT, width: kbWidth, place: saved.place ?? '*', onPlace: () => refresh() });
if (tree.place === 'recent') tree.view = 'recent';

export const paperOf = (id) => tree.papers.find((p) => p.id === id) || tree.recent.find((p) => p.id === id);
export const act = { filter: (id) => tree.toggleLabel(id), spot: (...a) => tree.spot(...a) };

// ---------- 数据 ----------

let loaded = ''; // 摘要、参考文献、笔记是另外存的，论文有增减时才重新读
let place = tree.place;
/** 左栏取到新数据、换了文件夹、筛选有变化，都会走到这里 */
async function refresh() {
  const pool = [...tree.papers, ...(tree.place === 'recent' ? tree.listed.filter((p) => !p.kept) : [])];
  const sign = pool.map((p) => `${p.id} ${p.mod || 0}`).join('|');
  if (sign !== loaded) {
    loaded = sign;
    const [sources, titles] = [await readSources(pool.map((p) => p.id)), await readTitles()];
    if (sign !== loaded) return;
    state.sources = { ...sources, ...(writing() ? { [state.shown.id]: state.sources[state.shown.id] } : {}) };
    state.rel = relate(pool, state.sources, titles);
  }
  if (place !== tree.place) {
    place = tree.place;
    state.picked.clear();
    $('papers').scrollTop = $('lineage').scrollTop = $('missing').scrollTop = 0;
  }
  if (state.shown?.type === 'paper' && !paperOf(state.shown.id)) state.shown = null;
  for (const id of state.picked) if (!paperOf(id)) state.picked.delete(id);
  render();
  showBack();
}

let timer;
chrome.storage.onChanged.addListener((changes) => {
  if (changes.titles) loaded = ''; // 参考文献的标题查到了，关系要重新算
  if (!['library', 'recent', 'folders', 'labels', 'settings', 'titles'].some((k) => changes[k])) return;
  clearTimeout(timer);
  timer = setTimeout(() => tree.refresh(), 200);
});

/** 选中的文件夹里、符合搜索和筛选的论文 */
export const listed = () => tree.inPlace.filter((p) => tree.hit(p));

// ---------- 选中 ----------

const writing = () => state.shown?.type === 'paper' && document.activeElement?.tagName === 'TEXTAREA' && $('detail').contains(document.activeElement);

/** 在详情里显示一篇论文，或者一条还没收的文献 */
export function show(type, id) {
  state.shown = type ? { type, id } : null;
  if (type === 'paper') state.picked = new Set([id]);
  if (!type) state.picked.clear();
  render(true);
}

/** 只改选中的行，详情跟着最后点的那篇 */
export function pick(ids, last) {
  state.picked = new Set(ids);
  if (last) state.shown = { type: 'paper', id: last };
  render(true);
}

export const openPaper = (p, format = PT.latestFormat(p)) => PT.api('openPaper', { id: p.id, format }).catch((e) => tree.say(e.message));

// ---------- 整页 ----------

$('funnel').append(PT.icon('filter'));
$('funnel').onclick = () => tree.openFilter($('funnel'));
$('find').oninput = () => tree.find($('find').value);
/** 点了详情里的概念：按它搜索 */
export function search(text) {
  $('find').value = text;
  if (state.view === 'missing') state.view = 'papers';
  tree.find(text);
}

export const redraw = () => render();

function render(moved = false) {
  remember();
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', b.dataset.view === state.view);
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== state.view;
  const list = listed();
  const all = tree.inPlace;
  const name = { '*': T`全部论文`, recent: T`浏览记录`, '': T`未分类` }[tree.place] ?? (tree.folders.find((f) => f.id === tree.place)?.path || '');
  $('where').textContent = $('where').title = name;
  $('count').textContent = list.length < all.length ? T`${list.length} / ${all.length} 篇` : T`${all.length} 篇`;
  $('tidy').replaceChildren(tree.place === '' && state.view === 'papers' ? tree.tidyBox() : tree.place === 'recent' ? T`没有添加到文献库的，24 小时后连译文一起删除` : '');
  const labelled = all.some((p) => p.labels?.length);
  $('funnel').hidden = !labelled && !tree.picks.length;
  $('funnel').classList.toggle('has', tree.picks.length > 0);
  $('find').hidden = $('funnel').hidden = state.view === 'missing' || (!all.length && !tree.filter && !tree.picks.length);
  $('picks').hidden = !tree.picks.length || state.view === 'missing';
  $('picks').replaceChildren(...tree.picks.map((id) => {
    const l = tree.labels.find((x) => x.id === id);
    const b = button(`${l.name}  ✕`, () => tree.toggleLabel(id), 'chip');
    Object.assign(b.style, { background: l.color, color: PT.ink(l.color) });
    b.setAttribute('aria-label', T`取消筛选 ${l.name}`);
    return b;
  }), button(T`全部清除`, () => tree.clearFilter(), 'link'));
  drawBulk(list);
  if (state.view === 'papers') drawPapers($('papers'), list, moved);
  if (state.view === 'lineage') drawLineage($('lineage'), list);
  if (state.view === 'missing') drawMissing($('missing'), all);
  // 正在写笔记时不要重画详情，免得光标跳走
  if (moved || !writing()) drawDetail($('detail'));
}

/** 选中两篇以上时，顶上换成批量操作 */
function drawBulk(list) {
  const chosen = list.filter((p) => state.picked.has(p.id));
  const many = state.view === 'papers' && chosen.length > 1;
  $('bulk').hidden = !many;
  $('bar').hidden = many;
  if (!many) return;
  const recent = tree.place === 'recent';
  const bare = chosen.filter((p) => !p.tags);
  const wait = button(T`概括`, async () => {
    wait.disabled = true;
    await extract(bare.map((p) => p.id));
  });
  wait.title = T`用一次模型，给每篇写一句话概括，再列几个概念`;
  $('bulk').replaceChildren(
    el('span', 'chosen', T`选中 ${chosen.length} 篇，约 ${PT.formatSize(chosen.reduce((n, p) => n + p.size, 0))}`),
    button(T`复制 BibTeX`, () => tree.copyBibtex(chosen)),
    ...(recent ? [] : [bare.length ? wait : '', button(T`移到文件夹`, () => tree.move(chosen)), button(T`删除`, () => tree.removePapers(chosen), 'danger')]).filter(Boolean),
    button(T`取消选择`, () => pick([])));
}

/** 一句话概括和概念，用一次模型 */
export async function extract(ids) {
  tree.say(T`正在概括`, null, 120000);
  try {
    const n = await PT.api('extractConcepts', { ids });
    tree.say(T`概括了 ${n} 篇`);
  } catch (e) {
    tree.say(T`没有概括成功：${e.message}`, null, 8000);
  }
  await tree.refresh();
}

// 窗口、左栏、详情改变宽度后，标签放得下几个要重新算
let wide = 0;
new ResizeObserver(([e]) => {
  if (state.view === 'papers' && wide && wide !== e.contentRect.width) render();
  wide = e.contentRect.width;
}).observe(document.querySelector('main'));

for (const b of document.querySelectorAll('.tabs button')) {
  b.onclick = () => {
    state.view = b.dataset.view;
    if (state.view === 'missing' ? state.shown?.type === 'paper' : state.shown?.type === 'ref') state.shown = null;
    render(true);
  };
}
document.addEventListener('keydown', (e) => {
  const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f' && !$('find').hidden) {
    e.preventDefault();
    $('find').select();
  } else if (!typing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && state.view === 'papers') {
    e.preventDefault();
    pick(listed().map((p) => p.id));
  } else if (!typing && e.key === 'Escape' && state.picked.size) pick([]);
});
$('settings').onclick = () => PT.api('openOptions');

async function showBack() {
  const { back } = await chrome.storage.session.get('back');
  const last = [...tree.papers].sort((a, b) => b.at - a.at)[0];
  $('back').hidden = !back && !last;
  $('back').title = back?.title || (last ? PT.paperName(last) : '');
}
$('back').append(PT.icon('back', 15), el('span', '', T`返回论文`));
$('back').setAttribute('aria-label', T`返回论文`);
$('back').onclick = () => PT.api('backToPaper');
chrome.storage.session.onChanged.addListener((c) => c.back && showBack());
PT.api('config').then((c) => PT.warnStale(c, $('update')), () => {});

// 备份状态；打开知识库时顺便同步一次，把别的电脑上新译的读进来
async function showBackup(got) {
  const s = got === undefined ? await PT.api('cloud').catch(() => null) : got;
  $('backup').textContent = !s ? T`还没有备份` : s.error ? T`备份出错` : s.busy ? T`正在同步` : T`已备份 ${s.last ? new Date(s.last).toLocaleTimeString(T.locale(), { hour: '2-digit', minute: '2-digit' }) : ''}`;
  $('backup').title = s?.error || (s ? s.name : T`译文只存在这台电脑的 Chrome 里，点这里设置云盘备份`);
  $('backup').classList.toggle('danger', Boolean(s?.error));
  return s;
}
$('backup').onclick = () => PT.api('openOptions', { section: 'data' });
chrome.storage.local.onChanged.addListener((c) => c.cloud && showBackup());
showBackup().then((s) => s && PT.api('cloudSync').catch(() => {}).then(() => showBackup()));
// 在后台补作者、重查到期的发表信息，一次十来篇；页面开着就接着补
(async () => {
  while (await PT.api('tidyUp').catch(() => 0) && !document.hidden);
})();

// 还没打开过的论文，参考文献到公开论文库里补，见 background.js 的 fillRefs。页面开着就一步步做
let busy = false;
async function fill() {
  if (busy) return;
  busy = true;
  do {
    state.fill = await PT.api('fillRefs').catch(() => ({ left: 0, failed: true }));
    if (state.view !== 'papers') render();
  } while (state.fill?.left && !document.hidden);
  busy = false;
}
fill();
document.addEventListener('visibilitychange', () => !document.hidden && state.fill?.left && fill());
let later;
chrome.storage.onChanged.addListener((c) => {
  // 页面开着时又加进来新的论文
  if (!c.library || Object.keys(c.library.newValue || {}).length <= Object.keys(c.library.oldValue || {}).length) return;
  clearTimeout(later);
  later = setTimeout(fill, 1500);
});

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

