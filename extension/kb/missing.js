// 值得补充：文献库里没有、但选中文件夹里好几篇都引用了的文献，引用得越多越靠前。
import { state, tree, button, show } from './kb.js';
import { origin } from './origin.js';

const { PT } = globalThis;
const { el } = PT;
const FIRST = 100;

export async function addMissing(r) {
  const to = await PT.pickFolder({ title: T`添加到文献库`, ok: T`添加`, what: r.title, folders: tree.folders, current: ['*', 'recent'].includes(tree.place) ? tree.lastFolder : tree.place });
  if (!to) return;
  tree.say(T`正在查这篇论文`, null, 60000);
  try {
    await PT.api('addByTitle', { title: r.title, doi: r.doi, folder: to.id });
    tree.say(T`已添加到“${to.path}”`);
  } catch (e) {
    tree.say(e.message, null, 8000);
  }
  if (state.shown?.id === r.id) show(null);
  await tree.refresh();
}

export function drawMissing(box, papers) {
  const here = new Set(papers.map((p) => p.id));
  const known = papers.filter((p) => state.rel.from.has(p.id)).length;
  const list = state.rel.refs.map((r) => ({ ...r, by: r.by.filter((id) => here.has(id)) })).filter((r) => r.by.length > 1)
    .sort((a, b) => b.by.length - a.by.length || (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title));
  const all = list.length;
  list.splice(FIRST);
  if (!list.length) {
    const text = known < 2 ? T`这里至少要有两篇论文的参考文献，才能比较它们都引用了什么。可以在左边换一个文件夹，或者点“全部论文”。` : T`没有被两篇以上共同引用、而文献库里还没有的文献。`;
    return box.replaceChildren(origin(papers), el('div', 'empty', text));
  }
  const most = list[0].by.length;
  const y0 = box.scrollTop;
  box.replaceChildren(
    origin(papers), el('div', 'legend', el('span', 'note', T`这里至少两篇论文都引用了、但文献库里还没有的文献`, all > FIRST ? T`。共 ${all} 篇，先列引用最多的 ${FIRST} 篇` : '')),
    el('div', `table gaps${list.some((r) => r.author || r.year) ? '' : ' bare'}`, el('div', 'tr th', el('div', 'c-times', T`引用篇数`), el('div', 'c-title', T`标题`), el('div', 'c-authors', T`作者`), el('div', 'c-year', T`年份`), el('div', 'c-add')),
      ...list.map((r) => {
        const bar = el('i');
        bar.style.width = `${(r.by.length / most) * 46}px`;
        const add = button(T`添加`, () => addMissing(r), 'link');
        add.setAttribute('aria-label', T`添加到文献库：${r.title}`);
        const row = el('div', `tr${state.shown?.id === r.id ? ' on' : ''}`, el('div', 'c-times', el('b', '', String(r.by.length)), bar), el('div', 'c-title', r.title), el('div', 'c-authors', r.author), el('div', 'c-year', String(r.year)), el('div', 'c-add', add));
        row.children[1].title = r.title;
        row.tabIndex = 0;
        row.onclick = (e) => {
          if (!e.target.closest('button')) show('ref', r.id);
        };
        row.onkeydown = (e) => e.key === 'Enter' && e.target === row && show('ref', r.id);
        return row;
      })));
  box.scrollTop = y0;
}
