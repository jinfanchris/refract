// 设置只保存在本机 chrome.storage.local，并且只有插件自己的页面能读（见 background.js 的 setAccessLevel）。
export const DEFAULTS = {
  provider: '',            // '' 未选择 | 本机的 'claude' 'codex' 'agy' | 'openai' OpenAI 兼容接口
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: '',
  extraBody: '',           // 附加到请求体的 JSON，例如 {"reasoning_effort":"low"}
  claudeModel: 'sonnet',
  codexModel: '',          // 空表示用它自己的默认模型，下同
  agyModel: '',
  lang: '简体中文',
  ui: 'auto',              // 界面语言：'auto' 跟随 Chrome | 'zh-CN' | 'zh-TW' | 'en'
  concurrency: 4,
  range: 'seen',           // 翻译范围：'seen' 看到哪译到哪 | 'all' 打开就译整篇
  pdfFont: 'serif',
  explain: 'on',           // 划词解释：'on' | 'off'
  library: 'open',         // 左侧文献库：'open' | 'closed'
  libraryWidth: 260,
  openalexKey: '',         // 可选，用户自己的 OpenAlex 密钥，只发给 api.openalex.org
  looseFolded: false,      // “未分类”折起来没有；别的文件夹记在 folders 里
  lastFolder: '',          // 上次添加论文时选的文件夹
  autoLabels: { ccf: true, core: true, venue: true, dataset: true, github: true }, // 显示哪几种自动标签
};

export async function getSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  return { ...DEFAULTS, ...(settings || {}), autoLabels: { ...DEFAULTS.autoLabels, ...settings?.autoLabels } };
}

export async function saveSettings(patch) {
  const next = { ...(await getSettings()), ...patch };
  await chrome.storage.local.set({ settings: next });
  return next;
}

export function isConfigured(s) {
  if (LOCAL.includes(s.provider)) return true;
  if (s.provider === 'openai') return Boolean(s.baseUrl && s.model);
  return false;
}

export const LOCAL = ['claude', 'codex', 'agy'];

export const activeModel = (s) => ({ claude: s.claudeModel, codex: s.codexModel || 'default', agy: s.agyModel || 'default' })[s.provider] ?? s.model;
