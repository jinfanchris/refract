// 引用脉络：选中文件夹里的论文按年份从早到晚排，左边的弧线连起谁引用了谁。
// 每行一样高，行和线的位置对得上；停在一篇上，只亮和它有关的线。
import { state, button, show, openPaper } from './kb.js';

const { PT } = globalThis;
const { el } = PT;
const ROW = 34;
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

export function drawLineage(box, papers) {
  const here = new Set(papers.map((p) => p.id));
  const cites = state.rel.cites.filter((c) => here.has(c.from) && here.has(c.to));
  if (!cites.length) return box.replaceChildren(el('div', 'empty', papers.length < 2 ? T`这里至少要有两篇论文，才看得出谁引用了谁。可以在左边换一个文件夹，或者点“全部论文”。` : T`这里的论文没有互相引用。参考文献要打开过论文才认得出来；只从引用里添加、还没打开过的，先打开一次。`));
  const times = new Map(papers.map((p) => [p.id, cites.filter((c) => c.to === p.id).length]));
  const linked = new Set(cites.flatMap((c) => [c.from, c.to]));
  const early = (a, b) => (PT.yearOf(a) || 9999) - (PT.yearOf(b) || 9999) || times.get(b.id) - times.get(a.id) || a.title.localeCompare(b.title);
  const sorted = papers.filter((p) => linked.has(p.id)).sort(early);
  // 同一年里，被引用的排在引用它的前面
  const cited = new Map(sorted.map((p) => [p.id, []]));
  for (const c of cites) cited.get(c.from).push(c.to);
  const byId = new Map(sorted.map((p) => [p.id, p]));
  const placed = new Set();
  const rows = [];
  const put = (p) => {
    if (placed.has(p.id)) return;
    placed.add(p.id);
    for (const id of cited.get(p.id)) if (PT.yearOf(byId.get(id)) === PT.yearOf(p)) put(byId.get(id));
    rows.push(p);
  };
  sorted.forEach(put);
  const alone = papers.filter((p) => !linked.has(p.id)).sort(early);
  const at = new Map(rows.map((p, i) => [p.id, i]));
  const deep = Math.max(...cites.map((c) => Math.abs(at.get(c.from) - at.get(c.to))));
  const bend = (n) => 18 + 150 * Math.sqrt(n / Math.max(deep, 6)); // 隔得越远弯得越开
  const width = Math.ceil(bend(deep) * 0.75) + 22;
  const x = width - 14;
  const y = (i) => i * ROW + ROW / 2;

  const art = svg('svg', { class: 'arcs', width, height: rows.length * ROW, 'aria-hidden': 'true' });
  const arcs = cites.map((c) => {
    const [a, b] = [at.get(c.from), at.get(c.to)];
    const d = bend(Math.abs(a - b));
    return Object.assign(svg('path', { d: `M${x} ${y(a)}C${x - d} ${y(a)} ${x - d} ${y(b)} ${x} ${y(b)}` }), { cite: c });
  });
  const dots = rows.map((p, i) => svg('circle', { cx: x, cy: y(i), r: 3.5 + Math.min(4, times.get(p.id) * 0.8) }));
  art.append(...arcs, ...dots);

  const row = (p, before) => {
    const year = PT.yearOf(p);
    const n = times.get(p.id);
    const r = button('', null, `ln${state.shown?.id === p.id ? ' on' : ''}`);
    r.append(el('span', 'year', year !== before ? String(year || T`年份不详`) : ''), el('span', 'arc'), el('span', 'title', PT.paperName(p)), el('span', 'who', PT.byline(p)), el('span', 'times', n ? T`被 ${n} 篇引用` : ''));
    r.title = `${PT.paperName(p)}${p.gist ? `\n\n${p.gist}` : ''}`;
    r.onclick = (e) => (e.detail === 2 ? openPaper(p) : show('paper', p.id));
    return r;
  };
  const lines = rows.map((p, i) => row(p, i ? PT.yearOf(rows[i - 1]) : null));
  const light = (id) => {
    chart.classList.toggle('lit', Boolean(id));
    const near = new Set([id]);
    for (const a of arcs) {
      const kind = a.cite.from === id ? 'out' : a.cite.to === id ? 'in' : '';
      a.setAttribute('class', kind);
      if (kind) near.add(a.cite.from).add(a.cite.to);
      if (kind) dots[0].before(a); // 亮着的画在别的线上面
    }
    rows.forEach((p, i) => {
      lines[i].classList.toggle('near', near.has(p.id));
      dots[i].setAttribute('class', near.has(p.id) ? 'near' : '');
    });
  };
  const chart = el('div', 'lines', art, ...lines);
  chart.style.setProperty('--arcs', `${width}px`);
  const now = () => (at.has(state.shown?.id) ? state.shown.id : null);
  rows.forEach((p, i) => {
    lines[i].onmouseenter = () => light(p.id);
    lines[i].onfocus = () => light(p.id);
  });
  chart.onmouseleave = () => light(now());
  light(now());
  const rest = el('div', 'lines', ...alone.map((p, i) => row(p, i ? PT.yearOf(alone[i - 1]) : null)));
  rest.style.setProperty('--arcs', `${width}px`); // 标题和上面的对齐
  const y0 = box.scrollTop;
  box.replaceChildren(
    el('div', 'legend', el('span', 'note', T`按年份从早到晚，弧线连着引用关系。停在一篇上，只亮和它有关的`), el('span', 'key', el('i', 'out'), T`它引用的`), el('span', 'key', el('i', 'in'), T`引用它的`)),
    chart,
    ...(alone.length ? [el('h2', 'apart', T`和这里的其他论文没有引用关系（${alone.length} 篇）`), rest] : []));
  box.scrollTop = y0;
}
