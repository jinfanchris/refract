// 清单：每篇一行，都是 34 像素高。标题、作者放不下就省略，标签排成一行。
import { state, tree, act, button, show, pick, openPaper } from './kb.js';

const { PT } = globalThis;
const { el } = PT;

const doneOf = (p) => {
  const f = Object.values(p.formats).sort((a, b) => b.done / (b.total || 1) - a.done / (a.total || 1))[0];
  return f?.done ? Math.max(1, Math.floor((f.done / f.total) * 100)) : 0;
};
const left = (p) => {
  const minutes = Math.max(1, Math.ceil((p.until - Date.now()) / 60000));
  return p.kept ? T`已在文献库` : p.noted ? T`写了笔记，会留着` : minutes > 60 ? T`还剩 ${Math.ceil(minutes / 60)} 小时` : T`还剩 ${minutes} 分钟`;
};
// 列：[编号, 名字, 显示什么, 按什么排（没有就不能排）, 第一次点是从大到小]
const COLUMNS = () => [
  ['title', T`标题`, (p) => PT.paperName(p), (p) => PT.paperName(p).toLowerCase()],
  ['authors', T`作者`, PT.byline, (p) => PT.byline(p).toLowerCase()],
  ['year', T`年份`, PT.yearOf, PT.yearOf, true],
  ['labels', T`标签`],
  ['folder', T`文件夹`, (p) => tree.foldersOf(p).map((f) => f.name).join(T('、')), (p) => tree.foldersOf(p)[0].path],
  ['done', T`已译`, (p) => (doneOf(p) ? `${doneOf(p)}%` : '—'), doneOf, true],
  ['left', T`状态`, left, (p) => (p.kept ? Infinity : p.until)],
  ['at', T`最近打开`, (p) => (p.at ? PT.formatDay(p.at) : '—'), (p) => p.at || '', true],
];

export function drawPapers(box, papers, moved) {
  const all = tree.inPlace;
  if (!papers.length) {
    const text = all.length ? T`没有匹配的论文` : tree.place === 'recent' ? T`最近 24 小时没有看过论文。` : !tree.papers.length ? T`还没有论文。打开一篇论文点 Refract 图标，再点“添加到文献库”，它就会出现在这里。` : T`这个文件夹里还没有论文。把别处的论文拖到左边的文件夹名上，就会放进去。`;
    const zotero = !tree.papers.length && tree.place !== 'recent' && button(T`已经在用 Zotero？从 Zotero 导入`, () => PT.api('openOptions', { section: 'data' }), 'link');
    return box.replaceChildren(el('div', 'empty', text, zotero ? el('p', '', zotero) : ''));
  }
  // 都在同一个文件夹里就不列文件夹
  const mixed = tree.place !== 'recent' && new Set(papers.map((p) => tree.foldersOf(p).map((f) => f.id).join())).size > 1;
  const columns = COLUMNS().filter(([k]) => (k === 'folder' ? mixed : k === 'left' ? tree.place === 'recent' : k !== 'at' || tree.place !== 'recent'));
  const [key, dir] = state.order;
  const value = (columns.find((c) => c[0] === key) || columns.find((c) => c[0] === 'title'))[3];
  const rows = papers.map((p) => [p, value(p)]).sort(([a, x], [b, y]) => {
    if (x === '' || y === '') return (x === '') - (y === ''); // 没有的排最后
    return dir * (typeof x === 'string' ? x.localeCompare(y, 'zh-CN', { numeric: true }) : x - y) || a.title.localeCompare(b.title);
  }).map(([p]) => p);

  const head = columns.map(([k, name, , sort, desc]) => {
    const th = el('div', `c-${k}`, sort ? button(name, () => {
      state.order = [k, key === k ? -dir : desc ? -1 : 1];
      show(state.shown?.type, state.shown?.id);
    }) : name);
    th.setAttribute('role', 'columnheader');
    if (sort) th.setAttribute('aria-sort', key !== k ? 'none' : dir > 0 ? 'ascending' : 'descending');
    return th;
  });
  const chosen = papers.filter((p) => state.picked.has(p.id)).length;
  const whole = check(chosen === papers.length, T`全选`, () => pick(chosen === papers.length ? [] : papers.map((p) => p.id)));
  whole.indeterminate = chosen > 1 && chosen < papers.length;
  const top = el('div', 'tr th', el('div', 'c-check', whole), ...head, el('div', 'c-more'));
  top.setAttribute('role', 'row');

  const choose = (p, e) => {
    const ids = [...state.picked];
    if (e.metaKey || e.ctrlKey) {
      const next = ids.includes(p.id) ? ids.filter((x) => x !== p.id) : [...ids, p.id];
      return pick(next, next.at(-1));
    }
    if (e.shiftKey && ids.length) {
      const [a, b] = [rows.findIndex((x) => x.id === ids[0]), rows.indexOf(p)];
      const span = rows.slice(Math.min(a, b), Math.max(a, b) + 1).map((x) => x.id);
      return pick(a > b ? span.reverse() : span, p.id);
    }
    show('paper', p.id);
  };
  const list = rows.map((p) => {
    const on = state.picked.has(p.id);
    const mine = () => (state.picked.size > 1 && on ? papers.filter((x) => state.picked.has(x.id)) : [p]); // 选中了好几篇时，操作的是选中的这些
    const more = button('⋯', () => tree.menuFor(mine(), more), 'dots');
    more.setAttribute('aria-label', T`${PT.paperName(p)} 的操作`);
    more.setAttribute('aria-haspopup', 'menu');
    const row = el('div', `tr${on ? ' on' : ''}`,
      el('div', 'c-check', check(on, T`选中 ${PT.paperName(p)}`, () => pick(on ? [...state.picked].filter((x) => x !== p.id) : [...state.picked, p.id]))),
      ...columns.map(([k, , text]) => {
        const cell = el('div', `c-${k}`, k === 'labels' ? PT.labelRow(p, tree, act, true) : String(text(p) ?? ''));
        if (k === 'left' && !p.kept) cell.append('　', button(T`添加`, () => tree.keep(p), 'link'));
        if (['title', 'authors', 'folder'].includes(k)) cell.title = k === 'authors' ? PT.byline(p, true) : k === 'folder' ? tree.foldersOf(p).map((f) => f.path).join('\n') : PT.paperName(p);
        cell.setAttribute('role', 'cell');
        return cell;
      }), el('div', 'c-more', more));
    row.setAttribute('role', 'row');
    row.setAttribute('aria-selected', on);
    row.dataset.id = p.id;
    row.tabIndex = -1;
    // 双击打开。第一下已经重画过，收不到 dblclick，所以看连着点了几下
    row.onclick = (e) => {
      if (e.target.closest('.chip, button, input')) return;
      if (e.detail === 2) openPaper(p);
      else choose(p, e);
    };
    row.oncontextmenu = (e) => {
      e.preventDefault();
      const list = mine();
      if (!on) show('paper', p.id);
      tree.menuFor(list, { left: e.clientX, bottom: e.clientY });
    };
    if (tree.place !== 'recent') tree.dragPapers(row, () => mine().map((x) => x.id), PT.paperName(p));
    return row;
  });
  const table = el('div', `table${chosen > 1 ? ' many' : ''}`, top, ...list);
  table.setAttribute('role', 'grid');
  table.setAttribute('aria-multiselectable', 'true');
  table.tabIndex = 0;
  table.onkeydown = (e) => {
    const at = rows.findIndex((p) => p.id === (state.shown?.id ?? [...state.picked].at(-1)));
    const next = { ArrowDown: at + 1, ArrowUp: at < 0 ? 0 : at - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (e.target !== table) return;
    if (next !== undefined && rows[next]) {
      e.preventDefault();
      show('paper', rows[next].id);
    }
    if (e.key === 'Enter' && rows[at]) openPaper(rows[at]);
  };
  const [y, held] = [box.scrollTop, box.contains(document.activeElement)];
  box.replaceChildren(table);
  box.scrollTop = y;
  fitLabels(table, Math.min(300, Math.max(120, Math.round(box.clientWidth * 0.36))));
  if (held) table.focus({ preventScroll: true });
  if (moved) table.querySelector('.tr.on')?.scrollIntoView({ block: 'nearest' });
}

function check(checked, label, onchange) {
  const c = Object.assign(el('input'), { type: 'checkbox', checked, onchange });
  c.setAttribute('aria-label', label);
  return c;
}

/** 标签那列刚好放得下最长的一行；超过 most 的收成“+2” */
function fitLabels(table, most) {
  const lines = [...table.querySelectorAll('.chips1')].map((line) => ({ line, ends: [...line.children].map((c) => c.offsetLeft - line.offsetLeft + c.offsetWidth) }));
  const widest = Math.max(0, ...lines.map(({ ends }) => ends.at(-1)));
  table.style.setProperty('--labels', `${Math.min(most, Math.max(widest, 60)) + 20}px`);
  for (const { line, ends } of lines) {
    if (ends.at(-1) <= most) continue;
    const keep = ends.filter((x) => x <= most - 34).length;
    const rest = [...line.children].slice(keep);
    const more = el('span', 'plus', `+${rest.length}`);
    more.title = rest.map((c) => c.textContent).join('\n');
    rest.forEach((c) => c.remove());
    line.append(more);
  }
}
