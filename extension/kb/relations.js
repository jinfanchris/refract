// 论文之间的关系，全部在本机算出来，不用模型：
// 引用（A 的参考文献里有 B）、共同引用（A 和 B 都引了某一篇）、相同概念。refs 是库里没有、但被两篇以上引用的文献。
import { titleKey, refCount } from '../lib/library.js';

/** 冒号前的名字，如 GPipe。预印本和发表时常常换副标题，名字不变 */
const callOf = (title) => {
  const name = title.match(/^([^:]{3,24}):\s/)?.[1].trim() || '';
  return name.split(/\s+/).length <= 2 ? name.toLowerCase() : '';
};
const lastOf = (name = '') => name.replace(/ et al\.?$/, '').trim().split(/\s+/).at(-1).toLowerCase();

/** titles 是只知道 DOI 的参考文献叫什么，见 lib/library.js */
export function relate(papers, sources, titles = {}) {
  const byTitle = new Map(papers.map((p) => [titleKey(p.title), p.id]).filter(([k]) => k.length >= 12));
  const byCall = new Map(papers.filter((p) => callOf(p.title)).map((p) => [callOf(p.title), p]));
  // 第一作者对得上才算同一篇；有一边不知道作者，就要求名字像 GPipe、BERT 这样大小写特别的
  const renamed = (title, author) => {
    const p = byCall.get(callOf(title));
    if (!p) return '';
    const [a, b] = [lastOf(p.authors?.[0]), lastOf(author)];
    return (a && b ? a === b : /[a-z\d][A-Z]|[A-Z]{2}/.test(p.title.split(':')[0])) ? p.id : '';
  };
  const byDoi = new Map(papers.flatMap((p) => [[p.id.match(/^doi:(.+)/)?.[1] || p.doi, p.id], [p.id.startsWith('arxiv:') && `10.48550/arxiv.${p.id.slice(6)}`, p.id]]).filter(([d]) => d));
  const cites = [];
  const from = new Map(); // 论文 → 它的参考文献从哪来：paper、crossref、openalex。没有的不在里面
  const outside = new Map();
  const keyOfDoi = new Map(); // 同一篇在各处标题写法不同时，靠 DOI 认成一篇
  for (const p of papers) {
    const g = sources[p.id] || {};
    if (refCount(g)) from.set(p.id, g.from || 'paper');
    const seen = new Set();
    const each = [
      ...(g.refs || []).map((title) => [title, ...(g.info?.[title] || '||').split('|')]),
      ...(g.dois || []).map((doi) => {
        const [year = '', author = '', ...title] = (titles[doi] || '').split('|');
        return [title.join('|'), year, author === '-' ? '' : author, doi];
      }),
    ];
    for (const [title, year, author, doi] of each) {
      const own = titleKey(title);
      const to = byDoi.get(doi) || (own && (byTitle.get(own) || renamed(title, author)));
      const key = to || keyOfDoi.get(doi) || own;
      if (doi && !to && own && !keyOfDoi.has(doi)) keyOfDoi.set(doi, key);
      if (seen.has(key)) continue;
      seen.add(key);
      if (to && to !== p.id) cites.push({ from: p.id, to });
      else if (!to && key.length >= 12) {
        if (!outside.has(key)) outside.set(key, { id: `ref:${key}`, title, year: '', author: '', doi: '', by: [] });
        const r = outside.get(key);
        r.by.push(p.id);
        r.year ||= Number(year) || '';
        r.author ||= author || '';
        r.doi ||= doi || '';
      }
    }
  }
  // 预印本和发表版副标题不同的，合成一条
  const calls = new Map();
  for (const [key, r] of outside) {
    const call = r.author && callOf(r.title) && `${callOf(r.title)}|${lastOf(r.author)}`;
    if (!call) continue;
    const first = calls.get(call);
    if (!first) calls.set(call, r);
    else {
      first.by = [...new Set([...first.by, ...r.by])];
      outside.delete(key);
    }
  }
  const refs = [...outside.values()].filter((r) => r.by.length > 1).sort((a, b) => b.by.length - a.by.length);
  const concepts = new Map();
  for (const p of papers) {
    for (const t of p.tags || []) {
      const key = t.toLowerCase();
      if (!concepts.has(key)) concepts.set(key, { id: `tag:${key}`, name: t, by: [] });
      if (!concepts.get(key).by.includes(p.id)) concepts.get(key).by.push(p.id);
    }
  }
  return { cites, refs, from, concepts: [...concepts.values()].sort((a, b) => b.by.length - a.by.length || a.name.localeCompare(b.name, 'zh-CN')) };
}

/** 没有互相引用、但和某一篇有关的论文：[{ id, why: [文字], score }]，关系越近越靠前 */
export function related(id, { cites, refs, concepts }) {
  const out = new Map();
  const add = (other, score, why) => {
    if (other === id) return;
    if (!out.has(other)) out.set(other, { id: other, why: [], score: 0 });
    const r = out.get(other);
    r.score += score;
    r.why.push(why);
  };
  const count = (list) => {
    const n = new Map();
    for (const x of list) if (x.by.includes(id)) for (const o of x.by) if (o !== id) n.set(o, [...(n.get(o) || []), x]);
    return n;
  };
  for (const [o, list] of count(refs)) add(o, Math.min(5, list.length), T`共同引用 ${list.length} 篇文献`);
  for (const [o, list] of count(concepts)) add(o, list.length * 1.5, T`都涉及${/^[\x21-\x7e]/.test(list[0].name) ? ' ' : ''}${list.slice(0, 3).map((c) => c.name).join(T('、'))}`);
  // 直接引用的在详情里单独列，这里只留别的关系
  const direct = new Set(cites.flatMap((c) => (c.from === id ? [c.to] : c.to === id ? [c.from] : [])));
  return [...out.values()].filter((r) => !direct.has(r.id)).sort((a, b) => b.score - a.score);
}
