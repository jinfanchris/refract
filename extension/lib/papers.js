// 联网查被引论文的信息。先查 OpenAlex（有作者单位），缺摘要或查不到时再用 Semantic Scholar 和 Crossref。
// 只发送被引论文的标题、DOI 或 arXiv 编号；查到的结果必须和参考文献里的标题对得上才采用。
import { getSettings } from './settings.js';

const fold = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/<[^>]+>/g, '');
const tokens = (s) => fold(s).match(/[\p{L}\d]+/gu) || [];

// 标题相似度 0–1；参考文献没能拆出标题时，看候选标题是不是整段出现在原文里
export function similarity(ref, title) {
  const a = tokens(title);
  if (!a.length) return 0;
  const joined = a.join('');
  if (joined.length > 14 && tokens(ref.raw).join('').includes(joined)) return a.length >= 3 ? 1 : 0.9;
  const b = tokens(ref.title);
  if (!b.length) return 0;
  if (joined === b.join('')) return 1;
  const rest = [...b];
  let hit = 0;
  for (const w of a) {
    const i = rest.indexOf(w);
    if (i >= 0) rest.splice(i, 1), hit++;
  }
  return (2 * hit) / (a.length + b.length);
}

function best(ref, list) {
  const scored = list.map((p) => {
    const s = similarity(ref, p.title);
    const years = ref.year && p.year ? Math.abs(Number(ref.year) - p.year) : 0;
    return { p, s, rank: s - Math.min(0.12, years * 0.03) + (p.institutions.length ? 0.05 : 0) + (p.abstract ? 0.03 : 0) + Math.min(0.03, Math.log10(1 + p.citations) / 100) };
  }).filter((x) => x.s >= 0.86).sort((x, y) => y.rank - x.rank);
  return scored[0]?.p || null;
}

const OA = 'https://api.openalex.org';

/** 用户自己的 OpenAlex 密钥放进请求头，不放网址里；没填或者字符不对就不带 */
async function withKey(url, headers) {
  if (new URL(url).origin !== OA) return null;
  const key = (await getSettings()).openalexKey.trim();
  return /^[\x21-\x7e]+$/.test(key) ? { ...headers, Authorization: `Bearer ${key}` } : null;
}

/** 填的密钥能不能用：{ state: 'ok' | 'bad' | 'pending', left, all }，left 和 all 是今天剩下的和总的额度（美元） */
export async function checkOpenAlexKey() {
  const url = `${OA}/works/doi:10.48550%2FarXiv.1706.03762?select=id`; // 按编号查，不扣额度
  const headers = await withKey(url, {});
  if (!headers) return { state: 'bad' };
  const res = await fetch(url, { headers, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000) });
  if (res.status === 401) return { state: 'bad' };
  if (res.status === 403) return { state: 'pending' };
  if (!res.ok) throw new Error(`OpenAlex ${res.status}`);
  const usd = (name) => (res.headers.has(name) ? Number(res.headers.get(name)) : null);
  return { state: 'ok', left: usd('x-ratelimit-remaining-usd'), all: usd('x-ratelimit-limit-usd') };
}

// OpenAlex 按编号查不限量，按标题和姓名搜索每天有免费额度，同一个网络共用；用完了等也没用，直接说几点恢复
function overBudget(res) {
  const wait = Number(res.headers.get('retry-after')) || 0;
  if (res.status !== 429 || wait < 60) return null;
  const time = new Date(Date.now() + wait * 1000).toLocaleTimeString(T.locale(), { hour: '2-digit', minute: '2-digit' });
  const name = new URL(res.url).host === 'api.openalex.org' ? 'OpenAlex' : new URL(res.url).host;
  return Object.assign(new Error(T`免费论文库 ${name} 今天的搜索额度用完了，${time} 恢复。这和你的模型额度无关。`), { code: 'budget' });
}

/** see 可以看返回的头；limit 是最多等多久 */
export async function getJson(url, signal, headers = {}, { see = null, limit: most = 12000 } = {}) {
  const limit = AbortSignal.timeout(most);
  let sent = (await withKey(url, headers)) || headers;
  const get = () => fetch(url, { headers: sent, signal: signal ? AbortSignal.any([signal, limit]) : limit, credentials: 'omit', referrerPolicy: 'no-referrer' });
  let res = await get();
  if (sent !== headers && [401, 403].includes(res.status)) {
    // 密钥不对或还没激活时，连不扣额度的查询也会被拒；不带密钥再查一次
    sent = headers;
    res = await get();
  }
  if (res.status === 429 && !overBudget(res)) {
    await new Promise((r) => setTimeout(r, 1500));
    res = await get();
  }
  see?.(res.headers);
  if (res.status === 404) return null;
  if (!res.ok) throw overBudget(res) || new Error(`${new URL(url).host} ${res.status}`);
  return res.json();
}

const clean = (s) => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const uniq = (list) => [...new Set(list.filter(Boolean))];
const bareDoi = (s) => (s || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
const arxivOf = (s) => (s || '').match(/(?:arxiv\.org\/(?:abs|pdf)\/|10\.48550\/arxiv\.)(\d{4}\.\d{4,5})/i)?.[1] || '';

// ---------- OpenAlex ----------

const FIELDS = 'id,doi,display_name,publication_year,authorships,primary_location,locations,cited_by_count,abstract_inverted_index';

function fromOpenAlex(w) {
  const words = [];
  for (const [word, at] of Object.entries(w.abstract_inverted_index || {})) at.forEach((i) => (words[i] = word));
  const sources = (w.locations || []).concat(w.primary_location || []).filter(Boolean);
  const venue = sources.map((l) => l.source).find((s) => s && s.type !== 'repository')?.display_name || '';
  // 大学、机构的论文库一般能直接下载，出版社的网站常常只让自己的网页取，排在后面
  const open = (l) => l.source?.type === 'repository';
  const pdfs = uniq([...sources.filter(open), ...sources.filter((l) => !open(l))].map((l) => l.pdf_url));
  return {
    title: clean(w.display_name),
    authors: (w.authorships || []).map((a) => a.author?.display_name).filter(Boolean),
    institutions: uniq((w.authorships || []).flatMap((a) => a.institutions?.map((i) => i.display_name) || [])),
    year: w.publication_year || 0,
    venue: clean(venue),
    abstract: clean(words.join(' ')).replace(/^abstract[:.\s]+/i, ''),
    citations: w.cited_by_count || 0,
    doi: bareDoi(w.doi),
    arxiv: sources.map((l) => arxivOf(l.landing_page_url) || arxivOf(l.pdf_url)).find(Boolean) || arxivOf(w.doi),
    pdf: pdfs[0] || '',
    pdfs,
    source: 'OpenAlex',
  };
}

async function openAlex(ref, signal) {
  const api = 'https://api.openalex.org/works';
  const id = ref.doi || (ref.arxiv && `10.48550/arXiv.${ref.arxiv}`);
  const direct = id && await getJson(`${api}/doi:${encodeURIComponent(id)}?select=${FIELDS}`, signal).then((w) => w && fromOpenAlex(w)).catch(() => null);
  const exact = direct && (similarity(ref, direct.title) >= 0.6 || !ref.title) ? direct : null;
  if (exact?.institutions.length && exact.abstract) return exact;
  const q = ref.title.replace(/[’‘]/g, "'").replace(/[^\p{L}\d'-]+/gu, ' ').trim();
  if (q.length < 8) return exact;
  const res = await getJson(`${api}?filter=title.search:${encodeURIComponent(q)}&per-page=8&select=${FIELDS}`, signal).catch((e) => {
    if (!exact || signal?.aborted) throw e;
    exact.partial = true; // 按编号已经查到了，只是没补全：先用着，过一天再补
  });
  const found = best(ref, (res?.results || []).map(fromOpenAlex));
  return exact ? merge(exact, found) : found;
}

// ---------- Semantic Scholar ----------

async function semanticScholar(ref, signal) {
  const fields = 'title,year,venue,authors.name,authors.affiliations,abstract,tldr,citationCount,externalIds,openAccessPdf';
  const api = 'https://api.semanticscholar.org/graph/v1/paper';
  const id = ref.arxiv ? `ARXIV:${ref.arxiv}` : ref.doi ? `DOI:${ref.doi}` : '';
  const url = id ? `${api}/${encodeURIComponent(id)}?fields=${fields}` : `${api}/search/match?query=${encodeURIComponent(ref.title)}&fields=${fields}`;
  if (!id && ref.title.length < 8) return null;
  const res = await getJson(url, signal);
  const w = res?.data ? res.data[0] : res;
  if (!w?.title) return null;
  const p = {
    title: clean(w.title), authors: (w.authors || []).map((a) => a.name), institutions: uniq((w.authors || []).flatMap((a) => a.affiliations || [])),
    year: w.year || 0, venue: /^arxiv/i.test(w.venue || '') ? '' : clean(w.venue), abstract: clean(w.abstract || w.tldr?.text), citations: w.citationCount || 0,
    doi: w.externalIds?.DOI || '', arxiv: w.externalIds?.ArXiv || '', pdf: w.openAccessPdf?.url || '', source: 'Semantic Scholar',
  };
  return similarity(ref, p.title) >= 0.86 ? p : null;
}

// ---------- Crossref：直接拿整条参考文献去匹配 ----------

async function crossref(ref, signal) {
  const res = await getJson(`https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(ref.raw.slice(0, 400))}&rows=3&select=title,author,container-title,issued,abstract,DOI,is-referenced-by-count,link`, signal);
  return best(ref, (res?.message?.items || []).map((w) => ({
    title: clean(w.title?.[0]), authors: (w.author || []).map((a) => clean(`${a.given || ''} ${a.family || a.name || ''}`)),
    institutions: uniq((w.author || []).flatMap((a) => (a.affiliation || []).map((x) => x.name))),
    year: w.issued?.['date-parts']?.[0]?.[0] || 0, venue: clean(w['container-title']?.[0]).replace(/&amp;/g, '&'),
    abstract: clean(w.abstract).replace(/^abstract[:.\s]*/i, ''), citations: w['is-referenced-by-count'] || 0, doi: w.DOI || '', arxiv: '', pdf: '', source: 'Crossref',
  })));
}

function merge(a, b) {
  if (!a || !b) return a || b;
  const out = { ...a, citations: Math.max(a.citations, b.citations) };
  for (const k of ['authors', 'institutions', 'year', 'venue', 'abstract', 'doi', 'arxiv', 'pdf']) if (!a[k] || a[k].length === 0) out[k] = b[k];
  out.pdfs = uniq([...(a.pdfs || [a.pdf]), ...(b.pdfs || [b.pdf])]);
  if (out.source !== b.source) out.source = `${a.source}、${b.source}`;
  return out;
}

// 几百人的作者名单只留前 20 个，记下总数
const compact = (p) => p && { ...p, authorCount: p.authors.length, authors: p.authors.slice(0, 20), institutions: p.institutions.slice(0, 12) };

/** 这篇论文能找到的全部 PDF 地址 */
export async function pdfsOf(ref) {
  const found = await Promise.allSettled([openAlex(ref), semanticScholar(ref)]);
  const list = found.map((r) => r.value).filter(Boolean);
  const arxiv = ref.arxiv || list.map((p) => p.arxiv).find(Boolean);
  return uniq([arxiv && `https://arxiv.org/pdf/${arxiv}`, ...list.flatMap((p) => p.pdfs || [p.pdf])]).filter((u) => /^https?:/.test(u));
}

/** 返回 { info, sure }。info 为 null 表示没查到；sure 为 false 表示有的论文库没查成，过一阵值得再查。全都没查成就抛错 */
export async function lookupPaper(ref, signal) {
  if (!ref.authors && ref.url && !ref.doi && !ref.arxiv) return { info: null, sure: true }; // 网页、软件之类的条目
  let answered = 0;
  let failure = null;
  const query = async (source, known) => {
    try {
      const got = await source({ ...ref, doi: ref.doi || known?.doi || '', arxiv: ref.arxiv || known?.arxiv || '' }, signal);
      answered++;
      return got;
    } catch (e) {
      if (signal?.aborted) throw e;
      failure = e;
      return null;
    }
  };
  let found = await query(openAlex);
  if (!found?.abstract || !found.authors.length) {
    // 后两家同时查，免得一家限流时干等
    const [s2, cr] = await Promise.all([query(semanticScholar, found), found ? null : query(crossref)]);
    found = merge(found, merge(s2, cr));
  }
  if (!answered) throw failure;
  return { info: compact(found), sure: !failure && !found?.partial };
}
