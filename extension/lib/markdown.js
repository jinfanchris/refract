// 一篇论文 → 一个能直接打开看的 Markdown 文件，以及全部论文的索引。导出用。
// 文件名、标题和说明一律用英文，和界面语言无关，这里不用 T；用户自己写的、模型译的内容原样放。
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
  const line = (name, value) => value && `- ${name}: ${value}`;
  const part = (name, text) => text && `## ${name}\n\n${text}`;
  return [
    `# ${p.title || p.name}`,
    [
      line('Authors', p.authors?.length && `${p.authors.join(', ')}${p.authorCount > p.authors.length ? ' et al.' : ''}`),
      line('Original', url && `<${url}>`), line('Folder', path || 'Unfiled'), line('Labels', tags.map((x) => (x.url ? `[${x.text}](${x.url})` : x.text)).join(' · ')),
    ].filter(Boolean).join('\n'),
    part('Abstract', abs),
    part('Notes', notes),
    // 概括和概念是模型用译文的语言写的，和译文放在一起
    part(`Translation${model ? ` (${model})` : ''}`, (p.gist || p.tags?.length || texts.length) && [
      p.gist && `> ${p.gist}`,
      p.tags?.length && `Concepts: ${p.tags.join(', ')}`,
      texts.length && `Formulas and citations that were kept as in the original are shown as […].${sure ? '' : ' This paper was translated by an older version, so paragraphs may be out of order. Reopen it once and export again to fix that.'}`,
      ...texts.map(plain),
    ].filter(Boolean).join('\n\n')),
  ].filter(Boolean).join('\n\n') + '\n';
}
const ascii = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’′]/g, "'").replace(/[‐-―−]/g, '-').replace(/[^\x20-\x7e]+/g, ' ');
/** 文件名只用英文字母、数字和常见符号。标题不是英文的，用论文编号 */
export const fileName = (p) => {
  const letters = (s) => (s.match(/\p{L}/gu) || []).length;
  const title = p.title || p.name || '';
  const plainTitle = ascii(title);
  const good = letters(plainTitle) >= 3 && letters(plainTitle) >= 0.6 * letters(title);
  return `${safe(good ? plainTitle : ascii(p.id.replace(/^(title|url):/, '').replace(/[:/]+/g, '-')))}.md`;
};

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
  const parts = ['# Library index', `${papers.length} ${papers.length === 1 ? 'paper' : 'papers'}, exported ${new Date().toLocaleDateString('sv')}. The files are in the papers folder; the headings below follow your folders in Refract.`];
  for (const f of tree) parts.push(`${'#'.repeat(Math.min(6, f.depth + 2))} ${f.name}`, papers.filter((p) => p.folder === f.id).map(link).join('\n'));
  if (loose.length) parts.push('## Unfiled', loose.map(link).join('\n'));
  return parts.filter(Boolean).join('\n\n') + '\n';
}
