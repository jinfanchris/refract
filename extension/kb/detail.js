// 右边的详情：一篇论文，或者一条还没收的文献。
import { refCount } from '../lib/library.js';
import { related } from './relations.js';
import { state, tree, act, button, show, openPaper, paperOf, search, extract } from './kb.js';
import { addMissing } from './missing.js';

const { PT } = globalThis;
const { el } = PT;

const head = (text, n) => el('h3', '', text, n === undefined ? '' : el('span', '', ` ${n}`));
const row = (id, why = '') => {
  const p = paperOf(id);
  const b = button('', () => show('paper', id), 'rel');
  b.append(el('span', '', PT.paperName(p)), el('em', '', why || [PT.byline(p), PT.yearOf(p)].filter(Boolean).join(' · ')));
  b.title = PT.paperName(p);
  return b;
};
/** 先列几条，其余点一下再展开 */
const rows = (list, few = 5) => {
  const box = el('div', '', ...list.slice(0, few).map(([id, why]) => row(id, why)));
  if (list.length > few) {
    const more = button(T`显示其余 ${list.length - few} 篇`, () => more.replaceWith(...list.slice(few).map(([id, why]) => row(id, why))), 'link');
    box.append(more);
  }
  return box;
};

function notesOf(p) {
  const old = () => state.sources[p.id]?.notes || '';
  const box = Object.assign(el('textarea'), { value: old(), placeholder: T`写点笔记，自动保存` });
  box.setAttribute('aria-label', T`笔记`);
  let timer;
  const save = () => {
    clearTimeout(timer);
    if (old() === box.value) return;
    state.sources[p.id] = { ...state.sources[p.id], notes: box.value };
    PT.api('setNotes', { id: p.id, notes: box.value });
  };
  box.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(save, 600);
  };
  box.onblur = save;
  return box;
}

export function drawDetail(box) {
  const { shown, rel, sources } = state;
  const r = shown?.type === 'ref' && rel.refs.find((x) => x.id === shown.id);
  const p = shown?.type === 'paper' && paperOf(shown.id);
  const same = box.dataset.id === shown?.id;
  box.hidden = !r && !p;
  box.dataset.id = shown?.id || '';
  if (box.hidden) return;
  const y = same ? box.scrollTop : 0;
  const close = button('✕', () => show(null), 'close');
  close.setAttribute('aria-label', T`关闭详情`);
  if (r) {
    const find = Object.assign(el('a', '', T`在 Google Scholar 搜索`), { href: `https://scholar.google.com/scholar?q=${encodeURIComponent(r.title)}`, target: '_blank', rel: 'noopener noreferrer' });
    box.replaceChildren(close, el('h2', '', r.title), el('p', 'by', [r.author, r.year].filter(Boolean).join(' · ')), el('div', 'open', button(T`添加到文献库`, () => addMissing(r), 'main'), find),
      head(T`引用它的论文`, r.by.length), rows(r.by.map((id) => [id]), 12));
    return;
  }
  const loose = !tree.papers.some((x) => x.id === p.id); // 只在浏览记录里
  const open = [['pdf', T`打开 PDF`], ['html', T`打开网页版`], ['page', T`打开论文主页`]].filter(([k]) => p.formats[k]).map(([k, text], i) => button(text, () => openPaper(p, k), i ? '' : 'main'));
  // 一篇可以放在几个文件夹里，每个一行，点了换掉这一个
  const places = tree.foldersOf(p, true).map((f) => {
    const b = button('', () => tree.move([p], f.id), 'place');
    b.append(PT.icon('shelf', 14), el('span', '', f.path));
    b.title = T`移到文件夹`;
    return b;
  });
  const more = button('', () => tree.also([p]), 'place more');
  more.append(PT.icon('plus', 14), el('span', '', T`也放进其他文件夹`));
  const out = rel.cites.filter((c) => c.from === p.id).map((c) => [c.to]);
  const into = rel.cites.filter((c) => c.to === p.id).map((c) => [c.from]);
  const near = related(p.id, rel).map((x) => [x.id, x.why.join(T('；'))]);
  const abs = sources[p.id]?.abs;
  const count = rel.from.has(p.id) ? refCount(sources[p.id]) : 0;
  const wait = button(T`用模型概括这一篇`, () => {
    wait.disabled = true;
    extract([p.id]);
  }, 'link');
  wait.title = T`用一次模型，给每篇写一句话概括，再列几个概念`;
  const by = PT.byline(p, true);
  box.replaceChildren(close, el('h2', '', PT.paperName(p)), ...(by ? [el('p', 'by', by)] : []), PT.labelRow(p, tree, act, true),
    el('div', 'open', ...open, button(T`复制 BibTeX`, () => tree.copyBibtex([p])), ...(loose ? [button(T`添加到文献库`, () => tree.keep(p))] : [])),
    ...(loose ? [] : [el('div', '', ...places, ...(places.length > 1 || tree.foldersOf(p, true)[0].id ? [more] : []))]),
    head(T`笔记`), notesOf(p),
    ...(p.gist ? [head(T`一句话概括`), el('p', '', p.gist)] : []),
    ...(p.tags?.length ? [head(T`概念`), el('div', 'chips', ...p.tags.map((t) => Object.assign(button(t, () => search(t)), { title: T`搜索 ${t}` })))] : []),
    ...(!p.tags && !loose ? [el('p', '', wait)] : []),
    ...(abs ? [(() => {
      const d = el('details', '', el('summary', '', T`摘要`), el('p', '', abs));
      d.open = state.abstract ?? false;
      d.ontoggle = () => (state.abstract = d.open);
      return d;
    })()] : []),
    ...(out.length ? [head(T`它引用的`, out.length), rows(out)] : []),
    ...(into.length ? [head(T`引用它的`, into.length), rows(into)] : []),
    ...(near.length ? [head(T`主题相近的`, near.length), rows(near)] : []),
    ...(count ? [el('p', 'source', { paper: T`参考文献共 ${count} 条，从论文里读到`, crossref: T`参考文献共 ${count} 条，来自 Crossref`, openalex: T`参考文献共 ${count} 条，来自 OpenAlex` }[rel.from.get(p.id)])] : []));
  box.scrollTop = y;
}
