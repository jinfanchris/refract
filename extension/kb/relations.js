// 论文之间的关系，全部在本机算出来，不用模型：
// 引用（A 的参考文献里有 B）、共同引用（A 和 B 都引了某一篇）、相同概念。
import { titleKey } from '../lib/library.js';

export function relate(papers, sources) {
  const byTitle = new Map(papers.map((p) => [titleKey(p.title), p.id]).filter(([k]) => k.length >= 12));
  const cites = [];
  const outside = new Map();
  for (const p of papers) {
    const seen = new Set();
    for (const title of sources[p.id]?.refs || []) {
      const key = titleKey(title);
      if (seen.has(key)) continue;
      seen.add(key);
      const to = byTitle.get(key);
      if (to && to !== p.id) cites.push({ from: p.id, to });
      else if (!to) {
        if (!outside.has(key)) outside.set(key, { id: `ref:${key}`, title, by: [] });
        outside.get(key).by.push(p.id);
      }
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
  return { cites, refs, concepts: [...concepts.values()].sort((a, b) => b.by.length - a.by.length || a.name.localeCompare(b.name, 'zh-CN')) };
}

/** 和某一篇有关的论文：[{ id, why: [文字], score }]，关系越近越靠前 */
export function related(id, { cites, refs, concepts }) {
  const out = new Map();
  const add = (other, score, why) => {
    if (other === id) return;
    if (!out.has(other)) out.set(other, { id: other, why: [], score: 0 });
    const r = out.get(other);
    r.score += score;
    r.why.push(why);
  };
  for (const c of cites) {
    if (c.from === id) add(c.to, 6, T`被本文引用`);
    if (c.to === id) add(c.from, 6, T`引用了本文`);
  }
  const count = (list) => {
    const n = new Map();
    for (const x of list) if (x.by.includes(id)) for (const o of x.by) if (o !== id) n.set(o, [...(n.get(o) || []), x]);
    return n;
  };
  for (const [o, list] of count(refs)) add(o, Math.min(5, list.length), T`共同引用 ${list.length} 篇文献`);
  for (const [o, list] of count(concepts)) add(o, list.length * 1.5, T`都涉及${/^[\x21-\x7e]/.test(list[0].name) ? ' ' : ''}${list.slice(0, 3).map((c) => c.name).join(T('、'))}`);
  return [...out.values()].sort((a, b) => b.score - a.score);
}
