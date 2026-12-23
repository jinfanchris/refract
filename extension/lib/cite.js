// 引用格式。先问官方的 BibTeX（arXiv、Crossref），问不到就用文献库里记着的标题、作者、年份自己拼一条。
import { VENUES } from './venues.js';

const text = async (url) => {
  const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}`);
  const s = (await res.text()).trim();
  if (!/^@\w+\s*\{/.test(s)) throw new Error('not bibtex');
  return s;
};
const field = (bib, name) => {
  const at = bib.search(new RegExp(`\\b${name}\\s*=\\s*[{"]`, 'i'));
  if (at < 0) return '';
  let i = bib.indexOf('=', at) + 1;
  while (/\s/.test(bib[i])) i++;
  if (bib[i] === '"') return bib.slice(i + 1, bib.indexOf('"', i + 1));
  let depth = 0;
  for (let k = i; k < bib.length; k++) {
    if (bib[k] === '{') depth++;
    if (bib[k] === '}' && !--depth) return bib.slice(i + 1, k).replace(/\s+/g, ' ').trim();
  }
  return '';
};
const ascii = (s) => s.normalize('NFD').replace(/[^\x20-\x7e]/g, '');
const keyOf = (authors, year, title) => {
  const last = ascii(authors[0] || 'anon').trim().split(/\s+/).at(-1).toLowerCase().replace(/[^a-z]/g, '') || 'anon';
  const word = (ascii(title).toLowerCase().match(/[a-z]{4,}/g) || ['paper'])[0];
  return `${last}${year}${word}`;
};
const entry = (type, key, fields) => `@${type}{${key},\n${fields.filter(([, v]) => v).map(([k, v]) => `  ${k.padEnd(13)} = {${v}}`).join(',\n')}\n}`;
// 每行：缩写|全名|别的叫法|DBLP 编号|CCF|CORE
const full = new Map(VENUES.trim().split('\n').map((l) => l.split('|')).map(([abbr, name, , dblp]) => [abbr, { name, journal: /^journals\//.test(dblp) }]));

/** p 是文献库里的记录，venue 是发表处的缩写（没有就空着） */
export async function bibtex(p, { venue = '', year = 0 } = {}) {
  const arxiv = p.id.match(/^arxiv:(.+)/)?.[1] || '';
  const doi = p.id.match(/^doi:(.+)/)?.[1] || '';
  const official = await (doi ? text(`https://api.crossref.org/works/${encodeURIComponent(doi)}/transform/application/x-bibtex`) : arxiv ? text(`https://arxiv.org/bibtex/${arxiv}`) : Promise.reject()).catch(() => '');
  const published = venue && !/^arxiv$/i.test(venue);
  // 已经发表的 arXiv 论文引用发表版本，作者名单用 arXiv 给的全的
  if (official && !(arxiv && published)) {
    const fields = [...official.matchAll(/(?<=[,{]\s*)(\w+)\s*=/g)].map((m) => m[1]);
    return entry(official.match(/^@(\w+)/)[1].toLowerCase(), official.match(/\{\s*([^,\s]+)/)?.[1] || keyOf(p.authors || [], year, p.title), [...new Set(fields)].map((k) => [k.toLowerCase(), field(official, k)]));
  }
  const names = official ? field(official, 'author').split(/\s+and\s+/) : p.authors || [];
  const at = full.get(venue);
  return entry(published ? (at?.journal ? 'article' : 'inproceedings') : 'misc', keyOf(names, year || '', p.title), [
    ['title', p.title], ['author', names.join(' and ') + (!official && p.authorCount > names.length ? ' and others' : '')],
    [at?.journal ? 'journal' : 'booktitle', published ? (at ? `${at.name}${at.name.includes(venue) ? '' : ` (${venue})`}` : venue) : ''], ['year', year || ''],
    ...(arxiv ? [['eprint', arxiv], ['archiveprefix', 'arXiv']] : []), ['doi', doi], ['url', arxiv ? `https://arxiv.org/abs/${arxiv}` : doi ? `https://doi.org/${doi}` : Object.values(p.formats)[0]?.url],
  ]);
}
