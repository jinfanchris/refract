// 论文发表在哪：先看论文首页，再查论文库；级别直接查 venues.js 里整理好的表，不联网。
import { VENUES } from './venues.js';
import { getJson, similarity } from './papers.js';

const fold = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&amp;/g, '&');
const FILLER = new Set('a an the of on and for in to at with by from proceedings proceeding proc annual international intl conference conf symposium symp ieee acm ieee/acm acm/ieee usenix ifip aaai/acm joint edition companion volume part main track papers paper'.split(' '));
/** 去掉年份、届数和套话后的词，用来比较全名 */
const core = (s) => fold(s).toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/['’]\d\d\b|\b(19|20)\d\d\b|\b\d+(st|nd|rd|th)\b/g, ' ').replace(/\b(twenty|thirty|forty|fifty|sixty)?[- ]?(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\w+teenth|\w+tieth)\b/g, ' ')
  .replace(/&/g, ' and ').split(/[^a-z0-9/]+/).filter((w) => w && !FILLER.has(w)).map((w) => (w.length > 4 ? w.replace(/s$/, '') : w));

// 每行：通用缩写|全名|别的叫法（分号分开）|DBLP 编号（逗号分开）|CCF|CORE
const TABLE = VENUES.trim().split('\n').map((line) => {
  const [abbr, full, also, dblp, ccf, rank] = line.split('|');
  const keys = dblp ? dblp.split(',') : [];
  const names = [full, ...also.split(';').filter((x) => x.includes(' '))];
  return { abbr, full, also: also.split(';').filter(Boolean), keys, ccf, core: rank, journal: keys.length > 0 && keys.every((k) => k.startsWith('journals/')), names: names.map((n) => core(n).join(' ')).filter(Boolean) };
});
// 同名的以排在前面的为准（表里 CCF 的在前）
const first = (pairs) => new Map(pairs.reverse());
// 期刊和会议可能同名：Machine Learning 是期刊，International Conference on Machine Learning 是 ICML
const [journals, meetings] = [true, false].map((kind) => first(TABLE.filter((v) => v.journal === kind).flatMap((v) => v.names.map((n) => [n, v]))));
const byDblp = first(TABLE.flatMap((v) => v.keys.map((k) => [k, v])));
const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const byAbbr = new Map();
for (const v of TABLE) for (const a of [v.abbr, ...v.also]) byAbbr.set(plain(a), [...(byAbbr.get(plain(a)) || []), v]);

const byId = new Map(TABLE.map((v) => [`venue:${plain(v.abbr)}`, v]).reverse());
/** 给会议标签补上别名和全名，搜索、筛选和提示用 */
export const describeVenue = (label) => {
  const v = byId.get(label.id);
  return v ? { ...label, also: v.also.filter((x) => !x.includes(' ')), full: v.full } : label;
};
const SIDE = /\b(workshops?|companion|adjunct|posters?|demos?|demonstrations?|tutorials?|doctoral|extended abstracts|findings|co-located)\b/i;
const MEETING = /\b(conference|symposium|workshops?|meeting|proceedings|proc|congress|usenix)\b/i;
const JOURNAL = /\b(journal|transactions|trans|letters|lett|magazine|mag|review|rev|newsletter|surveys|notices|communications of)\b/i;

/** 名字 → 表里的一行。side 表示是附属的研讨会、海报之类，不算这个会的级别 */
export function matchVenue(name) {
  const hit = lookUp(name);
  // HotNets 自己就是研讨会，Surveys & Tutorials 的刊名里就有 tutorials，这些不算附属
  return hit?.side && SIDE.test(hit.venue.full) ? { ...hit, side: '' } : hit;
}

function lookUp(name) {
  if (!name) return null;
  const text = fold(name);
  const side = /\bfindings\b/i.test(text) ? ' Findings' : /workshop/i.test(text) ? ' W' : SIDE.test(text) ? ' Companion' : '';
  const words = core(text);
  const [one, two] = MEETING.test(text) ? [meetings, journals] : [journals, meetings];
  const whole = one.get(words.join(' ')) || two.get(words.join(' '));
  if (whole && words.length) return { venue: whole, side };
  const isJournal = JOURNAL.test(text);
  // 缩写：括号里的，或者名字里全大写、大小写混排的词
  const marks = [...text.matchAll(/\(([^)]+)\)/g)].flatMap((m) => [m[1], ...m[1].split(/[\s,/]+/)]).concat(text.split(/[\s,:;()]+/).filter((w) => /[A-Z].*[A-Z]/.test(w)), text.trim());
  for (const m of marks) {
    const key = plain(m.replace(/['’ ]*(19|20)?\d\d$/, ''));
    // 名字明写是期刊时不能认成同名的会议，例如 SIGCOMM Computer Communication Review
    const all = byAbbr.get(key) || [];
    const kin = all.filter((v) => v.journal === isJournal);
    const exact = key === plain(text.replace(/['’ ]*(19|20)?\d\d$/, ''));
    const hits = kin.length ? kin : isJournal && !exact ? [] : all;
    if (!hits.length || key.length < 2) continue;
    // 同一个缩写可能是几个会，全名对得上才算
    const near = (v) => core(v.full).filter((w) => words.includes(w)).length;
    const best = hits.sort((a, b) => near(b) - near(a))[0];
    if ((hits.length === 1 && key.length > 2) || near(best) >= 2 || exact) return { venue: best, side };
  }
  // 全名夹在更长的名字里
  if (words.length >= 3) {
    const line = ` ${words.join(' ')} `;
    const inside = TABLE.flatMap((v) => (v.journal && !isJournal ? [] : v.names.filter((n) => n.split(' ').length >= 3 && line.includes(` ${n} `)).map((n) => [n.length, v]))).sort((x, y) => y[0] - x[0])[0];
    if (inside && (inside[1].journal || !isJournal)) return { venue: inside[1], side };
  }
  return null;
}

const MONTH = '(?:Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec)';
const yearOf = (s) => Number(String(s || '').match(/\b(19[5-9]\d|20[0-4]\d)\b/)?.[1]) || 0;
const full = (yy) => (Number(yy) > 60 ? 1900 : 2000) + Number(yy);

const USENIX = { usenixsecurity: 'USENIX Security', sec: 'USENIX Security', atc: 'USENIX ATC' };
/** 网址里写着会议和年份的几个来源，不用查 */
export function fromUrl(url) {
  const found = (name, year) => {
    const hit = matchVenue(name);
    return hit ? { ...hit, year: Number(year) } : null;
  };
  let m = url.match(/usenix\.org\/(?:system\/files\/(?:conference\/)?|conference\/)([a-z]+)(\d\d)(?:[a-z]*)?[-/_]/i);
  if (m) return found(USENIX[m[1].toLowerCase()] || m[1].toUpperCase(), full(m[2]));
  m = url.match(/thecvf\.com\/content[_/](cvpr|iccv|wacv)_?(\d{4})(W|_workshops)?/i);
  if (m) return found(`${m[1].toUpperCase()}${m[3] ? ' Workshops' : ''}`, m[2]);
  m = url.match(/aclanthology\.org\/(\d{4})\.(findings-)?(acl|emnlp|naacl|eacl|coling|tacl)\b/i);
  if (m) return found(`${m[2] ? 'Findings ' : ''}${m[3].toUpperCase()}`, m[1]);
  m = url.match(/(?:proceedings\.neurips|papers\.nips)\.cc\/paper(?:_files\/paper)?\/(\d{4})\//i);
  return m ? found('NeurIPS', m[1]) : null;
}

/** 只查自带的表，不联网：网址，或者一串会议、期刊的名字。返回和 findVenue 里一样的 venue */
export function venueOf({ url = '', names = [], year = 0 }) {
  const hit = fromUrl(url) || names.map((n) => matchVenue(n)).find(Boolean);
  if (!hit) return null;
  const { venue, side } = hit;
  return { id: `venue:${plain(venue.abbr)}`, name: venue.abbr, year: hit.year || year || yearOf(names.join(' ')), ...(side ? { side } : { ccf: venue.ccf, core: venue.core }) };
}

/** 首页上写明的发表信息：ACM 的 “SIGCOMM ’18, August 20–25”、“Published as a conference paper at ICLR 2021”、页眉的期刊名 */
export function fromHead(head) {
  const text = fold(head).replace(/\s+/g, ' ').slice(0, 9000);
  const found = (name, year) => {
    const hit = matchVenue(name);
    return hit && year ? { ...hit, year } : null;
  };
  for (const m of text.matchAll(new RegExp(`([A-Z][\\w&/+ -]{1,24}?) ?['’] ?(\\d\\d)\\b ?(?:Companion|Adjunct)?,? {1,2}(?:${MONTH}|\\d{1,2}[ -–])`, 'g'))) {
    const words = m[1].trim().split(' ');
    for (let i = 0; i < words.length; i++) {
      const hit = found(words.slice(i).join(' '), full(m[2]));
      if (hit) return hit;
    }
  }
  // USENIX 封面上的网址；PMLR 的页脚
  const cover = text.match(/https?:\/\/www\.usenix\.org\/conference\/\S+/i);
  const byUrl = cover && fromUrl(cover[0]);
  if (byUrl) return byUrl;
  const pmlr = text.match(/Proceedings of the \d+ ?(?:st|nd|rd|th)? ?(International Conference on [A-Z][A-Za-z ]+?)(?: \(\w+\))?, .{0,80}?PMLR \d+[,:] ?.{0,16}?((?:19|20)\d\d)/);
  if (pmlr) {
    const hit = found(pmlr[1], Number(pmlr[2]));
    if (hit) return hit;
  }
  const said = text.match(/\b(?:Published|Accepted|To appear|Appears?|Presented|Proceedings of|In Proc\.?)\b[^.]{0,40}?\b(?:at|in|by|to|the|of)\b (.{3,160}?)\b((?:19|20)\d\d)\b/i);
  if (said) {
    const hit = found(said[1], Number(said[2]));
    if (hit) return hit;
  }
  for (const m of text.matchAll(/((?:Conference|Symposium|Proceedings|Workshop)\b[^.]{5,140}?\(([A-Z][\w-]{2,12}) ['’]?((?:20)?\d\d)\))/g)) {
    const hit = found(`${m[1]} (${m[2]})`, m[3].length === 2 ? full(m[3]) : Number(m[3]));
    if (hit) return hit;
  }
  const journal = text.slice(0, 600).match(/\b(IEEE(?:\/ACM)? (?:TRANSACTIONS|JOURNAL)[A-Z ,&-]{5,80}?),? (?:VOL|V OL)/);
  return journal ? found(journal[1], yearOf(text.slice(0, 600))) : null;
}

// ---------- 论文库 ----------

const bare = (doi) => (doi || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
const same = (title, other) => !title || similarity({ raw: title, title }, other || '') >= 0.86;

const placeOf = (w) => ({ names: [w.event?.acronym, ...(w['container-title'] || []), w.event?.name].filter((n) => n && !/^lecture notes/i.test(n)), short: w['short-container-title']?.[0] || '', year: yearOf(w.event?.start?.['date-parts']?.[0]?.[0]) || w.issued?.['date-parts']?.[0]?.[0] || 0 });

async function crossref(doi, title) {
  const w = (await getJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}`))?.message;
  return w && same(title, w.title?.[0]) ? placeOf(w) : null;
}

/** 没有 DOI 时按标题找。同一篇的预印本不算 */
async function crossrefTitle(title) {
  if (title.length < 12) return null;
  const items = (await getJson(`https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(title.slice(0, 300))}&rows=5&select=title,subtitle,container-title,short-container-title,event,issued,DOI,type`))?.message?.items || [];
  const w = items.find((x) => x.type !== 'posted-content' && x['container-title']?.length && (same(title, x.title?.[0]) || same(title, `${x.title?.[0]}: ${x.subtitle?.[0]}`)));
  return w ? { ...placeOf(w), doi: bare(w.DOI) } : null;
}

async function semanticScholar({ title, doi, arxiv }) {
  const fields = 'title,year,venue,publicationVenue,journal,externalIds';
  const api = 'https://api.semanticscholar.org/graph/v1/paper';
  const id = doi ? `DOI:${doi}` : arxiv ? `ARXIV:${arxiv}` : '';
  const res = await getJson(id ? `${api}/${encodeURIComponent(id)}?fields=${fields}` : `${api}/search/match?query=${encodeURIComponent(title)}&fields=${fields}`);
  const w = res?.data ? res.data[0] : res;
  if (!w?.title || !same(title, w.title)) return null;
  const dblp = w.externalIds?.DBLP || '';
  const stream = dblp.split('/').slice(0, 2).join('/');
  const names = [w.venue, w.journal?.name, w.publicationVenue?.name].filter((n) => n && !/^arxiv/i.test(n));
  return { dblp: /^journals\/corr/.test(stream) ? '' : stream, names, short: '', doi: bare(w.externalIds?.DOI), year: full(dblp.match(/(\d\d)[a-z]*$/)?.[1] ?? NaN) || w.year || 0 };
}

async function openAlex({ title, doi, arxiv }) {
  const api = 'https://api.openalex.org/works';
  const select = 'select=title,doi,publication_year,locations';
  const id = doi || (arxiv && `10.48550/arXiv.${arxiv}`);
  const q = title.replace(/[^\p{L}\d'-]+/gu, ' ').trim();
  const list = [
    ...(id ? [await getJson(`${api}/doi:${encodeURIComponent(id)}?${select}`)] : []),
    ...(q.length > 12 ? (await getJson(`${api}?filter=title.search:${encodeURIComponent(q)}&per-page=5&${select}`))?.results || [] : []),
  ].filter((w) => w && same(title, w.title));
  const places = list.flatMap((w) => (w.locations || []).map((l) => ({ l, w }))).filter(({ l }) => l.source ? l.source.type !== 'repository' : l.raw_source_name && !/arxiv/i.test(l.raw_source_name));
  if (!places.length) return null;
  const { l, w } = places[0];
  return { names: places.flatMap((x) => [x.l.raw_source_name, x.l.source?.display_name]).filter(Boolean), short: '', doi: bare(l.landing_page_url?.match(/doi\.org\/(10\..+)$/)?.[1] || (/10\.48550/i.test(w.doi || '') ? '' : w.doi)), year: w.publication_year || 0 };
}

/** 作者在 arXiv 上写的备注：“Accepted at SIGCOMM 2024” */
async function arxivNote({ arxiv }) {
  const res = await fetch(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxiv)}`, { credentials: 'omit', signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`arXiv ${res.status}`);
  const xml = await res.text();
  const tag = (t) => xml.match(new RegExp(`<arxiv:${t}[^>]*>([^<]+)<`))?.[1].replace(/\s+/g, ' ').trim() || '';
  const note = /submitted|under review|preprint/i.test(tag('comment')) && !/accepted/i.test(tag('comment')) ? '' : tag('comment');
  const names = [tag('journal_ref'), ...note.split(/[;.]\s|, (?=\d+ (?:pages|figures))/)].filter((s) => yearOf(s) || /['’]\d\d/.test(s));
  return { names, noteOnly: true, short: '', doi: tag('doi'), year: 0 };
}

const shortName = (name, short) => {
  const s = (short || name.match(/\(([A-Z][\w&-]{1,12})\)/)?.[1] || name).replace(/^(proceedings of (the )?|the |ieee |acm )+/i, '').replace(/\b(19|20)\d\d\b/g, '').replace(/&amp;/g, '&').trim();
  if (s.length <= 18) return s;
  const caps = s.split(/[\s-]+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join('');
  return caps.length >= 2 && caps.length <= 8 ? caps : `${s.slice(0, 16)}…`;
};

/**
 * paper: { title, doi, arxiv, url, head: 首页文字, meta: { venue, year } }
 * 返回 { venue: { id, name, year, ccf, core } | null, sure }。sure 为 false 表示有的论文库没查成，过一阵再查
 */
export async function findVenue(paper) {
  const done = ({ venue, side, year }, sure = true) => ({ sure, venue: { id: `venue:${plain(venue.abbr)}`, name: venue.abbr, year, ...(side ? { side } : { ccf: venue.ccf, core: venue.core }) } });
  const head = fromUrl(paper.url || '') || fromHead(paper.head || '');
  // 有的预印本里留着模板的示例（“SIGCOMM’18, August 21-23, 2018, Budapest”）：比放上 arXiv 还早两年以上的不信
  const posted = Number(paper.arxiv?.match(/^(\d\d)\d\d\./)?.[1] ?? NaN);
  if (head && !(head.year < full(posted) - 1)) return done(head);
  const meta = paper.meta?.venue && matchVenue(paper.meta.venue);
  if (meta) return done({ ...meta, year: yearOf(paper.meta.year) || yearOf(paper.meta.venue) });

  let doi = /10\.48550/i.test(paper.doi || '') ? '' : bare(paper.doi);
  let failed = false;
  let other = paper.meta?.venue ? { name: paper.meta.venue, short: '', year: yearOf(paper.meta.year) } : null;
  const asked = new Set();
  const steps = [
    () => doi && crossref(doi, paper.title),
    () => semanticScholar({ ...paper, doi }),
    () => paper.arxiv && arxivNote(paper),
    () => !doi && crossrefTitle(paper.title || ''),
    () => openAlex({ ...paper, doi }),
    () => doi && !asked.has(doi) && crossref(doi, paper.title),
  ];
  for (const step of steps) {
    const before = doi;
    const got = await Promise.resolve().then(step).catch(() => {
      failed = true;
      return null;
    });
    asked.add(before);
    if (!got) continue;
    doi ||= /10\.48550/i.test(got.doi || '') ? '' : got.doi || '';
    const known = byDblp.get(got.dblp);
    const hits = got.names.map(matchVenue).filter(Boolean);
    // 研讨会、海报只要有一处写明就算
    const hit = hits.find((h) => h.side) || hits[0] || (known && { venue: known, side: '' });
    const year = (hit && got.names.map((n) => yearOf(n) || full(n.match(/['’](\d\d)\b/)?.[1] ?? NaN)).find(Boolean)) || got.year;
    if (hit && year) return done({ ...hit, year });
    if (!other && got.names.length && !got.noteOnly) other = { name: got.names.at(-1), short: got.short, year: got.year };
    else if (other && got.short && !other.short) other.short = got.short;
  }
  if (other?.year) {
    const name = shortName(other.name, other.short);
    return { sure: !failed, venue: { id: `venue:${plain(name)}`, name, year: other.year } };
  }
  const month = paper.arxiv?.match(/^(\d\d)\d\d\./)?.[1];
  // 预印本以后可能发表，所以不算查定
  return { sure: false, preprint: !failed, venue: month ? { id: 'venue:arxiv', name: 'arXiv', year: full(month) } : null };
}
