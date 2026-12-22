// 一篇论文 → 一个能直接打开看的 Markdown 文件，以及全部论文的索引。导出用。
import { readKeys, readSources, translationOf } from './library.js';

export const DATA = 'refract-data';
const safe = (s) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^\.+/, '').trim().slice(0, 100).trim() || 'paper';
// 公式、引用等占位的地方，存下的译文里没有原样，用 […] 表示
const plain = (s) => s.replace(/<x\d+\s*\/>/g, ' […] ').replace(/<\/?g\d+>/g, '').replace(/\s+([，。；：、）])/g, '$1').replace(/ {2,}/g, ' ').trim();

/** labels 是全部标签的定义，path 是所在文件夹 */
export async function paperMarkdown(p, { labels, path }) {
  const [keys, sources] = [await readKeys(p.id), await readSources([p.id])];
  const { texts, model, sure } = await translationOf(p, keys);
  const { notes, abs } = sources[p.id];
  const tags = (p.labels || []).map((x) => {
    const l = labels.find((y) => y.id === x.id);
    return l && !l.gone ? { text: `${l.name}${x.text || ''}`, url: x.url } : null;
  }).filter(Boolean);
  const url = Object.values(p.formats)[0]?.url || '';
  const line = (name, value) => value && `- ${name}${T('：')}${value}`;
  const part = (name, text) => text && `## ${name}\n\n${text}`;
  return [
    `# ${p.title || p.name}`,
    [
      line(T`原文`, url && `<${url}>`), line(T`文件夹`, path), line(T`标签`, tags.map((x) => (x.url ? `[${x.text}](${x.url})` : x.text)).join(' · ')), line(T`概念`, (p.tags || []).join(T('、'))),
    ].filter(Boolean).join('\n'),
    p.gist && `> ${p.gist}`,
    part(T`笔记`, notes),
    part(T`原文摘要`, abs),
    part(`${T`译文`}${model ? T`（${model}）` : ''}`, texts.length && [T`公式、引用等没有翻译的内容用 […] 表示。${sure ? '' : T`这篇是旧版本译的，段落顺序可能不准；重新打开一次再导出就会排好。`}`, ...texts.map(plain)].join('\n\n')),
  ].filter(Boolean).join('\n\n') + '\n';
}
export const fileName = (p) => `${safe(p.title || p.name || p.id)}.md`;

/** 全部平铺在一起时每篇的文件名：Map(论文 id → '标题.md')。同名的加编号 */
export function nameAll(papers) {
  const out = new Map();
  const taken = new Set();
  for (const p of papers) {
    let name = fileName(p);
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = fileName(p).replace(/\.md$/, ` (${n}).md`);
    taken.add(name.toLowerCase());
    out.set(p.id, name);
  }
  return out;
}

/** 索引：按多级文件夹列出每一篇，点了打开对应的文件 */
export function indexMarkdown(papers, tree, labels, names) {
  const link = (p) => {
    const tags = (p.labels || []).map((x) => [labels.find((l) => l.id === x.id), x]).filter(([l]) => l && !l.gone).map(([l, x]) => `\`${l.name}${x.text || ''}\``);
    return `- [${(p.title || p.name).replace(/[[\]]/g, ' ')}](papers/${encodeURIComponent(names.get(p.id)).replace(/[()]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)})${tags.length ? ` ${tags.join(' ')}` : ''}`;
  };
  const known = new Set(tree.map((f) => f.id));
  const loose = papers.filter((p) => !known.has(p.folder));
  const parts = [`# ${T`文献库索引`}`, T`${papers.length} 篇，${new Date().toLocaleDateString('sv')} 导出。论文都在 papers 里，层级和插件里的文件夹一致。`];
  for (const f of tree) parts.push(`${'#'.repeat(Math.min(6, f.depth + 2))} ${f.name}`, papers.filter((p) => p.folder === f.id).map(link).join('\n'));
  if (loose.length) parts.push(`## ${T`未分类`}`, loose.map(link).join('\n'));
  return parts.filter(Boolean).join('\n\n') + '\n';
}
