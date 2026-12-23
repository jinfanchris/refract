// 还没打开过的论文，参考文献到公开论文库里取：先问 Crossref，没有的再问 OpenAlex。只发 DOI、arXiv 编号或标题，不用模型。
// 一条参考文献：{ title, year, author, doi }。只有 DOI 的，标题另外成批查，存在 titles 里（见 library.js）。
import { getJson, similarity } from './papers.js';
import './refs.js';

const { PT } = globalThis;
const CROSSREF = 'https://api.crossref.org/works';
const OPENALEX = 'https://api.openalex.org/works';
const MOST = 300; // 一篇最多记多少条
export const bareDoi = (s) => String(s || '').trim().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '').toLowerCase();
export const arxivDoi = (id) => `10.48550/arxiv.${id.toLowerCase()}`;
const askable = (doi) => /^10\.\d{4,9}\/[^\s,|]+$/.test(doi); // 逗号、竖线在两家的写法里是分隔符
const clean = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const same = (a, b) => similarity({ raw: a, title: a }, b || '') >= 0.9;

/** “Al-Fares M.”“M. Al-Fares”“Mohammad Al-Fares” → Al-Fares */
const lastName = (s) => clean(s).split(/,|;|\band\b/)[0].replace(/(^|[\s-])\p{Lu}\.(?=[\s-]|$)/gu, '$1').replace(/\s\p{Lu}{1,2}$/u, '').trim().split(/\s+/).at(-1) || '';

// 每家都是一秒一次最稳
let last = 0;
async function crossref(query) {
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  try {
    return (await getJson(`${CROSSREF}?${query}`, AbortSignal.timeout(45000), {}, { limit: 45000 }))?.message?.items || [];
  } finally {
    last = Date.now();
  }
}

/** Crossref 里的一条 → 我们的写法。出版社给得很杂：有的只有 DOI，有的只有整条文字 */
export function readCrossref(r) {
  const doi = bareDoi(r.DOI);
  if (askable(doi)) return { doi };
  // ACM 给的标点前面都有空格，有的还把整条写两遍
  let raw = clean(r.unstructured).replace(/\s+([.,;:])/g, '$1');
  const half = raw.slice(0, Math.floor(raw.length / 2)).trim();
  if (half.length > 20 && raw.slice(-half.length).trim() === half) raw = half;
  const read = raw ? PT.parseReference(raw) : null;
  const book = r['volume-title'] && !r['journal-title'] && !/\b(proc|proceedings|conference|symposium|workshop|transactions|journal)\b/i.test(r['volume-title']) ? r['volume-title'] : '';
  const title = clean(r['article-title'] || read?.title || book);
  if (!title) return null;
  const many = /et al|,|\band\b/.test(read?.authors || '');
  const name = lastName(r.author || read?.authors);
  return { title, year: String(r.year || read?.year || '').match(/\d{4}/)?.[0] || '', author: name && `${name}${many ? ' et al.' : ''}`, doi: read?.arxiv ? arxivDoi(read.arxiv) : bareDoi(read?.doi) };
}

/** 一次问 20 篇：[doi] → { doi: [参考文献] }。没有收录、或者出版社没给参考文献的不在里面 */
export async function fromCrossref(dois) {
  const items = await crossref(`filter=${encodeURIComponent(dois.filter(askable).map((d) => `doi:${d}`).join(','))}&select=DOI,reference&rows=${dois.length}`);
  return Object.fromEntries(items.map((w) => [bareDoi(w.DOI), (w.reference || []).map(readCrossref).filter(Boolean).slice(0, MOST)]).filter(([, list]) => list.length));
}

/** 没有 DOI 的，按标题找一个 */
export async function doiOf(title) {
  const items = await crossref(`query.bibliographic=${encodeURIComponent(title.slice(0, 300))}&rows=3&select=DOI,title,subtitle`);
  const w = items.find((x) => same(title, clean(x.title?.[0])) || (x.subtitle?.[0] && same(title, clean(`${x.title?.[0]}: ${x.subtitle[0]}`))));
  return w ? bareDoi(w.DOI) : '';
}

const read = (w) => ({ title: clean(w.title), year: String(w.publication_year || ''), author: w.authorships ? (w.authorships[0] ? `${lastName(w.authorships[0].author.display_name)}${w.authorships.length > 1 ? ' et al.' : ''}` : '-') : '', doi: bareDoi(w.doi) });
const listOf = async (filter, n, more = '') => (await getJson(`${OPENALEX}?filter=${encodeURIComponent(filter)}&select=doi,title,publication_year${more}&per_page=${n}`))?.results || [];

/** 按编号问一篇（不扣额度），再把它引用的那些成批换成标题 */
async function cited(w) {
  const ids = (w?.referenced_works || []).map((x) => x.split('/').at(-1)).slice(0, MOST);
  const out = [];
  for (let i = 0; i < ids.length; i += 100) out.push(...(await listOf(`openalex:${ids.slice(i, i + 100).join('|')}`, 100)).map(read));
  return out.filter((r) => r.title);
}
export const fromOpenAlex = async (doi) => (askable(doi) ? cited(await getJson(`${OPENALEX}/doi:${encodeURIComponent(doi)}?select=referenced_works`)) : []);

/** 按标题搜，每次要扣免费额度。今天剩的不到一半就不搜了，留给看引用和作者用；这时返回 null */
let left = 1;
export async function searchOpenAlex(title) {
  if (left < 0.5) return null;
  const words = title.replace(/[^\p{L}\d\s-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  const got = await getJson(`${OPENALEX}?filter=${encodeURIComponent(`title.search:${words}`)}&select=title,referenced_works&per_page=3`, null, {}, { see: (h) => {
    const [now, all] = [Number(h.get('x-ratelimit-remaining')), Number(h.get('x-ratelimit-limit'))];
    if (all) left = now / all;
  } });
  return cited((got?.results || []).find((x) => same(title, clean(x.title)) && x.referenced_works?.length));
}

/** 一批 DOI → { doi: { title, year, author } }，查不到的是 null。author 为 true 时连作者一起问，数据大很多，只给常被引用的用 */
export async function titlesOf(dois, author = false) {
  const out = Object.fromEntries(dois.map((d) => [d, null]));
  const ask = dois.filter(askable);
  try {
    for (const w of await listOf(`doi:${ask.join('|')}`, 100, author ? ',authorships' : '')) if (bareDoi(w.doi) in out && w.title) out[bareDoi(w.doi)] = read(w);
  } catch (e) {
    if (e.code !== 'budget') throw e; // 额度用完了就全问 Crossref
  }
  const rest = ask.filter((d) => !out[d] && !d.startsWith('10.48550/')).slice(0, 50);
  if (rest.length) {
    for (const w of await crossref(`filter=${encodeURIComponent(rest.map((d) => `doi:${d}`).join(','))}&select=DOI,title,author,issued&rows=${rest.length}`)) {
      if (w.title?.[0] && bareDoi(w.DOI) in out) out[bareDoi(w.DOI)] = { title: clean(w.title[0]), year: String(w.issued?.['date-parts']?.[0]?.[0] || ''), author: w.author?.[0]?.family ? `${w.author[0].family}${w.author.length > 1 ? ' et al.' : ''}` : '-' };
    }
  }
  return out;
}
