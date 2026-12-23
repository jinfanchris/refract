// 设置页的“用量分析”：总数、按模型分色的柱状图，再看输入输出构成、用途和论文
import { api, confirmTwice } from './options.js';
import { readSpend } from '../lib/spend.js';

const { PT } = globalThis;
const { el } = PT;
const $ = (id) => document.getElementById(id);
const PROVIDERS = { claude: 'Claude Code', codex: 'ChatGPT', agy: 'Antigravity', openai: T`OpenAI 兼容接口` };
// 划词解释 1.2.0 起没有了，留着名字是因为以前的用量记录里还有
const KINDS = { translate: T`全文翻译`, explain: T`划词解释`, intro: T`引文介绍`, sort: T`自动归类`, concept: T`提取概念`, test: T`测试翻译` };

const full = new Intl.NumberFormat(T.locale());
const compact = new Intl.NumberFormat(T.locale(), { notation: 'compact', maximumFractionDigits: 1 });
const brief = (n) => compact.format(Math.round(n));
const percent = (n, all) => (all && n / all < 0.01 && n ? '<1%' : `${Math.round((n / (all || 1)) * 100)}%`);
const num = (n, tag = 'strong') => Object.assign(el(tag, 'n', brief(n)), { title: full.format(n) });
const add = (rows) => rows.reduce((s, r) => {
  for (const k of ['calls', 'input', 'cached', 'output', 'guessed', 'total']) s[k] += r[k];
  return s;
}, { calls: 0, input: 0, cached: 0, output: 0, guessed: 0, total: 0 });
const groupBy = (rows, keyOf) => {
  const groups = new Map();
  for (const r of rows) groups.set(keyOf(r), [...(groups.get(keyOf(r)) || []), r]);
  return groups;
};
const swatch = (color) => {
  const dot = el('i', 'swatch');
  dot.style.background = color;
  return dot;
};
const card = (name, ...body) => el('div', 'card', el('b', '', name), ...body);

// ---------- 日期 ----------
const toDate = (day) => new Date(`${day}T00:00`);
const toDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayName = (d) => d.toLocaleDateString(T.locale(), { month: 'short', day: 'numeric' });

/** 横轴的一格一格：一个月以内按天，半年以内按周，再长按月 */
function bucketsOf(from, to) {
  const days = Math.round((to - from) / 864e5) + 1;
  const out = [];
  if (days <= 31) for (let d = from; d <= to; d = shift(d, 1)) out.push({ from: d, to: d, name: dayName(d) });
  else if (days <= 190) {
    for (let d = shift(from, -((from.getDay() + 6) % 7)); d <= to; d = shift(d, 7)) out.push({ from: d, to: shift(d, 6), name: dayName(d), long: T`${dayName(d)} 到 ${dayName(shift(d, 6))}` });
  } else {
    for (let d = new Date(from.getFullYear(), from.getMonth(), 1); d <= to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      out.push({ from: d, to: new Date(d.getFullYear(), d.getMonth() + 1, 0), name: d.toLocaleDateString(T.locale(), { year: '2-digit', month: 'short' }) });
    }
  }
  return out;
}

// ---------- 总数和柱状图 ----------
/** 纵轴顶端取一位有效数字的整数，中间那条线也好读 */
function niceTop(max) {
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 3, 4, 5, 6, 8, 10].map((n) => n * unit).find((n) => n >= max);
}

/** 大数字，单位小一号 */
function bigNumber(n) {
  const box = Object.assign(el('div', 'big'), { title: full.format(n) });
  box.append(...compact.formatToParts(n).map((p) => (p.type === 'compact' ? el('small', '', p.value) : p.value)));
  return box;
}

/** 和前一段同样长的时间比；前一段没有完整记录就不比 */
function trend(all, from, range, total) {
  const start = toDay(shift(from, -range));
  if (!range || all[0].day > start) return '';
  const before = add(all.filter((r) => r.day >= start && r.day < toDay(from))).total;
  if (!before) return '';
  const change = total / before - 1;
  if (change >= 9) return T`是前 ${range} 天的 ${Math.round(change + 1)} 倍`;
  if (Math.abs(change) < 0.01) return T`和前 ${range} 天持平`;
  return change > 0 ? T`比前 ${range} 天多 ${percent(change, 1)}` : T`比前 ${range} 天少 ${percent(-change, 1)}`;
}

/** 每格一根柱子，按模型分色叠起来。models: [{ key, name, color }]，顺序固定 */
function chart(rows, from, to, models) {
  const list = bucketsOf(from, to).map((b) => {
    const part = rows.filter((r) => r.day >= toDay(b.from) && r.day <= toDay(b.to));
    return { ...b, ...add(part), parts: models.map((m) => ({ ...m, total: add(part.filter((r) => m.has(r))).total })).filter((m) => m.total) };
  });
  const top = niceTop(Math.max(...list.map((b) => b.total)));
  const tip = el('div', 'tip-box');
  tip.hidden = true;
  const plot = el('div', 'plot');
  for (const y of [1, 0.5]) {
    const line = el('div', 'grid', el('span', '', brief(top * y)));
    line.style.bottom = `${y * 100}%`;
    plot.append(line);
  }
  const step = Math.ceil(list.length / 6);
  const row = (name, value, color) => el('div', '', el('span', '', ...(color ? [swatch(color)] : []), name), el('span', '', value));
  const cols = list.map((b, i) => {
    const share = b.total / top;
    const stack = el('div', `stack${share < 0.1 ? ' low' : ''}`, ...b.parts.map((m) => {
      const seg = el('i');
      seg.style.cssText = `flex-grow: ${m.total}; background: ${m.color}`;
      return seg;
    }));
    stack.style.height = b.total ? `max(3px, ${share * 100}%)` : '0';
    const name = !b.long && toDay(b.to) === toDay(new Date()) ? T`今天` : b.name;
    const col = el('div', 'col', stack, el('small', '', (list.length - 1 - i) % step ? '' : name));
    col.onpointerenter = () => {
      tip.replaceChildren(el('b', '', b.long || b.name), ...(b.calls
        ? [...b.parts.map((m) => row(m.name, full.format(m.total), m.color)), ...(b.parts.length > 1 ? [row(T`合计`, full.format(b.total))] : []), row(T`调用次数`, full.format(b.calls))]
        : [row(T`没有用过`, '')]));
      tip.hidden = false;
      const x = col.parentNode.offsetLeft + col.offsetLeft + col.offsetWidth / 2 - tip.offsetWidth / 2;
      tip.style.left = `${Math.max(0, Math.min(x, plot.offsetWidth - tip.offsetWidth))}px`;
    };
    col.onpointerleave = () => (tip.hidden = true);
    return col;
  });
  plot.append(el('div', 'cols', ...cols), tip);
  plot.setAttribute('role', 'img');
  plot.setAttribute('aria-label', T`每天用量的柱状图，具体数字在下面的表格里`);

  const head = el('tr', '', ...[T`日期`, T`输入`, T`输出`, T`调用次数`].map((t) => el('th', '', t)));
  const body = list.filter((b) => b.calls).reverse().map((b) => el('tr', '', el('td', '', b.long || b.name), ...[b.input, b.output, b.calls].map((n) => el('td', '', full.format(n)))));
  return { plot, table: el('details', 'numbers', el('summary', '', T`看具体数字`), el('div', 'scroll', el('table', '', el('thead', '', head), el('tbody', '', ...body)))) };
}

// ---------- 下面几块 ----------
/** 新输入、读缓存、输出各占多少 */
function makeup(sum) {
  const parts = [[T`新输入`, sum.input - sum.cached, 'in'], [T`读自缓存`, sum.cached, 'cached'], [T`输出`, sum.output, 'out']].filter(([, n]) => n > 0);
  const strip = el('div', 'strip', ...parts.map(([, n, kind]) => {
    const seg = el('i', kind);
    seg.style.flexGrow = n;
    return seg;
  }));
  const about = el('p', 'about', T`新输入是第一次发给模型的内容。读自缓存是和前面请求相同的部分，通常便宜很多。输出是译文和模型的思考。`);
  return card(T`输入和输出`, strip, el('ul', 'legend', ...parts.map(([name, n, kind]) => el('li', '', el('i', `swatch ${kind}`), el('span', '', name), num(n), el('small', '', percent(n, sum.total))))), about);
}

const ranked = (rows, keyOf) => [...groupBy(rows, keyOf)].map(([key, part]) => ({ key, ...add(part) })).sort((a, b) => b.total - a.total);
const width = (node, n, most) => {
  node.style.width = `max(3px, ${(n / (most || 1)) * 100}%)`;
  return node;
};
const detail = (x) => T`调用 ${full.format(x.calls)} 次，平均每次 ${brief(x.total / x.calls)}`;

function kinds(rows) {
  const list = ranked(rows, (r) => r.kind);
  return card(T`按用途`, el('ul', 'kinds', ...list.map((x) => Object.assign(el('li', '', el('span', '', KINDS[x.key] || x.key), num(x.total), el('div', 'track', width(el('i'), x.total, list[0].total))), { title: detail(x) }))));
}

function papers(rows, titleOf) {
  const all = ranked(rows.filter((r) => r.paper), (r) => r.paper);
  if (!all.length) return '';
  const rest = all.slice(8);
  return card(T`按论文`, el('ol', 'papers', ...all.slice(0, 8).map((x, i) => {
    const title = titleOf(x.key) || T`已删除的论文`;
    return Object.assign(el('li', '', width(el('i'), x.total, all[0].total), el('em', '', String(i + 1)), el('span', '', title), num(x.total)), { title: `${title}\n${detail(x)}` });
  })), ...(rest.length ? [el('p', 'rest', T`其余 ${rest.length} 篇共 ${brief(add(rest).total)}`)] : []));
}

// ---------- 整页 ----------
async function show() {
  const all = await readSpend();
  const { library = {}, trash = {} } = await chrome.storage.local.get(['library', 'trash']);
  const { localModels = {} } = await chrome.storage.session.get('localModels');
  const range = Number(document.querySelector('[name=range]:checked').value);
  const today = toDate(toDay(new Date()));
  const from = range ? shift(today, 1 - range) : toDate(all[0]?.day || toDay(today));
  const rows = all.filter((r) => r.day >= toDay(from));
  $('spend-foot').hidden = !all.length;
  if (!rows.length) {
    const ghost = el('div', 'ghost', ...[34, 58, 42, 76, 50, 92, 66].map((h) => {
      const bar = el('i');
      bar.style.height = `${h}%`;
      return bar;
    }));
    return $('spend-body').replaceChildren(el('div', 'card empty', ghost, all.length ? T`这段时间没有用过模型。` : T`还没有记录。翻译一篇论文后，这里会显示用了多少 token。`));
  }
  // 颜色跟着模型走：按第一次用到的先后分配，换时间范围也不变
  const keyOf = (r) => `${r.provider}\t${r.model}`;
  const models = [...new Set(all.map(keyOf))].map((key, i) => {
    const [provider, model] = key.split('\t');
    const known = localModels[provider]?.models?.find((m) => m.id === model)?.name;
    const plain = model === 'default';
    return {
      key,
      has: (r) => keyOf(r) === key,
      name: plain ? PROVIDERS[provider] : provider === 'claude' ? PT.modelName(provider, model) : known || model,
      note: plain ? T`默认模型` : PROVIDERS[provider],
      color: i < 5 ? `var(--s${i + 1})` : 'var(--dim)',
    };
  });
  const sum = add(rows);
  const days = new Set(rows.map((r) => r.day)).size;
  const { plot, table } = chart(rows, from, today, models);
  const change = trend(all, from, range, sum.total);
  const used = models.map((m) => ({ ...m, ...add(rows.filter(m.has)) })).filter((m) => m.calls).sort((a, b) => b.total - a.total);
  const fact = (name, n) => el('div', '', el('small', '', name), num(n));
  $('spend-body').replaceChildren(
    el('div', 'card hero',
      el('div', 'top',
        el('div', '', el('small', '', T`共用 token`), bigNumber(sum.total), el('small', '', change || T`用过 ${days} 天，平均每天 ${brief(sum.total / days)}`)),
        el('div', 'facts', fact(T`输入`, sum.input), fact(T`输出`, sum.output), fact(T`调用次数`, sum.calls))),
      plot,
      el('ul', 'models', ...used.map((m) => el('li', '', swatch(m.color), el('span', '', m.name, el('small', '', m.note)), Object.assign(el('small', 'each', T`平均每次 ${brief(m.total / m.calls)}`), { title: detail(m) }), num(m.total), el('small', 'share', percent(m.total, sum.total))))),
      table),
    el('div', 'pair', makeup(sum), kinds(rows)),
    papers(rows, (id) => library[id]?.title || trash[id]?.title),
  );
  const start = toDate(all[0].day).toLocaleDateString(T.locale(), { year: 'numeric', month: 'long', day: 'numeric' });
  $('spend-note').textContent = [
    T`从 ${start} 开始统计，只算这台电脑上的 Refract。`,
    sum.guessed && T`有 ${full.format(sum.guessed)} 次没有拿到准确用量（中途停掉，或者服务没有给出），按字数估算。`,
  ].filter(Boolean).join('');
}

const visible = () => !$('spend').hidden;
$('spend-range').onchange = show;
confirmTwice($('spend-clear'), T`再点一次，清空全部用量记录`, () => api('clearSpend'));
chrome.storage.local.onChanged.addListener((c) => c.spend && visible() && show());
addEventListener('hashchange', () => visible() && show());
show();
