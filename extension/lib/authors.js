// 查作者：OpenAlex 给编号、单位和引用数，Wikidata 和 ORCID 给个人主页、Google Scholar。都不用模型。
// 只发送论文的编号或标题、作者的姓名或编号。
import { getJson, similarity } from './papers.js';

const OA = 'https://api.openalex.org';
const fold = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const words = (s) => fold(s).match(/[\p{L}'’-]+/gu) || [];
const tail = (url) => (url || '').split('/').pop();
const quiet = (p) => p.catch(() => null);

// “Handley, Mark” → “Mark Handley”；“Aidan N.Gomez” → “Aidan N. Gomez”
const natural = (s) => (s || '').replace(/^([^,]+),\s*([^,]+)$/, '$2 $1').replace(/\.(?=\p{L}{2})/gu, '. ').trim();

/** 一篇论文的作者名单：{ people: [{ name, id, orcid, at }], partial }，at 是单位。partial 表示 OpenAlex 没查成，名单里缺编号，过一阵要再查 */
export async function authorsOf(ref) {
  const select = 'select=display_name,authorships';
  const doi = ref.doi || (ref.arxiv && `10.48550/arXiv.${ref.arxiv}`);
  let partial = false;
  const tryIt = (p) => p.catch(() => void (partial = true));
  let work = doi && await tryIt(getJson(`${OA}/works/doi:${encodeURIComponent(doi)}?${select}`));
  if (!work?.authorships?.length && (ref.title || '').length > 12) {
    const q = ref.title.replace(/[^\p{L}\d'-]+/gu, ' ').trim();
    const found = await tryIt(getJson(`${OA}/works?filter=title.search:${encodeURIComponent(q)}&per-page=5&${select}`));
    work = (found?.results || []).filter((w) => w.authorships.length && similarity(ref, w.display_name || '') >= 0.86)[0];
  }
  if (work?.authorships?.length) {
    return { partial: false, people: work.authorships.slice(0, 80).map((a) => ({
      name: natural(a.raw_author_name) || a.author.display_name, id: tail(a.author.id), orcid: tail(a.author.orcid), at: a.institutions?.[0]?.display_name || '',
    })) };
  }
  if (!ref.arxiv) return { partial, people: [] };
  // 刚发布的论文 OpenAlex 还没收录，至少从 arXiv 拿到名字
  const res = await fetch(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(ref.arxiv)}`, { credentials: 'omit', signal: AbortSignal.timeout(12000) });
  return { partial, people: [...(await res.text()).matchAll(/<author>\s*<name>([^<]+)<\/name>/g)].slice(0, 80).map((m) => ({ name: m[1].trim(), id: '', orcid: '', at: '' })) };
}

/** 按名字在名单里找人：全名一样最好，其次姓和首字母都对得上 */
export function pick(people, name) {
  const full = words(name).join(' ');
  const [first, last] = [words(name)[0] || '', words(name).at(-1) || ''];
  return people.find((p) => words(p.name).join(' ') === full)
    || people.find((p) => {
      const w = words(p.name);
      return w.at(-1) === last && w[0]?.[0] === first[0];
    }) || null;
}

const WD = 'https://www.wikidata.org/w/api.php?format=json&origin=*';
const wd = (query) => getJson(`${WD}&${query}`, null, { 'Api-User-Agent': 'Refract/1.0 (https://github.com/z3roll/refract; one lookup per click)' });

// 先按编号找；编号没登记的再按姓名找，只有恰好一位学者叫这个名字才采用，并标明是按姓名匹配的
async function wikidata(id, orcid, name) {
  const search = async (q) => ((await wd(`action=query&list=search&srlimit=5&srsearch=${encodeURIComponent(q)}`))?.query?.search || []).map((r) => r.title);
  const load = async (ids) => (ids.length ? Object.values((await wd(`action=wbgetentities&props=claims|labels&languages=en|mul&ids=${ids.join('|')}`))?.entities || {}) : []);
  const value = (list, p) => list.map((e) => e.claims?.[p]?.[0]?.mainsnak?.datavalue?.value).find(Boolean) || '';
  const read = (list) => ({ gs: value(list, 'P1960'), web: value(list, 'P856'), dblp: value(list, 'P2456') });
  const codes = [orcid && `P496=${orcid}`, id && `P10283=${id}`].filter(Boolean).join('|');
  const byId = codes ? read(await load(await search(`haswbstatement:${codes}`))) : {};
  if (byId.gs || byId.web) return byId;
  const same = (await load(await search(`"${name.replace(/["\\\\]/g, '')}" haswbstatement:P31=Q5 haswbstatement:P1960`)))
    .filter((e) => Object.values(e.labels || {}).some((l) => fold(l.value) === fold(name)));
  return same.length === 1 ? { ...read(same), guess: true } : byId;
}

async function orcidLinks(orcid) {
  if (!orcid) return [];
  const res = await fetch(`https://pub.orcid.org/v3.0/${orcid}/researcher-urls`, { headers: { Accept: 'application/json' }, credentials: 'omit', signal: AbortSignal.timeout(12000) });
  if (!res.ok) return [];
  return ((await res.json())['researcher-url'] || []).map((u) => ({ name: u['url-name'] || '', url: u.url?.value || '' })).filter((u) => /^https?:/.test(u.url));
}

/** person 是 authorsOf 名单里的一项。guess 为 true 表示只按姓名搜到的，可能是同名的人 */
export async function authorInfo(person) {
  const select = 'select=id,display_name,orcid,works_count,cited_by_count,summary_stats,last_known_institutions,topics';
  let guess = false;
  let a = person.id && await quiet(getJson(`${OA}/authors/${person.id}?${select}`));
  if (!a) {
    const found = await getJson(`${OA}/authors?search=${encodeURIComponent(person.name)}&per-page=5&${select}`);
    a = pick((found?.results || []).map((x) => ({ ...x, name: x.display_name })), person.name);
    guess = true;
  }
  const id = tail(a?.id);
  const orcid = tail(a?.orcid) || person.orcid;
  let partial = false; // 有的地方没查成，过一阵再查
  const [wiki, links, works] = await Promise.all([
    wikidata(id, orcid, a?.display_name || person.name).catch(() => void (partial = true)), quiet(orcidLinks(orcid)),
    id ? getJson(`${OA}/works?filter=author.id:${id}&sort=cited_by_count:desc&per-page=5&select=display_name,publication_year,cited_by_count,doi`).catch(() => void (partial = true)) : null,
  ]);
  const scholar = wiki?.gs ? `https://scholar.google.com/citations?user=${wiki.gs}` : (links || []).find((l) => /scholar\.google/.test(l.url))?.url || '';
  const social = /scholar\.google|researchgate|linkedin|twitter|x\.com|scopus|publons|webofscience|orcid|dblp|semanticscholar|github\.com/i;
  return {
    name: a?.display_name || person.name, id, orcid, guess: guess && Boolean(a),
    institutions: [...new Set([person.at, ...(a?.last_known_institutions || []).map((i) => i.display_name)].filter(Boolean))].slice(0, 4),
    works: a?.works_count || 0, cited: a?.cited_by_count || 0, h: a?.summary_stats?.h_index || 0,
    topics: (a?.topics || []).slice(0, 5).map((t) => t.display_name),
    homepage: wiki?.web || (links || []).find((l) => !social.test(l.url))?.url || '',
    partial, byName: Boolean(wiki?.guess), scholar, dblp: wiki?.dblp ? `https://dblp.org/pid/${wiki.dblp}` : '',
    top: (works?.results || []).map((w) => ({ title: w.display_name, year: w.publication_year, cited: w.cited_by_count, doi: (w.doi || '').replace('https://doi.org/', '') })),
  };
}
