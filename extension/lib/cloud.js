// 备份：把论文库存成一篇一个文件，放进用户选的云盘文件夹（Google Drive、OneDrive、iCloud……），由云盘自己上传。
// 插件不登录任何云盘账号，文件通过本机连接程序读写。换电脑时选同一个文件夹，就会把论文读回来。
//
//   论文知识库/library.json          文件夹和每篇的位置
//   论文知识库/papers/<编号>.json     一篇论文：标题、概念、笔记、译文、解释、引用介绍
//   论文知识库/deleted/              在插件里删掉的论文，挪到这里，不真删
//
// 设置和 API key 不会写进备份。storage.local 里的 cloud 记着同步状态：
//   { root, name, last, error, pushed: { id: mod }, seen: { 文件名: 修改时间 }, layout: 文件夹结构的改动时间, gone: [id], cleared: 本机清空过, replace: 刚导入过，备份要整个换成本机的 }
import { keyFor } from './cache.js';
import { cloudCall } from './local.js';
import { readLibrary, readTrash, takeBack, purgePapers, replaceLibrary, readKeys, readSources, listFolders, listLabels, allKeys, placesOf, setPlaces, serial, refCount } from './library.js';

const store = chrome.storage.local;
const INDEX = 'library.json';
const readState = async () => (await store.get('cloud')).cloud || null;
let queue = Promise.resolve();
/** 排队修改同步状态；已经停止备份就不再写 */
const update = (fn) => (queue = queue.then(async () => {
  const s = await readState();
  if (s?.root) await store.set({ cloud: { ...s, ...fn(s) } });
}));
const saveState = (patch) => update(() => patch);

const modOf = (p) => p.mod ?? p.added ?? 0; // 旧版本存的论文没有 mod

const fileOf = async (id) => `${id.replace(/^\w+:/, '').replace(/[^A-Za-z0-9.-]+/g, '-').replace(/^[^A-Za-z0-9]+/, '').slice(0, 60) || 'paper'}-${(await keyFor('file', id)).slice(2, 10)}.json`;

// ---------- 一篇论文 ⇄ 一个文件 ----------

export async function packPaper(id) {
  const [library, keys, sources] = [await readLibrary(), await readKeys(id), await readSources([id])];
  const p = library[id];
  if (!p) return null;
  const { title, authors, authorCount, year, doi, name, added, at, tags, gist, labels, labelOff, scan, formats } = p;
  return { v: 1, id, mod: modOf(p), ...(p.era ? { era: p.era } : {}), meta: { title, authors, authorCount, year, doi, name, added, at, tags, gist, labels, labelOff, scan, formats }, keys, source: sources[id], data: await store.get(allKeys(keys)) };
}

const joinNotes = (mine = '', theirs = '', theirsNewer) => {
  if (mine.includes(theirs)) return mine;
  if (theirs.includes(mine)) return theirs;
  return theirsNewer ? `${theirs}\n\n—— ${T`另一份笔记`} ——\n${mine}` : `${mine}\n\n—— ${T`另一份笔记`} ——\n${theirs}`;
};

/** 读进来的论文和本机的合并：译文取并集，标题、概念取较新的，笔记都留。返回 { extra: 本机是否有对方没有的内容, mod } */
export const mergePaper = (b) => serial(async () => {
  if (b?.v !== 1 || typeof b.id !== 'string' || !b.meta?.formats || !b.keys?.t) throw new Error(T`不是论文备份文件`);
  const [library, keys, sources] = [await readLibrary(), await readKeys(b.id), await readSources([b.id])];
  if (!library[b.id]) await takeBack(library, b.id); // 在别的电脑上恢复了
  // era 是导入的时间：导入是整篇覆盖，不和更早的内容合并。对方更新就全用它的，本机更新就不理它
  const [era, own] = [b.era || 0, library[b.id]?.era || 0];
  if (library[b.id] && era < own) return { extra: true, mod: modOf(library[b.id]) };
  if (library[b.id] && era > own) {
    const { folder, rank } = library[b.id];
    library[b.id] = { folder, rank };
    Object.assign(keys, { t: {}, o: {}, x: [] });
    sources[b.id] = {};
  }
  const over = era > own;
  const mine = over ? null : library[b.id];
  const spot = over ? library[b.id] || {} : {};
  const newer = !mine || (b.mod || 0) > modOf(mine);
  const theirs = new Set(allKeys(b.keys));
  let extra = Boolean(mine) && allKeys(keys).some((k) => !theirs.has(k));
  for (const g of Object.keys(b.keys.t)) {
    const places = placesOf(keys, g);
    for (const [k, n] of placesOf(b.keys, g)) if (!(places.get(k) >= 0)) places.set(k, n);
    setPlaces(keys, g, places);
  }
  keys.x = [...new Set([...keys.x, ...(b.keys.x || [])])];
  const wanted = Object.keys(b.data || {}).filter((k) => theirs.has(k) && /^[cr]:[0-9a-f]+$/.test(k));
  const have = await store.get(wanted);
  const add = Object.fromEntries(wanted.filter((k) => over || have[k] === undefined || (k[0] === 'r' && (b.data[k].at || 0) > (have[k].at || 0))).map((k) => [k, b.data[k]]));
  const [ms, ts] = [sources[b.id], b.source || {}];
  const notes = joinNotes(ms.notes, ts.notes, newer);
  if (mine && notes !== (ts.notes || '')) extra = true;
  // 参考文献的几项是一套，不能一边取一半：从论文里读到的优先，都不是就取多的
  const good = (g) => (refCount(g) && (!g.from || g.from === 'paper') ? 1e6 : 0) + refCount(g);
  const { refs, info, dois, from, until } = good(ts) > good(ms) || (newer && good(ts) === good(ms)) ? ts : ms;
  const source = { ...(newer ? { ...ms, ...ts } : { ...ts, ...ms }), refs, info, dois, from, until, ...(notes ? { notes } : {}) };
  const meta = newer ? { ...mine, ...b.meta } : { ...b.meta, ...mine };
  const formats = { ...b.meta.formats };
  for (const [k, f] of Object.entries(mine?.formats || {})) if (!formats[k] || f.at > formats[k].at) formats[k] = f;
  const p = library[b.id] = { ...spot, ...meta, ...(era ? { era } : {}), id: b.id, formats, mod: extra ? Date.now() : Math.max(b.mod || 0, mine?.mod || 0), size: 0 };
  await store.set({ ...add, [`k:${b.id}`]: keys, [`g:${b.id}`]: source });
  p.size = await store.getBytesInUse([...allKeys(keys), `g:${b.id}`]);
  await store.set({ library });
  return { extra, mod: p.mod };
});

export async function packLayout() {
  const [library, folders, { layoutMod = 0 }] = [await readLibrary(), await listFolders(), await store.get('layoutMod')];
  // 旧版本没记改动时间，有内容就当作很早以前改的，免得漏掉
  return { v: 1, mod: layoutMod || (folders.length || Object.keys(library).length ? 1 : 0), folders: folders.map(({ id, name, parent }) => ({ id, name, parent: parent || '' })), labels: await listLabels(), place: Object.fromEntries(Object.values(library).filter((p) => p.folder || p.rank !== undefined).map((p) => [p.id, { folder: p.folder || '', also: p.also || [], rank: p.rank }])) };
}

/**
 * 较新的一方决定文件夹和位置。keep 为 true 时（第一次连上、导入文件，或本机有还没备份的改动），本机独有的文件夹也留下；
 * 否则本机多出来的就是在别处删掉的，跟着删。
 */
export const mergeLayout = (b, keep = true) => serial(async () => {
  if (b?.v !== 1 || !Array.isArray(b.folders)) throw new Error(T`不是论文库的备份文件`);
  const [library, mine, { layoutMod = 0 }] = [await readLibrary(), await listFolders(), await store.get('layoutMod')];
  const newer = b.mod > layoutMod;
  const own = mine.filter((f) => !b.folders.some((x) => x.id === f.id));
  const added = b.folders.filter((f) => !mine.some((x) => x.id === f.id));
  const folded = new Map(mine.map((f) => [f.id, f.folded]));
  const folders = (newer ? [...b.folders, ...(keep ? own : [])] : [...mine, ...added]).map(({ id, name, parent }) => ({ id, name, parent: parent || '', ...(folded.get(id) ? { folded: true } : {}) }));
  const ids = new Set(folders.map((f) => f.id));
  for (const f of folders) if (!ids.has(f.parent)) f.parent = '';
  // 标签同样处理。自动标签在哪边识别出来都留着
  const [here, there] = [await listLabels(), b.labels || []];
  const mineOnly = here.filter((l) => !there.some((x) => x.id === l.id));
  const labels = newer ? [...there, ...mineOnly.filter((l) => keep || !l.id.startsWith('u:'))] : [...here, ...there.filter((l) => !here.some((x) => x.id === l.id))];
  for (const p of Object.values(library)) {
    const place = b.place?.[p.id];
    if (place && (newer || p.folder === undefined)) Object.assign(p, place);
    // 旧版本的备份里没有 also，这时本机的留着
    const [first = '', ...rest] = [...new Set([p.folder, ...(p.also || [])])].filter((x) => ids.has(x));
    p.folder = first;
    if (rest.length) p.also = rest;
    else delete p.also;
  }
  // 本机独有的文件夹要写回备份，所以算一次新的改动
  await store.set({ library, folders, labels, layoutMod: keep && (own.length || mineOnly.length) ? Date.now() : Math.max(b.mod, layoutMod) });
});

// ---------- 和文件夹同步 ----------

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null; // 云盘还没下载完，或者文件坏了：跳过，下次再试
  }
};

async function run(removeLocal) {
  const s = await readState();
  if (!s?.root) return null;
  const { root } = s;
  const [pushed, seen] = [{ ...s.pushed }, { ...s.seen }];
  const remote = await cloudCall('scan', { root });
  let library = await readLibrary();
  const files = Object.fromEntries(await Promise.all(Object.keys(library).map(async (id) => [await fileOf(id), id])));
  const gone = s.gone || [];
  // 刚导入过：备份里其他的论文挪到 deleted，剩下的不读，后面会用本机的写过去
  if (s.replace) {
    for (const [f, [mtime]] of Object.entries(remote.papers)) {
      if (files[f]) seen[f] = mtime;
      else {
        await cloudCall('trash', { root, name: f });
        delete remote.papers[f];
      }
    }
  }
  // 在这台电脑上删掉的，备份挪到 deleted
  for (const id of gone) {
    const f = await fileOf(id);
    if (!library[id]) await cloudCall('trash', { root, name: f });
    delete remote.papers[f];
    delete pushed[id];
    delete seen[f];
  }
  // 在别的电脑上删掉的：本机没再改过就跟着删，改过就留下
  const away = Object.keys(remote.deleted).map((f) => (remote.papers[f] ? null : files[f])).filter((id) => id && pushed[id] !== undefined && modOf(library[id]) === pushed[id]);
  if (away.length) {
    await removeLocal(away);
    away.forEach((id) => delete pushed[id]);
  }
  // 在别的电脑上彻底删掉的（deleted 里只剩一个很小的记号）：本机回收站里也清掉，包括上面刚移进去的
  const wiped = [];
  for (const id of Object.keys(await readTrash())) if (remote.deleted[await fileOf(id)]?.[1] < MARK_SIZE) wiped.push(id);
  if (wiped.length) await purgePapers(wiped);
  // 读进新的和别处改过的
  let pulled = 0;
  for (const [f, [mtime]] of Object.entries(remote.papers)) {
    if (seen[f] === mtime) continue;
    const b = parse((await cloudCall('read', { root, name: f })).text);
    if (!b) continue;
    const { extra, mod } = await mergePaper(b);
    seen[f] = mtime;
    if (!extra) pushed[b.id] = mod; // 用合并那一刻的时间，之后又改过的下面会写出去
    pulled++;
  }
  // 文件夹和位置
  const layout = parse((await cloudCall('read', { root, name: INDEX })).text);
  const { layoutMod = 0 } = await store.get('layoutMod');
  if (layout && layout.mod !== s.layout && !s.replace) await mergeLayout(layout, !s.layout || layoutMod > s.layout);
  const mine = await packLayout();
  // 本机清空过、还没恢复：备份里其他论文的文件夹和位置要留着
  if (s.cleared && layout) {
    mine.folders.push(...layout.folders.filter((f) => !mine.folders.some((x) => x.id === f.id)));
    mine.place = { ...layout.place, ...mine.place };
  }
  if (s.replace) mine.mod = Math.max(mine.mod, (layout?.mod || 0) + 1);
  const saved = mine.mod > (layout?.mod || 0);
  if (saved) await cloudCall('write', { root, name: INDEX, data: JSON.stringify(mine) });
  // 写出本机改过的
  library = await readLibrary();
  let written = 0;
  for (const p of Object.values(library)) {
    if (pushed[p.id] !== modOf(p)) {
      const b = await packPaper(p.id);
      const f = await fileOf(p.id);
      seen[f] = (await cloudCall('write', { root, name: f, data: JSON.stringify(b) })).mtime;
      pushed[p.id] = modOf(p);
      written++;
    }
  }
  const count = Object.keys(library).length;
  await update((now) => ({ dir: remote.dir, pushed, seen, layout: saved ? mine.mod : layout?.mod || 0, gone: (now.gone || []).filter((id) => !gone.includes(id)), last: Date.now(), error: '', count, replace: false }));
  return { pulled, written };
}

// ---------- 云盘里的回收站 ----------

const MARK_SIZE = 200; // 彻底删掉以后，deleted 里留一个小于这么多字节的记号，让别的电脑知道

/** 备份的 deleted 里、本机回收站没有的论文：[{ id, title, gone, size, file }] */
export async function listDeleted() {
  const s = await readState();
  if (!s?.root) return [];
  const { deleted } = await cloudCall('scan', { root: s.root });
  const here = new Set(await Promise.all([...Object.keys(await readLibrary()), ...Object.keys(await readTrash())].map(fileOf)));
  const { bin = {} } = await chrome.storage.session.get('bin'); // 读过的记下标题，不用每次都读整个文件
  const out = [];
  for (const [file, [mtime, size]] of Object.entries(deleted)) {
    if (size < MARK_SIZE || here.has(file)) continue;
    if (bin[file]?.mtime !== mtime) {
      const b = parse((await cloudCall('read-deleted', { root: s.root, name: file })).text);
      if (!b?.id || !b.meta) continue;
      bin[file] = { mtime, id: b.id, title: b.meta.title || b.meta.name || b.id };
    }
    out.push({ id: bin[file].id, title: bin[file].title, gone: mtime / 1000, size, file });
  }
  await chrome.storage.session.set({ bin });
  return out;
}
export async function restoreDeleted(files) {
  const { root } = await readState();
  for (const name of files) await mergePaper(parse((await cloudCall('read-deleted', { root, name })).text));
}
/** 彻底删掉：备份里只留一个记号。items: [{ id, file }]，没有 file 的是本机回收站里的 */
export async function purgeDeleted(items) {
  const s = await readState();
  if (!s?.root) return;
  for (const { id, file } of items) await cloudCall('purge', { root: s.root, name: file || await fileOf(id), data: JSON.stringify({ v: 1, id, purged: Date.now() }).slice(0, MARK_SIZE - 1) });
}
export const waiting = async () => Boolean((await readState())?.gone?.length);

let current = null;

/** 同一时间只跑一次。removeLocal 用来删掉别处已经删除的论文 */
export function sync(removeLocal) {
  current ??= run(removeLocal).catch(async (e) => {
    await saveState({ error: e.message || String(e) });
    throw e;
  }).finally(() => (current = null));
  return current;
}

/** 导入：等正在进行的同步做完，再整个换掉文献库；备份也记着要换成本机的 */
export async function replaceAll(bundles, layout) {
  while (current) await current.catch(() => {});
  current = (async () => {
    await queue;
    const s = await readState();
    return replaceLibrary(bundles, layout, s?.root ? { cloud: { ...s, pushed: {}, seen: {}, gone: [], layout: 0, cleared: false, replace: true } } : {});
  })().finally(() => (current = null));
  return current;
}

export const cloudState = async () => {
  const s = await readState();
  return s?.root ? { root: s.root, name: s.name, dir: s.dir, last: s.last, error: s.error, count: s.count, cleared: Boolean(s.cleared), busy: Boolean(current) } : null;
};

/** 有没有还没备份的改动 */
export async function dirty() {
  const [s, library, { layoutMod = 0 }] = [await readState(), await readLibrary(), await store.get('layoutMod')];
  return Boolean(s?.root) && (s.replace || s.gone?.length > 0 || layoutMod > (s.layout || 0) || Object.values(library).some((p) => s.pushed?.[p.id] !== modOf(p)));
}

export const connect = (root, name) => store.set({ cloud: { root, name, pushed: {}, seen: {}, gone: [] } });
export const disconnect = () => store.remove('cloud');
export const forget = (ids) => update((s) => ({ gone: [...new Set([...(s.gone || []), ...ids])] }));
/** 清空了本机以后：不算删除，备份原样留着；要等用户点“从备份恢复”才读回来 */
export const detach = () => saveState({ pushed: {}, gone: [], cleared: true });
export const readAll = () => saveState({ seen: {}, layout: 0, cleared: false });
