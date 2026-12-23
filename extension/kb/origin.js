// “引用脉络”和“值得补充”顶上的说明：引用关系怎么来的，现在各有几篇，正在补到哪了。
import { state, button, redraw } from './kb.js';

const { PT } = globalThis;
const { el } = PT;

export function origin(papers) {
  const from = papers.map((p) => state.rel.from.get(p.id) || '');
  const read = from.filter((x) => x === 'paper').length;
  const online = from.filter((x) => x && x !== 'paper').length;
  const none = from.length - read - online;
  const { left = 0, failed = false } = state.fill || { left: 1 };
  const now = failed ? T`公开论文库现在连不上，下次打开知识库再补` : left ? T`正在补全` : '';
  const turn = button(state.how ? T`收起说明` : T`引用关系怎么来的`, () => {
    state.how = !state.how;
    redraw();
  }, 'link');
  turn.setAttribute('aria-expanded', state.how);
  const head = el('div', 'ohead', el('span', '', T`${from.length} 篇里，${read + online} 篇有参考文献`), now ? el('span', left && !failed ? 'going' : '', now) : '', turn);
  if (!state.how) return el('div', 'origin', head);
  const step = (n, name, ...text) => el('div', 'ostep', el('b', '', T`${n} 篇`), el('strong', '', name), ...text.map((x) => el('p', '', x)));
  return el('div', 'origin full', head,
    el('div', 'osteps',
      step(read, T`打开过的，读论文`, T`打开论文时读它末尾的参考文献，最准。不需要翻译。`),
      step(online, T`没打开的，查公开论文库`, T`先按 DOI 查 Crossref，没有的再查 OpenAlex。知识库开着时自动补，以后打开了论文就换成从论文里读到的。`),
      step(none, left && !failed ? T`还在查，或者没查到` : T`两边都没有的`, T`打开一次就能补上。能直接打开 PDF 的先显示原文，不花 token。`)),
    el('p', 'ofoot', T`有了参考文献，就在这台电脑上按 DOI 和标题比对：两篇都在文献库里的，连成引用脉络；被两篇以上引用、文献库里没有的，列进值得补充。全程不用模型。`));
}
