// token 用量：每问一次模型记一笔，按天、来源、模型、用途、论文合并。只存在这台电脑上，不备份也不导出。
// storage 里的 spend: { '2026-12-22': { [来源⇥模型⇥用途⇥论文 id]: [次数, 输入, 其中读缓存的, 输出, 其中估算的次数] } }
import { activeModel } from './settings.js';

const store = chrome.storage.local;
let queue = Promise.resolve();
const serial = (run) => (queue = queue.then(run, run));

const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** 服务没报用量时按字数估：中日韩一个字算一个，其余四个字符算一个 */
export const guessTokens = (text) => {
  const wide = (text.match(/[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/g) || []).length;
  return Math.ceil(wide + (text.length - wide) / 4);
};

/** kind: translate | explain | intro | sort | concept | test；usage: { input, cached, output, guessed } */
export const record = (settings, { kind, paper = '' }, usage) => serial(async () => {
  const { spend = {} } = await store.get('spend');
  const day = (spend[dayOf()] ??= {});
  const row = (day[[settings.provider, activeModel(settings), kind, paper].join('\t')] ??= [0, 0, 0, 0, 0]);
  [1, usage.input, usage.cached, usage.output, usage.guessed ? 1 : 0].forEach((n, i) => (row[i] += n || 0));
  await store.set({ spend });
}).catch(() => {}); // 记账失败不能影响翻译

/** 摊平成一条条，设置页用 */
export async function readSpend() {
  const { spend = {} } = await store.get('spend');
  return Object.entries(spend).flatMap(([day, rows]) => Object.entries(rows).map(([key, [calls, input, cached, output, guessed]]) => {
    const [provider, model, kind, paper] = key.split('\t');
    return { day, provider, model, kind, paper, calls, input, cached, output, guessed, total: input + output };
  })).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

export const clearSpend = () => serial(() => store.remove('spend'));
