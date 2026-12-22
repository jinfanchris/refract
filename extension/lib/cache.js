// 缓存：同样的内容只问一次模型。这里只管存取，哪篇论文用到了哪些由 library.js 记录。
import { PROMPT_VERSION } from './prompt.js';

const enc = new TextEncoder();

async function digest(text) {
  const hash = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(hash, 0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** scope 是模型来源、模型和语言；同一段原文在不同 scope 下各存一份 */
export const keyFor = async (scope, text) => `c:${await digest(`${PROMPT_VERSION}|${scope}|${text}`)}`;
export const refKeyFor = async (name) => `r:${await digest(name)}`;

export const read = async (key) => (await chrome.storage.local.get(key))[key] ?? null;
export const write = (key, value) => chrome.storage.local.set({ [key]: value });
