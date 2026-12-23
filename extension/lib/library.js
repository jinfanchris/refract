// 文献库：给零散的段落缓存加一层“哪篇论文用到了哪些”的索引，方便列出、打开和清理。
//
// chrome.storage.local 里的记录：
//   library   { [id]: { id, title, authors, authorCount, year, doi, name, added, at, size, rank, folder, also, tags, gist, labels, labelOff, scan, formats: { pdf|html|page: { url, total, done } } } }
//             doi 是 id 不是 DOI 的论文（例如用 arXiv 编号的）发表版的 DOI
//             page 是论文主页：从引用里加进来、又没有公开 PDF 的论文先记着它
//             era 是最近一次整体导入的时间，和别的电脑同步时据此决定谁覆盖谁
//             rank 是排列顺序，小的在前；打开论文不会改变它。mod 是内容上次改动的时间，备份据此判断要不要更新
//   layoutMod 文件夹和摆放位置上次改动的时间
//             labels [{ id, text, url, own }]，text 接在标签名后面（会议标签的年份），own 表示这个自动标签是用户手动加的；
//             labelOff 是用户从这篇上拿掉的自动标签；
//             scan { until, open, auto }：自动标签查过了，until 是该再查的时间，open 是看正文里的代码和数据集时用的规则版本，
//             auto 是上次自动认出来的全部标签，误删以后靠它找回来
//   folders   [{ id, name, parent, folded }]，parent 是上一级的 id，没有就是最外层；论文的 folder 空着就是未分类。
//             一篇可以放在几个文件夹里：folder 是第一个，also 是其余的 [id]
//   labels    [{ id, name, color, side, gone }]，自动标签的 id 形如 ccf:a、core:a*、venue:sigcomm、dataset、github，
//             用户自己建的是 u:…；side 是 left 或 right；gone 是用户删掉的自动标签
//   g:<id>    { abs, notes, refs: [参考文献标题…], info: { 标题: '年份|作者|DOI' }, dois: [只知道 DOI 的…], from, until }，知识库页面算论文之间的关系用。
//             from 是参考文献从哪来的：paper 从论文里读的（以前存下的没有 from，也是），crossref、openalex 是公开论文库给的；
//             until 是哪里都没查到时，到什么时候再查
//   titles    { DOI: '年份|作者|标题' }，上面 dois 里的那些是什么；查不到的是空的。作者 '' 是还没问，'-' 是没有
//   trash     回收站 { [id]: 和 library 里一样的记录，多一个 gone: 删除时间 }，它的 k:、g:、c: 都还留着
//   recent    浏览记录 { [id]: { …和 library 里一样的记录, seen: 最后一次打开的时间 } }，只留 24 小时，不进备份。
//             写过笔记的（noted）不会过期。已经在文献库里的只记 { id, seen }。没进文献库的，译文、摘要、解释也照常放在 c:、k:、g: 里，过期时一起删
//   k:<id>    { t: { "pdf|claude|sonnet|简体中文": [译文的键…] }, o: { 同上: [每个键是文中第几段] }, x: [引用信息、解释的键…] }
//   c:<哈希>  一段译文，或一次解释
//   r:<哈希>  一篇被引论文：{ info, at, retry, about: { 语言: 介绍 } }
// 译文只存一份，几篇论文共用时各自记下键，删到没人用了才真正删掉。
import { keyFor } from './cache.js';

const store = chrome.storage.local;
const enc = new TextEncoder();
const bytes = (v) => enc.encode(typeof v === 'string' ? v : JSON.stringify(v)).length;

// 所有“读出来改了再写回去”的操作排队执行，互不覆盖
let chain = Promise.resolve();
export const serial = (fn) => (chain = chain.then(fn, fn));

export const readLibrary = async () => (await store.get('library')).library || {};
export const readTrash = async () => (await store.get('trash')).trash || {};
const readRecent = async () => (await store.get('recent')).recent || {};
/** 文献库里的，加上只在浏览记录里的 */
const everyPaper = (library, recent) => ({ ...Object.fromEntries(Object.entries(recent).filter(([, r]) => r.formats)), ...library });
export const findPaper = async (id) => everyPaper(await readLibrary(), await readRecent())[id] || null;
/** 一篇论文的记录 p，和改完以后要存回去的 save */
async function home(id) {
  const library = await readLibrary();
  if (library[id]) return { p: library[id], save: { library } };
  const recent = await readRecent();
  return recent[id]?.formats ? { p: recent[id], save: { recent } } : {};
}
export const readKeys = async (id) => (await store.get(`k:${id}`))[`k:${id}`] || { t: {}, x: [] };

// ---------- 唯一标识 ----------

export const titleKey = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\d]+/gu, '');

/** paper: { url, title, doi, arxiv }。arXiv 编号不含版本号，同一篇的网页、PDF 和各个版本是同一条 */
export function paperId({ url = '', title = '', doi = '', arxiv = '' }) {
  const ax = url.match(/ar(?:xiv|5iv)[^/]*\/(?:abs|pdf|html)\/((?:[a-z-]+(?:\.[A-Z]{2})?\/)?\d{4}\.?\d{3,5})/i)?.[1] || arxiv;
  if (ax) return `arxiv:${ax}`;
  let plain = url;
  try {
    plain = decodeURIComponent(url);
  } catch {
    // 网址里有不合规的 %，按原样用
  }
  const d = doi || plain.match(/\/(10\.\d{4,9}\/[^\s?#]+?)(?:\.pdf|\/full|\/pdf)?(?:[?#]|$)/)?.[1];
  if (d) return `doi:${d.toLowerCase()}`;
  const t = titleKey(title);
  return t.length >= 12 ? `title:${t.slice(0, 120)}` : `url:${url.split('#')[0]}`;
}

// 标题完全一样的（例如出版社版和 arXiv 版）、网址一样的，并到已有的那一条
function resolve(library, paper) {
  const id = paperId(paper);
  if (library[id]) return id;
  const t = titleKey(paper.title);
  const list = Object.values(library);
  return (t.length >= 20 && list.find((p) => titleKey(p.title) === t)?.id) || (paper.url && list.find((p) => Object.values(p.formats).some((f) => f.url === paper.url))?.id) || id;
}

// ---------- 打开一篇论文：查缓存 ----------

const CLAUDE = ['haiku', 'sonnet', 'opus'];

/**
 * 逐段找译文：先找当前模型的，再找这篇论文用别的模型译过的（同一种语言），都没有才需要翻译。
 * fresh 为 true 时只认当前模型。返回 { id, hits, used }，used 是这些译文各自的 scope。
 */
export async function openPaper(paper, texts, { scope, lang, fresh, peek }) {
  const library = await readLibrary();
  const all = everyPaper(library, await readRecent());
  const id = resolve(all, paper);
  const known = await readKeys(id);
  // 从引用里加进来、或者只在浏览记录里，还没译过的：等用户点“译文”。别的论文里碰巧有相同的段落，也不算译过
  if (peek && !Object.keys(known.t).length) return { id, hits: texts.map(() => null), used: [] };
  const used = Object.keys(known.t).map((g) => g.slice(g.indexOf('|') + 1)).filter((s) => s.endsWith(`|${lang}`));
  // 加索引之前存下的译文不知道是哪个模型译的，几个 Claude 模型都找一遍
  const older = all[id] ? [] : CLAUDE.map((m) => `claude|${m}|${lang}`);
  const scopes = fresh ? [scope] : [...new Set([scope, ...used, ...older])];
  const keys = await Promise.all(scopes.map((s) => Promise.all(texts.map((t) => keyFor(s, t)))));
  const found = await store.get(keys.flat());
  const groups = new Map();
  const order = new Map(scopes.map((s, n) => [s, keys[n]])); // 每一段在各个模型下的键，按文中顺序
  const hits = texts.map((_, i) => {
    const n = scopes.findIndex((s, k) => found[keys[k][i]] !== undefined);
    if (n < 0) return null;
    if (!groups.has(scopes[n])) groups.set(scopes[n], {});
    groups.get(scopes[n])[keys[n][i]] = bytes(found[keys[n][i]]);
    return found[keys[n][i]];
  });
  for (const [s, sizes] of groups) await addKeys(id, paper, s, sizes, hits.filter(Boolean).length, texts.length, order.get(s));
  return { id, hits, used: [...groups.keys()] };
}

/** 一组键各是文中第几段：Map(键 → 序号) */
export const placesOf = (keys, group) => new Map((keys.t[group] || []).map((k, i) => [k, keys.o?.[group]?.[i] ?? -1]));
/** 存回去：按文中顺序排好，不知道顺序的放后面 */
export function setPlaces(keys, group, places) {
  const list = [...places].map(([k, n], i) => [k, n, i]).sort((a, b) => (a[1] < 0) - (b[1] < 0) || a[1] - b[1] || a[2] - b[2]);
  keys.t[group] = list.map(([k]) => k);
  (keys.o ||= {})[group] = list.map(([, n]) => n);
}

/** 存下的译文按文中顺序排好：{ texts, model, sure }，sure 为 false 表示有的段落不知道顺序 */
export async function translationOf(p, keys) {
  const format = Object.entries(p.formats).sort((a, b) => b[1].done - a[1].done || b[1].at - a[1].at)[0]?.[0];
  const groups = Object.keys(keys.t).filter((g) => g.startsWith(`${format}|`)).sort((a, b) => keys.t[b].length - keys.t[a].length);
  if (!groups.length) return { texts: [], model: '', sure: true };
  const lang = groups[0].slice(groups[0].lastIndexOf('|'));
  const rows = [];
  const filled = new Set();
  for (const g of groups.filter((x) => x.endsWith(lang))) {
    for (const [k, n] of placesOf(keys, g)) {
      if (n >= 0 && filled.has(n)) continue; // 同一段换模型重译过，只要一份
      filled.add(n);
      rows.push([k, n]);
    }
  }
  const got = await store.get(rows.map(([k]) => k));
  const sure = rows.every(([, n]) => n >= 0);
  if (sure) rows.sort((a, b) => a[1] - b[1]);
  const [, provider, name] = groups[0].split('|');
  return { texts: rows.map(([k]) => got[k]).filter((x) => typeof x === 'string').map((x) => x.replace(/\u2060$/, '')), model: provider === 'openai' ? name : `${provider} ${name}`, sure };
}

/** 把新存下的键记到论文名下。不在文献库里的只记进浏览记录，要不要收进文献库由用户决定。sizes: { 键: 字节数 }；order 是这个模型下全文各段的键，按文中顺序 */
export function addKeys(id, paper, scope, sizes, done, total, order = []) {
  return serial(async () => {
    const keys = await readKeys(id);
    const now = Date.now();
    let { p, save } = await home(id);
    if (!p) {
      const recent = await readRecent();
      p = recent[id] = { id, added: now, size: 0, formats: {} };
      save = { recent };
    }
    if (save.recent) p.seen = now; // 还在往下译，说明还在看
    Object.assign(p, { at: now, title: paper.title || p.title || '', name: p.name || paper.url.split(/[?#]/)[0].split('/').pop() });
    delete p.titleT; // 1.2.0 存过中文标题，现在不用了
    const before = p.formats[paper.format];
    if (before?.done !== done || before.total !== total || before.url !== paper.url) p.mod = now;
    p.formats[paper.format] = { url: paper.url, done, total, at: now };
    const group = `${paper.format}|${scope}`;
    const places = placesOf(keys, group);
    for (const [k, size] of Object.entries(sizes)) if (!places.has(k)) places.set(k, -1), (p.size += size + k.length), (p.mod = now);
    order.forEach((k, i) => {
      if (!places.has(k) || places.get(k) === i || order.indexOf(k) !== i) return;
      places.set(k, i);
      p.mod = now;
    });
    setPlaces(keys, group, places);
    await store.set({ ...save, [`k:${id}`]: keys });
  });
}

/** 解释、引用信息也记到论文名下，删论文时一起清理 */
export function addExtra(id, key, size) {
  return serial(async () => {
    const { p, save } = await home(id);
    if (!p) return;
    const keys = await readKeys(id);
    if (keys.x.includes(key)) return;
    keys.x.push(key);
    p.size += size + key.length;
    p.mod = Date.now();
    await store.set({ ...save, [`k:${id}`]: keys });
  });
}

/** 改一条被引论文的记录。change(旧记录) 返回要合并进去的字段 */
export const updateRef = (key, change) => serial(async () => {
  const old = (await store.get(key))[key] || {};
  const next = { ...old, ...change(old) };
  await store.set({ [key]: next });
  return next;
});

// ---------- 文件夹、概念、笔记 ----------

export const listFolders = async () => (await store.get('folders')).folders || [];
export const readSources = async (ids) => {
  const got = await store.get(ids.map((id) => `g:${id}`));
  return Object.fromEntries(ids.map((id) => [id, got[`g:${id}`] || {}]));
};

/** 摘要和参考文献标题，只存一次；网页版只有被引到的文献，PDF 版更全，留多的那份 */
/** 有多少条参考文献 */
export const refCount = (g) => (g?.refs?.length || 0) + (g?.dois?.length || 0);

/** 打开论文时调用：摘要和从论文里读到的参考文献 */
export const saveSource = (id, { abs = '', refs = [], info = null }) => serial(async () => {
  const { p, save } = await home(id);
  if (!p) return;
  const old = (await readSources([id]))[id];
  const list = [...new Set(refs.filter((t) => titleKey(t).length >= 12).map((t) => t.slice(0, 140)))].slice(0, 200);
  // 论文里读到的最准，换掉从公开论文库取来的；只读出来一小半的多半是没认全，还用原来的
  const online = Boolean(old.from) && old.from !== 'paper';
  const better = online ? list.length >= refCount(old) / 2 && list.length > 0 : list.length > (old.refs?.length || 0);
  const next = { ...old, abs: old.abs || abs.slice(0, 900), refs: better ? list : old.refs || [] };
  if (better) Object.assign(next, { from: 'paper', dois: undefined, until: undefined });
  if (info && (better || (!online && !old.info))) next.info = Object.fromEntries(next.refs.flatMap((t) => (info[t] ? [[t, String(info[t]).slice(0, 140)]] : [])));
  if (next.abs === old.abs && next.refs === old.refs && next.info === old.info) return;
  p.size += bytes(next) - bytes(old);
  p.mod = Date.now();
  await store.set({ ...save, [`g:${id}`]: next });
});

export const setNotes = (id, notes) => serial(async () => {
  const { p, save } = await home(id);
  if (!p) return;
  const old = (await readSources([id]))[id];
  p.mod = Date.now();
  if (save.recent) p.noted = Boolean(notes.trim()); // 没进文献库、但写了笔记：不让它过期
  await store.set({ ...save, [`g:${id}`]: { ...old, notes: notes.slice(0, 20000) } });
});

export const readTitles = async () => (await store.get('titles')).titles || {};
const line = ({ year = '', author = '', title = '' }) => `${year}|${author.replace(/\|/g, ' ')}|${title.slice(0, 200)}`;
/** titlesOf 的结果并进 titles */
export const saveTitles = (found) => serial(async () => {
  const titles = await readTitles();
  for (const [doi, r] of Object.entries(found)) if (r || !titles[doi]) titles[doi] = r ? line(r) : '';
  await store.set({ titles });
});

/**
 * 从公开论文库取来的参考文献，一次存几篇：[{ id, from, list: [{ title, year, author, doi }], doi: 顺便查到的 DOI, until }]。
 * 已经从论文里读到的不动
 */
export const saveRefs = (all) => serial(async () => {
  const [library, titles, sources] = [await readLibrary(), await readTitles(), await readSources(all.map((x) => x.id))];
  const writes = {};
  for (const { id, from, list = [], doi = '', until = 0 } of all) {
    const p = library[id];
    if (!p) continue;
    if (doi && `doi:${doi}` !== id) p.doi = doi;
    const old = sources[id];
    if (!list.length) {
      if (until && !refCount(old)) writes[`g:${id}`] = { ...old, until };
      continue;
    }
    if (refCount(old) && (!old.from || old.from === 'paper')) continue;
    const named = list.filter((r) => !r.doi && titleKey(r.title).length >= 12);
    for (const r of list) if (r.doi && r.title && !titles[r.doi]) titles[r.doi] = line(r);
    const refs = [...new Set(named.map((r) => r.title.slice(0, 140)))];
    const next = { ...old, from, refs, info: Object.fromEntries(named.map((r) => [r.title.slice(0, 140), `${r.year}|${r.author.slice(0, 60)}`])), dois: [...new Set(list.map((r) => r.doi).filter(Boolean))], until: undefined };
    p.size += bytes(next) - bytes(old);
    p.mod = Date.now();
    writes[`g:${id}`] = next;
  }
  await store.set({ ...writes, library, titles });
});

/** 记下作者：前几位和总人数 */
export const setAuthors = (id, names) => serial(async () => {
  const { p, save } = await home(id);
  if (!p || !names.length || (p.authorCount === names.length && p.authors?.[0] === names[0])) return;
  Object.assign(p, { authors: names.slice(0, 6), authorCount: names.length, mod: Date.now() });
  await store.set(save);
});

/** 删文件夹，里面的子文件夹也删，论文放进回收站；还在别的文件夹里的留下。返回放进回收站的 id */
export async function removeFolderAll(id) {
  const ids = await change((library, folders) => {
    const inside = new Set(folders.filter((f) => under(folders, f.id, id)).map((f) => f.id));
    const hit = Object.values(library).map((p) => [p, homesOf(p, folders)]).filter(([, at]) => at.some((x) => inside.has(x)));
    folders.splice(0, folders.length, ...folders.filter((f) => !inside.has(f.id)));
    for (const [p, at] of hit) if (at.some((x) => !inside.has(x))) putIn(p, at, folders);
    return hit.filter(([, at]) => at.every((x) => inside.has(x))).map(([p]) => p.id);
  });
  await removePapers(ids);
  return ids;
}

const change = (fn) => serial(async () => {
  const [library, folders] = [await readLibrary(), await listFolders()];
  const result = fn(library, folders);
  await store.set({ library, folders, layoutMod: Date.now() });
  return result;
});

const exists = (folders, id) => folders.some((f) => f.id === id);
/** 一篇放在哪些文件夹里，没有就是未分类 */
export const homesOf = (p, folders) => [...new Set([p.folder, ...(p.also || [])])].filter((id) => exists(folders, id));
function putIn(p, ids, folders) {
  const [first = '', ...rest] = [...new Set(ids)].filter((id) => exists(folders, id));
  p.folder = first;
  if (rest.length) p.also = rest;
  else delete p.also;
}
/** id 是不是在 top 里面（包括它自己） */
const under = (folders, id, top) => {
  for (let f = folders.find((x) => x.id === id), i = 0; f && i < 50; f = folders.find((x) => x.id === f.parent), i++) if (f.id === top) return true;
  return false;
};

/** 这篇在文献库里的记录，没有就是 null */
export async function savedPaper(paper) {
  const library = await readLibrary();
  return library[resolve(library, paper)] || null;
}

/**
 * 登记一篇还没译过的论文（从引用里加进来的），放进 folder。在回收站里的拿回来，已经在库里的只换文件夹。
 * paper: { title, doi, arxiv, url, page }，url 是 PDF；没有公开的 PDF 就记论文主页
 */
export const addUntranslated = (paper, folder) => serial(async () => {
  const [library, folders] = [await readLibrary(), await listFolders()];
  const id = resolve(everyPaper(library, await readRecent()), paper);
  await admit(library, id);
  const now = Date.now();
  const p = library[id] ||= { id, title: paper.title, name: '', added: now, at: now, size: 0, formats: { [paper.url ? 'pdf' : 'page']: { url: paper.url || paper.page, done: 0, total: 0, at: now } } };
  putIn(p, [folder], folders);
  p.mod = now;
  await store.set({ library, layoutMod: now });
  return id;
});

/** 按上下级排好的文件夹：[{ ...文件夹, depth, path }] */
export function folderTree(folders) {
  const out = [];
  const walk = (parent, depth, path) => {
    for (const f of folders) {
      if ((exists(folders, f.parent) ? f.parent : '') !== parent) continue;
      const full = path ? `${path} / ${f.name}` : f.name;
      out.push({ ...f, parent, depth, path: full });
      if (depth < 20) walk(f.id, depth + 1, full);
    }
  };
  walk('', 0, '');
  return out;
}

const NAME = 60; // 文件夹名最多多少个字
export const addFolder = (name, parent = '') => change((_, folders) => {
  const up = folders.find((f) => f.id === parent);
  const f = { id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: name.trim().slice(0, NAME) || '新文件夹', parent: up ? parent : '' };
  if (up) up.folded = false;
  folders.unshift(f);
  return f.id;
});
export const renameFolder = (id, name) => change((_, folders) => {
  const f = folders.find((x) => x.id === id);
  if (f && name.trim()) f.name = name.trim().slice(0, NAME);
});
export const foldFolder = (id, folded) => change((_, folders) => {
  const f = folders.find((x) => x.id === id);
  if (f) f.folded = folded;
});
/** 删文件夹：里面的子文件夹和论文移到上一级 */
export const removeFolder = (id) => change((library, folders) => {
  const gone = folders.find((f) => f.id === id);
  if (!gone) return;
  const up = exists(folders, gone.parent) ? gone.parent : '';
  const inside = Object.values(library).map((p) => [p, homesOf(p, folders)]).filter(([, at]) => at.includes(id));
  folders.splice(0, folders.length, ...folders.filter((x) => x.id !== id));
  for (const f of folders) if (f.parent === id) f.parent = up;
  for (const [p, at] of inside) putIn(p, at.map((x) => (x === id ? up : x)), folders);
});
/**
 * 放进 folder（空着是未分类）。add：原来的文件夹都留着，再多放一个；
 * from：从这个文件夹（和它里面的）挪走，别处的留着；都不给就只放在新的文件夹里
 */
export const setFolder = (ids, folder, { from = '', add = false } = {}) => change((library, folders) => {
  for (const id of ids) {
    const p = library[id];
    if (!p) continue;
    const now = homesOf(p, folders);
    putIn(p, [...(add ? now : from ? now.filter((x) => !under(folders, x, from)) : []), folder], folders);
  }
});
/** 照原样放回去：{ 论文 id: [文件夹 id…] }，撤销移动用 */
export const putBack = (places) => change((library, folders) => {
  for (const [id, at] of Object.entries(places)) if (library[id] && Array.isArray(at)) putIn(library[id], at, folders);
});

/** 把论文放到 folder 里、排在 before 前面；before 为空就放到最后。from 是从哪个文件夹拖来的，别处的留着 */
export const movePaper = (id, folder, before, from = '') => change((library, folders) => {
  const p = library[id];
  if (!p) return;
  const here = (x) => (folder ? homesOf(x, folders).includes(folder) : !homesOf(x, folders).length);
  putIn(p, [...(from ? homesOf(p, folders).filter((x) => x !== from) : []), folder], folders);
  const list = Object.values(library).filter((x) => x.id !== id && here(x)).sort((a, b) => rankOf(a) - rankOf(b));
  const at = list.findIndex((x) => x.id === before);
  list.splice(at < 0 ? list.length : at, 0, p);
  // 整个文件夹重新编号，简单可靠；新论文的序号是负的时间，仍然会排在最前面
  list.forEach((x, i) => (x.rank = i));
});
/** 把文件夹移到 parent 里、排在 before 前面。不能移进它自己里面 */
export const moveFolder = (id, parent, before) => change((_, folders) => {
  const from = folders.findIndex((f) => f.id === id);
  if (from < 0 || id === before || (parent && under(folders, parent, id))) return;
  const [f] = folders.splice(from, 1);
  f.parent = exists(folders, parent) ? parent : '';
  const at = folders.findIndex((x) => x.id === before);
  folders.splice(at < 0 ? folders.length : at, 0, f);
});

/** 把未分类的论文放进现有的文件夹：[{ id, folder }]。这期间用户已经放好的不动。返回放好的 id */
export const assignFolders = (results) => change((library, folders) => results.filter(({ id, folder }) => {
  const p = library[id];
  if (!p || homesOf(p, folders).length || !exists(folders, folder)) return false;
  putIn(p, [folder], folders);
  return true;
}).map((r) => r.id));

export const setTags = (id, tags) => change((library) => library[id] && Object.assign(library[id], { tags, mod: Date.now() }));
/** 提取概念的结果：[{ id, tags, gist }] */
export const saveConcepts = (results) => change((library) => results.forEach(({ id, tags, gist }) => library[id] && Object.assign(library[id], { tags, gist, mod: Date.now() })));

// ---------- 标签 ----------

export const listLabels = async () => (await store.get('labels')).labels || [];
const changeLabels = (fn) => serial(async () => {
  const [library, recent, labels] = [await readLibrary(), await readRecent(), await listLabels()];
  const result = fn(everyPaper(library, recent), labels); // 只在浏览记录里的论文也有标签
  await store.set({ library, recent, labels, layoutMod: Date.now() });
  return result;
});
const COLOR = /^#[0-9a-f]{6}$/i;

/** 用户手动加上的标签。以前自动认出来过的，连年份和网址一起找回来 */
const byHand = (p, id) => p.scan?.auto?.find((x) => x.id === id) || { id, ...(id.startsWith('u:') ? {} : { own: true }) };

/**
 * 保存标签面板里的全部修改。draft 是改完以后的标签；新建的 id 以 new: 开头。
 * 用户的标签可以删（draft 里没有了就删），自动标签只能隐藏（gone）。
 * twin(名字) 返回同名的自动标签 id：例如新建“SIGIR”，就并到自动识别的会议标签上，不另存一个。
 * paper 是要顺便贴上新标签的论文
 */
export const saveLabels = (draft, { twin, paper }) => changeLabels((library, labels) => {
  const papers = Object.values(library);
  const next = [];
  const into = new Map(); // 草稿里的 id → 最后的 id
  for (const d of draft) {
    const name = String(d.name || '').trim().slice(0, 30);
    if (!name) continue;
    const fresh = d.id.startsWith('new:');
    if (!fresh && !labels.some((l) => l.id === d.id)) continue;
    const id = (fresh || d.id.startsWith('u:')) && twin(name) || (fresh ? `u:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}` : d.id);
    into.set(d.id, id);
    const old = labels.find((l) => l.id === id);
    const mine = { id, name: id === d.id || !old ? name : old.name, color: COLOR.test(d.color || '') ? d.color : old?.color || '#ff7ac6', side: d.side === 'right' ? 'right' : 'left', ...(d.gone && !id.startsWith('u:') ? { gone: true } : {}) };
    const at = next.findIndex((l) => l.id === id);
    if (at < 0) next.push(mine);
    else if (id !== d.id) next[at] = { ...next[at], color: mine.color, side: mine.side }; // 并到已有的上面，用新选的颜色
  }
  // 界面打开期间后台新识别出来的
  for (const l of labels) if (!l.id.startsWith('u:') && !next.some((x) => x.id === l.id)) next.push(l);
  labels.splice(0, labels.length, ...next);
  const kept = new Set(next.map((l) => l.id));
  for (const p of papers) {
    if (!p.labels?.some((x) => !kept.has(x.id) || (into.get(x.id) ?? x.id) !== x.id)) continue;
    // 两个并成一个时，年份和网址都要留着
    const seen = new Map();
    for (const x of p.labels) {
      const id = into.get(x.id) ?? x.id;
      if (kept.has(id)) seen.set(id, { ...seen.get(id), ...x, id });
    }
    p.labels = [...seen.values()];
    p.mod = Date.now();
  }
  const made = draft.filter((d) => d.id.startsWith('new:')).map((d) => into.get(d.id)).filter(Boolean);
  const target = library[paper];
  if (target) for (const id of made) if (!target.labels?.some((x) => x.id === id)) Object.assign(target, { labels: [...(target.labels || []), byHand(target, id)], mod: Date.now() });
  return made;
});
/** 给一篇论文加上或拿掉标签 */
export const setPaperLabel = (paper, id, on) => changeLabels((library, labels) => {
  const p = library[paper];
  if (!p || !labels.some((l) => l.id === id)) return;
  p.labels = (p.labels || []).filter((x) => x.id !== id);
  p.labelOff = (p.labelOff || []).filter((x) => x !== id);
  if (on) p.labels.push(byHand(p, id));
  else if (!id.startsWith('u:')) p.labelOff.push(id); // 重新识别时不再加回来
  p.mod = Date.now();
});

const kindOf = (id) => id.split(':')[0];
/**
 * 自动识别的结果。found: [{ id, name, color, side, text, url }]；kinds 是这次查过的种类，旧的同类标签先去掉。
 * again 为 true 是用户要求重新生成：以前手动拿掉的加回来，手动加的去掉；平常则都照用户的来
 */
export const addAuto = (paper, found, kinds, scan, again = false) => changeLabels((library, labels) => {
  const p = library[paper];
  if (!p) return;
  const due = (x) => kinds.includes(kindOf(x.id ?? x));
  if (again) p.labelOff = (p.labelOff || []).filter((x) => !due(x));
  const off = new Set(p.labelOff);
  const mine = (x) => !again && x.own && ['dataset', 'github'].includes(x.id) && !found.some((f) => f.id === x.id);
  for (const { id, name, color, side } of found) if (name && !labels.some((l) => l.id === id)) labels.push({ id, name, color, side });
  const auto = found.map(({ id, text, url }) => ({ id, ...(text ? { text } : {}), ...(url ? { url } : {}) }));
  p.labels = [...auto.filter((f) => !off.has(f.id)), ...(p.labels || []).filter((x) => !due(x) || mine(x))];
  p.scan = { ...p.scan, ...scan, auto: [...auto, ...(p.scan?.auto || []).filter((x) => !due(x))] };
  p.mod = Date.now();
});

// ---------- 浏览记录 ----------

const KEEP = 24 * 3600 * 1000;

/** 去掉过了 24 小时的记录（或 drop 选中的）。没进文献库的，存下的摘要和解释一起删 */
async function sweep(library, recent, drop = (r) => !r.noted && Date.now() - r.seen >= KEEP) {
  const gone = Object.values(recent).filter(drop).map((r) => r.id);
  if (!gone.length) return;
  gone.forEach((id) => delete recent[id]);
  await store.set({ recent });
  const trash = await readTrash();
  const ids = gone.filter((id) => !library[id] && !trash[id]);
  const lists = await store.get(ids.map((id) => `k:${id}`));
  await release(Object.values(lists).flatMap(allKeys), ids);
  await store.remove(ids.flatMap((id) => [`k:${id}`, `g:${id}`]));
}
export const sweepRecent = () => serial(async () => sweep(await readLibrary(), await readRecent()));
/** 从浏览记录里去掉；不给 ids 就是清空。文献库里的论文不受影响 */
export const forgetRecent = (ids) => serial(async () => sweep(await readLibrary(), await readRecent(), (r) => !ids || ids.includes(r.id)));

/** 打开了一篇论文：记进浏览记录，24 小时从现在重新算 */
export const visit = (paper, total) => serial(async () => {
  const [library, recent] = [await readLibrary(), await readRecent()];
  const id = resolve(everyPaper(library, recent), paper);
  const now = Date.now();
  if (library[id]) {
    library[id].at = now;
    recent[id] = { id, seen: now };
    await store.set({ library, recent });
    return sweep(library, recent);
  }
  const p = recent[id]?.formats ? recent[id] : (recent[id] = { id, added: now, size: 0, formats: {} });
  Object.assign(p, { seen: now, at: now, title: paper.title || p.title || '', name: p.name || paper.url.split(/[?#]/)[0].split('/').pop() });
  p.formats[paper.format] = { done: 0, ...p.formats[paper.format], url: paper.url, total, at: now };
  await store.set({ recent });
  await sweep(library, recent); // 先记时间再清，过了期又打开的这篇就不会被清掉
});

/** 最近 24 小时看过的，新的在前。kept 表示已经在文献库里 */
export async function listRecent() {
  const [library, recent] = [await readLibrary(), await readRecent()];
  return Object.values(recent).filter((r) => (library[r.id] || r.formats) && (r.noted || Date.now() - r.seen < KEEP))
    .map((r) => ({ ...(library[r.id] || r), seen: r.seen, kept: Boolean(library[r.id]), until: r.noted ? 8e15 : r.seen + KEEP })).sort((a, b) => b.seen - a.seen);
}

/** 让一篇论文进文献库（library 还没存）：在回收站里的拿回来，只在浏览记录里的连标签一起搬过来 */
async function admit(library, id) {
  if (library[id]) return;
  await takeBack(library, id);
  const recent = await readRecent();
  if (!recent[id]?.formats) return;
  const { seen, noted, ...p } = recent[id];
  library[id] ||= { ...p, added: Date.now(), mod: Date.now() };
  recent[id] = { id, seen };
  await store.set({ library, recent });
}

/** 用户在浏览记录里点了“添加到文献库”，并选好了文件夹 */
export const keepPaper = (id, folder) => serial(async () => {
  const [library, folders] = [await readLibrary(), await listFolders()];
  await admit(library, id);
  if (!library[id]) return false;
  putIn(library[id], [folder], folders);
  library[id].mod = Date.now();
  await store.set({ library, layoutMod: Date.now() });
  return true;
});

// ---------- 导入 ----------

/**
 * 用导入的内容整个换掉文献库：论文、文件夹、标签、笔记都以文件里的为准，层级和顺序照原样。
 * 现在有、文件里没有的论文放进回收站。译文等内容（c:、r:）已经提前写好，这里只换索引，一次写完，不会停在半路。
 * extra 是要一起写进去的其他记录。返回 { papers, folders, binned }
 */
export const replaceLibrary = (bundles, layout, extra = {}) => serial(async () => {
  const [old, trash, recent] = [await readLibrary(), await readTrash(), await readRecent()];
  const now = Date.now();
  const text = (v, max) => String(v ?? '').slice(0, max);
  const folders = [];
  for (const { id, name, parent } of layout.folders) if (typeof id === 'string' && id && !exists(folders, id)) folders.push({ id, name: text(name, NAME) || 'Folder', parent: typeof parent === 'string' ? parent : '' });
  // 上级不在了的、绕成一圈的，放到最外层
  for (const f of folders) {
    const seen = new Set([f.id]);
    for (let up = f; up.parent; up = folders.find((x) => x.id === up.parent)) {
      if (!exists(folders, up.parent)) up.parent = '';
      else if (seen.has(up.parent)) f.parent = '';
      else seen.add(up.parent);
      if (!up.parent || !f.parent) break;
    }
  }
  const labels = (layout.labels || []).filter((l) => typeof l?.id === 'string' && l.id && l.name).map(({ id, name, color, side, gone }) => ({ id, name: text(name, 30), color: COLOR.test(color || '') ? color : '#ff7ac6', side: side === 'right' ? 'right' : 'left', ...(gone ? { gone: true } : {}) }));
  const library = {};
  const writes = {};
  for (const b of bundles) {
    const { title, authors, authorCount, year, doi, name, added, at, tags, gist, labels: own, labelOff, scan, formats } = b.meta;
    const urls = Object.fromEntries(Object.entries(formats).filter(([k, f]) => ['pdf', 'html', 'page'].includes(k) && /^(https?|file):/i.test(f?.url || '')));
    if (!Object.keys(urls).length) continue;
    const place = layout.place?.[b.id] || {};
    const keys = { t: b.keys.t, ...(b.keys.o ? { o: b.keys.o } : {}), x: b.keys.x || [] };
    library[b.id] = { ...JSON.parse(JSON.stringify({ title, authors, authorCount, year, doi, name, added, at, tags, gist, labels: own, labelOff, scan })), id: b.id, formats: urls, folder: exists(folders, place.folder) ? place.folder : '', ...(Number.isFinite(place.rank) ? { rank: place.rank } : {}), mod: now, era: now, size: 0 };
    putIn(library[b.id], [place.folder, ...(Array.isArray(place.also) ? place.also : [])], folders);
    writes[`k:${b.id}`] = keys;
    writes[`g:${b.id}`] = b.source || {};
  }
  const before = await store.get([...Object.keys(old), ...Object.keys(trash)].map((id) => `k:${id}`));
  const binned = Object.keys(old).filter((id) => !library[id]);
  for (const id of binned) trash[id] = { ...old[id], gone: now };
  for (const id of Object.keys(library)) {
    delete trash[id];
    if (recent[id]) recent[id] = { id, seen: recent[id].seen };
  }
  for (const p of Object.values(library)) p.size = (await store.getBytesInUse(allKeys(writes[`k:${p.id}`]))) + bytes(writes[`g:${p.id}`]);
  await store.set({ ...writes, library, folders, labels, trash, recent, layoutMod: now, ...extra });
  await release(Object.values(before).flatMap(allKeys), []); // 换下来、谁也不用了的旧译文
  return { papers: Object.keys(library).length, folders: folders.length, binned };
});

// ---------- 清理 ----------

export const allKeys = (k) => [...Object.values(k.t).flat(), ...k.x];

/** 从回收站拿回一篇，放进 library（还没存） */
export async function takeBack(library, id) {
  const trash = await readTrash();
  if (!trash[id]) return;
  const { gone, ...p } = trash[id];
  delete trash[id];
  library[id] = p;
  await store.set({ trash });
}

/** 库里、回收站里、浏览记录里的全部论文 */
const everyId = async () => [...new Set([...Object.keys(await readLibrary()), ...Object.keys(await readTrash()), ...Object.keys(await readRecent())])];

// 删掉一批键，但留下其他论文（包括回收站里的）还在用的
async function release(keys, except) {
  const others = (await everyId()).filter((id) => !except.includes(id));
  const kept = await store.get(others.map((id) => `k:${id}`));
  const busy = new Set(Object.values(kept).flatMap(allKeys));
  await store.remove(keys.filter((k) => !busy.has(k)));
}

/** 用新模型整篇重译完以后，删掉旧模型的那一份 */
export const dropOldScopes = (id, format, scope) => serial(async () => {
  const [{ p, save }, keys] = [await home(id), await readKeys(id)];
  const lang = scope.slice(scope.lastIndexOf('|'));
  const old = Object.keys(keys.t).filter((g) => g.startsWith(`${format}|`) && g !== `${format}|${scope}` && g.endsWith(lang));
  if (!p || !old.length) return;
  const gone = old.flatMap((g) => keys.t[g]);
  old.forEach((g) => (delete keys.t[g], delete keys.o?.[g]));
  const rest = new Set(allKeys(keys));
  const drop = gone.filter((k) => !rest.has(k));
  p.size = Math.max(0, p.size - await store.getBytesInUse(drop));
  await store.set({ ...save, [`k:${id}`]: keys });
  await release(drop, [id]);
});

/** 删除：放进回收站，内容都还在 */
export const removePapers = (ids) => serial(async () => {
  const [library, trash] = [await readLibrary(), await readTrash()];
  for (const id of ids) {
    if (!library[id]) continue;
    trash[id] = { ...library[id], gone: Date.now() };
    delete library[id];
  }
  await store.set({ library, trash });
});
/** 从回收站恢复，回到原来的文件夹；那个文件夹已经没有了就在“未分类” */
export const restorePapers = (ids) => serial(async () => {
  const library = await readLibrary();
  for (const id of ids) {
    if (library[id]) continue;
    await takeBack(library, id);
    if (library[id]) library[id].mod = Date.now();
  }
  await store.set({ library });
});
/** 从回收站彻底删掉 */
export const purgePapers = (ids) => serial(async () => {
  const trash = await readTrash();
  const list = ids.filter((id) => trash[id]);
  const recent = await readRecent();
  const rest = list.filter((id) => !recent[id]?.formats); // 最近又打开过的，译文留给浏览记录
  const lists = await store.get(rest.map((id) => `k:${id}`));
  await release(Object.values(lists).flatMap(allKeys), rest);
  list.forEach((id) => delete trash[id]);
  await store.set({ trash });
  await store.remove(rest.flatMap((id) => [`k:${id}`, `g:${id}`]));
});

// 没拖动过的按加入时间，新的在前
const rankOf = (p) => p.rank ?? -p.added;

export async function listPapers() {
  return Object.values(await readLibrary()).sort((a, b) => rankOf(a) - rankOf(b));
}

const everyKey = async () => (store.getKeys ? store.getKeys() : Object.keys(await store.get(null)));

// 不属于任何论文的缓存：加索引之前留下、之后又没再打开过的
async function strayKeys() {
  const ids = await everyId();
  const busy = new Set(Object.values(await store.get(ids.map((id) => `k:${id}`))).flatMap(allKeys));
  return (await everyKey()).filter((k) => /^[cr]:/.test(k) && !busy.has(k));
}

/** 全部缓存实际占用的字节数，不含设置 */
export const totalBytes = async () => (await store.getBytesInUse(null)) - (await store.getBytesInUse(['settings', 'cloud', 'loaded', 'spend']));

export async function usage() {
  const stray = await strayKeys();
  return { bytes: await totalBytes(), stray: stray.length, strayBytes: stray.length ? await store.getBytesInUse(stray) : 0 };
}

export const removeStray = () => serial(async () => store.remove(await strayKeys()));

export const removeAll = () => serial(async () => store.remove((await everyKey()).filter((k) => ['library', 'trash', 'recent', 'folders', 'labels', 'layoutMod', 'titles'].includes(k) || /^[crkg]:/.test(k))));

// ---------- 从别的软件加进来 ----------

/** 这些论文里有几篇文献库里已经有了 */
export async function countSaved(papers) {
  const library = await readLibrary();
  return papers.filter((p) => library[resolve(library, p)]).length;
}

/**
 * 加一批论文，现有的都不动：已经有的只补上文件夹和缺的信息。
 * tree     [{ key, name, parent: 上级的 key, leaf }]，上级在前。同一级里同名的文件夹接着用，再加一次不会多出一份
 * papers   [{ title, doi, arxiv, url, authors, year, abs, added, folders: [key…], formats, labels, until }]
 * 返回 { added: [id], met: 已经有的篇数, folders: [新建的文件夹 id], places: 已有论文原来的位置 }
 */
export const addMany = (tree, papers) => serial(async () => {
  const [library, folders, labels] = [await readLibrary(), await listFolders(), await listLabels()];
  const now = Date.now();
  const made = [];
  const idOf = new Map();
  for (const [i, f] of tree.entries()) {
    const parent = idOf.get(f.parent) || '';
    const name = f.name.slice(0, NAME) || 'Folder';
    let hit = folders.find((x) => x.name === name && (exists(folders, x.parent) ? x.parent : '') === parent);
    if (!hit) {
      hit = { id: `f${now.toString(36)}z${i.toString(36)}`, name, parent, ...(f.leaf ? { folded: true } : {}) }; // 阅读页的侧栏里先折着，不然几百篇全铺开
      folders.push(hit);
      made.push(hit.id);
    }
    idOf.set(f.key, hit.id);
  }
  const [added, places, writes] = [[], {}, {}];
  let met = 0;
  for (const p of papers) {
    const id = resolve(everyPaper(library, await readRecent()), p);
    const kept = Boolean(library[id]);
    await admit(library, id);
    const to = p.folders.map((k) => idOf.get(k)).filter(Boolean);
    const old = library[id];
    if (old) {
      if (kept && !added.includes(id)) {
        met++;
        places[id] ??= homesOf(old, folders);
      } else if (!kept) added.push(id);
      putIn(old, [...homesOf(old, folders), ...to], folders);
      if (!old.authorCount && p.authors.length) Object.assign(old, { authors: p.authors.slice(0, 6), authorCount: p.authors.length });
      if (p.year) old.year ||= p.year;
      if (p.doi && `doi:${p.doi.toLowerCase()}` !== id) old.doi ||= p.doi.toLowerCase();
      old.mod = now;
      continue;
    }
    for (const { id: l, name, color, side } of p.labels) if (!labels.some((x) => x.id === l)) labels.push({ id: l, name, color, side });
    const auto = p.labels.map((l) => ({ id: l.id, ...(l.text ? { text: l.text } : {}) }));
    const paper = library[id] = {
      id, title: p.title, ...(p.authors.length ? { authors: p.authors.slice(0, 6), authorCount: p.authors.length } : {}), ...(p.year ? { year: p.year } : {}), ...(p.doi && `doi:${p.doi.toLowerCase()}` !== id ? { doi: p.doi.toLowerCase() } : {}),
      name: '', added: p.added, at: 0, mod: now, formats: p.formats, labels: auto, scan: { until: p.until, auto },
    };
    putIn(paper, to, folders);
    writes[`g:${id}`] = { abs: p.abs.slice(0, 900), refs: [] };
    paper.size = bytes(writes[`g:${id}`]);
    added.push(id);
  }
  await store.set({ ...writes, library, folders, labels, layoutMod: now });
  return { added, met, folders: made, places };
});

/** 撤销上面那一步：加进来的放进回收站，原来就有的放回原处，新建的文件夹里没有别的论文就删掉 */
export async function undoMany({ added = [], folders: made = [], places = {} }) {
  await removePapers(added);
  await putBack(places);
  await change((library, folders) => {
    // 从里往外删
    for (const id of [...made].reverse()) {
      if (folders.some((f) => f.parent === id) || Object.values(library).some((p) => homesOf(p, folders).includes(id))) continue;
      folders.splice(folders.findIndex((f) => f.id === id), exists(folders, id) ? 1 : 0);
    }
  });
}
