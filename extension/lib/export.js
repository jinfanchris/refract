// 导出一个压缩包：论文平铺在 papers 里，一篇一个 Markdown 文件；Index.md 按多级文件夹列出它们；refract-data 是用来导回插件的数据。
import { readLibrary, listFolders, folderTree, homesOf } from './library.js';
import { packPaper, packLayout } from './cloud.js';
import { DATA, paperMarkdown, nameAll, indexMarkdown } from './markdown.js';
import { zip, unzip } from './zip.js';

/** 一篇所在的文件夹，几个用分号隔开 */
export const pathsOf = (p, tree) => homesOf(p, tree).map((id) => tree.find((f) => f.id === id).path).join('; ');

/** 全部论文 → zip */
export async function exportAll(labels, onStep) {
  const [library, tree] = [await readLibrary(), folderTree(await listFolders())];
  const root = `Refract-${new Date().toLocaleDateString('sv')}`;
  const files = [];
  const list = Object.values(library).sort((a, b) => (a.rank ?? -a.added) - (b.rank ?? -b.added));
  const names = nameAll(list);
  files.push({ name: `${root}/Index.md`, text: indexMarkdown(list, tree, labels, names) });
  for (const [i, p] of list.entries()) {
    onStep(i + 1, list.length);
    files.push({ name: `${root}/papers/${names.get(p.id)}`, text: await paperMarkdown(p, { labels, path: pathsOf(p, tree) }) });
    files.push({ name: `${root}/${DATA}/papers/${i + 1}.json`, text: JSON.stringify(await packPaper(p.id)) });
  }
  files.push({ name: `${root}/${DATA}/library.json`, text: JSON.stringify(await packLayout()) });
  return { name: `${root}.zip`, blob: await zip(files), count: list.length };
}

/** 读回来：导出的 zip，或旧版的单个 json。只认 refract-data 里的数据，和导出时、现在的界面语言都无关。返回 { papers, layout } */
export async function readExport(file) {
  const wrong = () => new Error(T`这不是 Refract 导出的文件`);
  // 导入会覆盖现在的内容，所以先确认每一篇都读得懂，有一篇坏的就整个不导
  const checked = (all) => {
    const fine = (b) => b?.v === 1 && typeof b.id === 'string' && b.id && typeof b.meta?.formats === 'object' && b.meta.formats && typeof b.keys?.t === 'object' && b.keys.t;
    if (all.layout?.v !== 1 || !Array.isArray(all.layout.folders)) throw wrong();
    if (!all.papers.every(fine)) throw new Error(T`文件读不懂，可能不完整`);
    return all;
  };
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (head[0] === 0x50 && head[1] === 0x4b) {
    const got = await unzip(file, (n) => n.includes(`${DATA}/`) && n.endsWith('.json') && !n.startsWith('__MACOSX'));
    const layout = [...got].find(([n]) => n.endsWith(`${DATA}/library.json`))?.[1];
    if (!layout) throw wrong();
    return checked({ layout: JSON.parse(layout), papers: [...got].filter(([n]) => n.includes(`${DATA}/papers/`)).map(([, text]) => JSON.parse(text)) });
  }
  const all = JSON.parse(await file.text());
  if (all?.v === 1 && Array.isArray(all.papers) && all.layout) return checked(all);
  throw wrong();
}
