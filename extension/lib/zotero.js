// 从本机正在运行的 Zotero 读文件夹和论文信息。用的是 Zotero 自带的只读接口，不碰它的数据库，也不改动里面的内容。
const BASE = 'http://127.0.0.1:23119/api/users/0/';
// 会当成论文的条目。单独的附件、笔记、软件这些没有论文信息，不要
const PAPERS = new Set(['conferencePaper', 'journalArticle', 'preprint', 'report', 'thesis', 'book', 'bookSection', 'manuscript', 'document', 'webpage', 'standard', 'magazineArticle', 'presentation']);

async function get(path) {
  let res;
  try {
    // Zotero 不理浏览器发来的请求，除非带着这个头
    res = await fetch(BASE + path, { headers: { 'Zotero-Allowed-Request': '1' }, credentials: 'omit', signal: AbortSignal.timeout(60000) });
  } catch {
    throw Object.assign(new Error(T`没有连上 Zotero。先打开 Zotero，再点一次。`), { code: 'closed' });
  }
  if (res.status === 403) throw Object.assign(new Error(T`Zotero 还没有允许读取。按上面说的勾选以后，再点一次。`), { code: 'off' });
  if (!res.ok) throw new Error(T`Zotero 没有给出数据（${res.status}）`);
  const list = await res.json();
  return list.map((x) => ({ ...x.data, key: x.key }));
}

const text = (s) => String(s ?? '').replace(/<\/?(i|b|sub|sup|span)\b[^>]*>/gi, '').replace(/[\ufb00-\ufb06]/g, (c) => c.normalize('NFKC')).replace(/\s+/g, ' ').trim();
const link = (s) => (/^https?:\/\/\S+$/i.test(s || '') ? s : '');

function convert(d) {
  const extra = String(d.extra || '');
  const doi = String(d.DOI || extra.match(/^DOI:\s*(\S+)/im)?.[1] || '').replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '').trim();
  const url = link(d.url);
  const arxiv = [doi.match(/10\.48550\/arxiv\.(.+)/i)?.[1], url.match(/arxiv\.org\/(?:abs|pdf|html)\/([^?#]+)/i)?.[1], d.archiveID, extra.match(/arXiv:\s*(\S+)/i)?.[1], d.publicationTitle?.match(/arXiv:(\S+)/i)?.[1], d.reportNumber]
    .map((s) => String(s || '').replace(/^arXiv:/i, '').replace(/(v\d+)?(\.pdf)?$/, '')).find((s) => /^(\d{4}\.\d{4,5}|[a-z-]+(\.[A-Z]{2})?\/\d{7})$/.test(s)) || '';
  const paper = /^10\.\d{4,9}\/\S+$/.test(doi) && !/^10\.48550\//.test(doi) ? doi : '';
  return {
    title: text(d.title), doi: paper, arxiv, url,
    authors: (d.creators || []).filter((c) => c.creatorType === 'author').map((c) => text(c.name || `${c.firstName || ''} ${c.lastName || ''}`)).filter(Boolean),
    year: Number(String(d.date || '').match(/\b(19[5-9]\d|20[0-4]\d)\b/)?.[1]) || '',
    venues: [d.conferenceName, d.proceedingsTitle, d.publicationTitle, d.bookTitle, d.journalAbbreviation].map(text).filter(Boolean),
    abs: text(d.abstractNote), added: Date.parse(d.dateAdded) || Date.now(), folders: d.collections || [],
  };
}

/** titleKey 用来认出 Zotero 里重复的条目，合成一篇，文件夹都留着 */
export async function readZotero(titleKey) {
  const [all, items] = await Promise.all([get('collections'), get('items/top')]);
  const kids = (parent) => all.filter((c) => (c.parentCollection || '') === parent && !c.deleted).sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }));
  const folders = [];
  const walk = (parent, depth) => {
    for (const c of kids(parent)) {
      const at = folders.push({ key: c.key, name: text(c.name), parent, leaf: true }) - 1;
      if (depth < 20) walk(c.key, depth + 1);
      folders[at].leaf = folders.length === at + 1;
    }
  };
  walk('', 0);

  const real = items.filter((d) => PAPERS.has(d.itemType) && text(d.title));
  const papers = [];
  const seen = new Map();
  for (const p of real.map(convert)) {
    const t = titleKey(p.title);
    const names = [p.arxiv && `a:${p.arxiv}`, p.doi && `d:${p.doi.toLowerCase()}`, t.length >= 20 && `t:${t}`].filter(Boolean);
    const twin = names.map((n) => seen.get(n)).find(Boolean);
    if (twin) {
      for (const k of ['doi', 'arxiv', 'url', 'year', 'abs']) twin[k] ||= p[k];
      if (p.authors.length > twin.authors.length) twin.authors = p.authors;
      twin.venues.push(...p.venues);
      twin.folders = [...new Set([...twin.folders, ...p.folders])];
      twin.added = Math.min(twin.added, p.added);
    } else papers.push(p);
    names.forEach((n) => seen.set(n, seen.get(n) || twin || p));
  }
  return { folders, papers, twins: real.length - papers.length, skipped: items.filter((d) => !['note', 'annotation'].includes(d.itemType)).length - real.length };
}
