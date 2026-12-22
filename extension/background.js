import './lib/build.js';
import './lib/words-tw.js';
import './lib/words-en.js';
import './lib/i18n.js';
import { getSettings, saveSettings, isConfigured, activeModel, LOCAL } from './lib/settings.js';
import { systemPrompt, userPrompt, SegmentParser, ASK, ASK_VERSION, withoutThinking, speaks } from './lib/prompt.js';
import { streamOpenAI, listModels } from './lib/openai.js';
import { restartHost, streamLocal, localStatus, setupLocal, loginLocal, logoutLocal, cloudCall, NEED } from './lib/local.js';
import { keyFor, refKeyFor, read, write } from './lib/cache.js';
import * as library from './lib/library.js';
import * as cloud from './lib/cloud.js';
import './lib/candy.js';
import './lib/names.js';
import './lib/signals.js';
import { findVenue, describeVenue, matchVenue } from './lib/venue.js';
import { paperMarkdown, fileName } from './lib/markdown.js';
import { fetchInTab, reachable, saveFile, filesSize, removeFiles, removeAllFiles } from './lib/files.js';
import { lookupPaper, checkOpenAlexKey } from './lib/papers.js';
import { authorsOf, authorInfo, pick } from './lib/authors.js';
import { LlmError } from './lib/errors.js';
import * as spend from './lib/spend.js';

const VIEWER = chrome.runtime.getURL('viewer/viewer.html');

// API key 存在 storage.local 里，不让注入网页的脚本读到。
chrome.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });

// 界面语言：后台启动时读一次，设置里改了跟着换
const title = () => chrome.action.setTitle({ title: T`Refract：翻译这篇论文，再点一次切换原文和译文` });
const speaking = getSettings().then((s) => T.set(s.ui)).then(title);
async function buildMenus() {
  await speaking;
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({ id: 'settings', title: T`选择模型和设置`, contexts: ['action'] });
  chrome.contextMenus.create({ id: 'library', title: T`打开知识库`, contexts: ['action'] });
  chrome.contextMenus.create({ id: 'translate', title: T`翻译这个页面`, contexts: ['action'] });
}
chrome.storage.local.onChanged.addListener(({ settings: c }) => {
  if (!c || (c.oldValue?.ui || 'auto') === (c.newValue?.ui || 'auto')) return;
  T.set(c.newValue?.ui || 'auto');
  title();
  buildMenus();
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await chrome.storage.local.set({ loaded: await fingerprint() });
  await buildMenus();
  if (reason !== 'install') return;
  const settings = await getSettings();
  if (!settings.provider) {
    // 本机已经登录好的直接用，省掉一次设置。Antigravity 的使用条款有限制，要用户自己选。
    for (const provider of ['claude', 'codex']) {
      const status = await localStatus(provider).catch(() => null);
      if (!status?.loggedIn) continue;
      await saveSettings({ provider });
      break;
    }
  }
  // 已经自动选好也打开设置页，让用户看到用的是什么、在哪里换。
  chrome.runtime.openOptionsPage();
});

// 从文件夹加载的插件，文件改了以后后台还是旧的，要重新加载才会更新。
// 加载时记下后台代码的指纹，之后和磁盘上的比，不一样就提醒用户重新加载。
const CODE = ['background.js', ...['authors', 'build', 'cache', 'cloud', 'errors', 'files', 'library', 'local', 'openai', 'papers', 'prompt', 'settings', 'signals', 'venue', 'venues', 'candy', 'names', 'i18n', 'words-tw', 'words-en', 'markdown'].map((n) => `lib/${n}.js`)];

async function fingerprint() {
  const parts = await Promise.all(CODE.map((f) => fetch(chrome.runtime.getURL(f)).then((r) => r.text())));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(parts.join('\n')));
  return [...new Uint8Array(hash, 0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function isStale() {
  if (chrome.runtime.getManifest().update_url) return false; // 从商店安装的由 Chrome 负责更新
  const { loaded } = await chrome.storage.local.get('loaded');
  return Boolean(loaded) && loaded !== await fingerprint();
}

chrome.contextMenus.onClicked.addListener(({ menuItemId }, tab) => {
  if (menuItemId === 'translate') run(tab, true);
  if (menuItemId === 'settings') openOptions(tab);
  if (menuItemId === 'library') openKb();
});

/** 记下是从哪一页打开的，设置页的“返回”要用 */
async function openOptions(from, section) {
  await chrome.storage.session.set({ optionsFrom: from?.id });
  if (section) await chrome.tabs.create({ url: `${chrome.runtime.getURL('options/options.html')}#${section}` });
  else await chrome.runtime.openOptionsPage();
}

const KB = chrome.runtime.getURL('kb/kb.html');

// 已经开着就切过去。from 是刚才点图标的那个网页，知识库里给一个“还是要翻译它”的按钮
async function openKb(from = null) {
  const [opened] = await chrome.runtime.getContexts({ contextTypes: ['TAB'], documentUrls: [KB] }).catch(() => []);
  if (from) await chrome.storage.session.set({ from: { id: from.id, title: from.title || from.url, at: Date.now() } });
  if (!opened) return void chrome.tabs.create({ url: KB });
  await chrome.tabs.update(opened.tabId, { active: true });
  await chrome.windows.update(opened.windowId, { focused: true });
}

// 阅读页发现后台是旧版时会请求重新加载插件；重新加载会关掉阅读页，这里再打开
chrome.storage.local.get('reopen').then(async ({ reopen }) => {
  if (!reopen) return;
  await chrome.storage.local.remove('reopen');
  await chrome.storage.local.set({ loaded: await fingerprint() }); // 先更新指纹，免得重新打开的页面又提示一次
  if (Date.now() - reopen.at < 60000) for (const url of reopen.urls) chrome.tabs.create({ url });
});

// ---------- 点击图标 ----------

chrome.action.onClicked.addListener((tab) => run(tab));

// 论文页面就翻译（再点切换原文和译文），其他页面打开知识库。force 为 true 时不判断，直接翻译
async function run(tab, force = false) {
  const url = tab.url || '';
  if (url.startsWith(VIEWER)) {
    chrome.tabs.sendMessage(tab.id, { type: 'pt-toggle' }).catch(() => {});
    return;
  }
  if (url.startsWith(KB)) return;
  const probe = await probePage(tab.id);
  const looksPdf = /\.pdf($|[?#])/i.test(url) || /^https?:\/\/(www\.)?arxiv\.org\/pdf\//.test(url);
  const pdfs = probe?.type === 'application/pdf' ? [url.split('#')[0]] : !probe && looksPdf ? [url] : probe?.pdfs || [];
  if (probe?.active) return void chrome.tabs.sendMessage(tab.id, { type: 'pt-toggle' }).catch(() => {});
  const known = probe && (await library.listPapers()).some((p) => p.formats.html?.url === url.split('#')[0]);
  if (!pdfs.length && !(probe?.paper || known || (probe && force))) return openKb(probe && tab);
  if (!isConfigured(await getSettings())) return openOptions(tab);
  if (pdfs.length) return openPdf(tab.id, pdfs);
  if (probe.full && !force) return openFullText(tab.id, url.split('#')[0], probe);
  await startOnPage(tab.id);
}

// pdfs 里第一个是这篇论文的固定地址，后面的是备用的下载地址
/** 摘要页：直接译全文。以前译过网页版或 PDF 的，回到那一版，译文用存下的，不再花 token */
async function openFullText(tabId, page, { full, title, doi }) {
  const paper = await library.savedPaper({ url: /^https?:\/\/([\w-]+\.)?arxiv\.org\//.test(page) ? page : full[0], title, doi });
  const { pdf, html } = paper?.formats || {};
  const share = (f) => (f?.total ? f.done / f.total : 0);
  if (html && html.url !== page && !/\/abs\//.test(html.url) && share(html) > share(pdf)) {
    await chrome.scripting.executeScript({ target: { tabId }, func: () => (globalThis.__ptLeaving = true) });
    await chrome.tabs.update(tabId, { url: html.url });
    return startWhenReady(tabId, '');
  }
  if (share(pdf)) return chrome.tabs.update(tabId, { url: viewerUrl(pdf.url) });
  await openPdf(tabId, full, () => startOnPage(tabId)); // 取不到 PDF（没有订阅等）就译这一页
}

async function openPdf(tabId, pdfs, orElse) {
  const [url] = pdfs;
  if (/^https?:/.test(url) && !/^https?:\/\/([\w-]+\.)?arxiv\.org\//.test(url) && !(await reachable(url))) {
    chrome.action.setBadgeText({ tabId, text: '…' }).catch(() => {});
    const file = await fetchInTab(tabId, pdfs);
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    if (file) await saveFile(url, file);
    else if (orElse) return orElse();
    else if (pdfs.length > 1) return tellPage(tabId, T`没能取到这篇论文的 PDF。请先确认你在这个网站能下载它（可能要登录，或者通过学校的网络访问），再点一次插件图标。`);
  }
  await chrome.tabs.update(tabId, { url: viewerUrl(url) });
}

const tellPage = (tabId, text) => chrome.scripting.executeScript({
  target: { tabId },
  args: [text],
  func: (message) => {
    document.getElementById('pt-notice')?.remove();
    const box = Object.assign(document.createElement('div'), { id: 'pt-notice', textContent: message, role: 'alert' });
    box.style.cssText = 'all:initial;position:fixed;top:16px;left:50%;transform:translateX(-50%);max-width:460px;box-sizing:border-box;padding:14px 18px;border-radius:10px;background:#0b1020;color:#fff;font:14px/1.6 -apple-system,"PingFang SC",sans-serif;box-shadow:0 8px 30px rgb(0 0 0/.3);z-index:2147483647';
    document.documentElement.append(box);
    setTimeout(() => box.remove(), 9000);
  },
}).catch(() => {});

// mode：'library' 从文献库打开，只读存档，不自动翻译；'fresh' 用当前模型重译；不填就是正常翻译
const viewerUrl = (url, mode) => `${VIEWER}?${mode ? `${mode}=1&` : ''}file=${encodeURIComponent(url)}`;

async function probePage(tabId) {
  try {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const has = (s) => Boolean(document.querySelector(s));
        const heading = (re) => [...document.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')].some((h) => re.test(h.textContent.trim()));
        // 学术网站给搜索引擎准备的信息最可靠；没有的话，既有摘要又有参考文献也算
        const paper = has('meta[name="citation_title" i], meta[name="citation_doi" i], meta[name="citation_author" i], article.ltx_document, .ltx_page_content')
          || (heading(/^(\d+\.?\s*)?(references|bibliography|参考文献)$/i) && (heading(/^(abstract|摘要)$/i) || has('#abstract, .abstract')));
        // 出版社的在线阅读页：网页里套着一个 PDF。ACM、Wiley、Taylor & Francis、Science 等用同一套网站程序，网址里都有 /doi/epdf/
        const doi = location.pathname.match(/^(.*\/doi\/)(?:epdf|pdf|pdfdirect|reader)\/(10\.\d{4,9}\/.+)$/);
        let pdfs = [];
        if (doi && document.contentType !== 'application/pdf') {
          const at = `${location.origin}${doi[1]}`;
          pdfs = [`${at}pdf/${doi[2]}`, `${at}pdf/${doi[2]}?download=true`, `${at}pdfdirect/${doi[2]}?download=true`];
        } else {
          // 其他网站（IEEE Xplore 等）看有没有占了大半个页面的 PDF 框
          for (const f of document.querySelectorAll('iframe, embed, object')) {
            const r = f.getBoundingClientRect();
            const src = f.src || f.data || '';
            if (!/^https?:/.test(src) || !(/pdf/i.test(src) || f.type === 'application/pdf') || r.width * r.height < 0.4 * innerWidth * innerHeight) continue;
            const u = new URL(src);
            u.hash = '';
            u.searchParams.delete('ref'); // IEEE 在这里带着来源页，每次都不一样
            pdfs = [u.href, src];
          }
        }
        // 摘要页：页面上没有正文，但说了 PDF 在哪
        const meta = (name) => document.querySelector(`meta[name="${name}" i]`)?.content?.trim() || '';
        let full = null;
        if (paper && !pdfs.length) {
          let body = 0;
          for (const el of document.querySelectorAll('p, div, [role="paragraph"]')) {
            const n = el.textContent.length;
            // 供复制的 BibTeX、EndNote 引用格式不算正文
            if (n >= 300 && !/^\s*(@\w+\s*\{|%0 |TY {2}-)/.test(el.textContent) && !el.closest('li, footer, nav, aside') && !el.querySelector('p, div, ul, ol, table, section, script, style')) body += n;
          }
          const here = location.pathname.match(/^(.*\/doi\/)(?:abs\/)?(10\.\d{4,9}\/.+)$/);
          const link = meta('citation_pdf_url');
          if (body < 6000 && link) {
            const u = new URL(link, location.href);
            if (u.host === location.host) u.protocol = location.protocol; // 有的网站这里还写着 http
            full = [u.href];
          } else if (body < 6000 && here && [...document.links].some((a) => /\/doi\/(e?pdf|pdfdirect|reader)\//.test(a.pathname) && a.pathname.endsWith(here[2]))) {
            const at = `${location.origin}${here[1]}`;
            full = [`${at}pdf/${here[2]}`, `${at}pdf/${here[2]}?download=true`, `${at}pdfdirect/${here[2]}?download=true`];
          }
        }
        return { pdfs, full, title: meta('citation_title'), doi: meta('citation_doi').replace(/^(doi:|https?:\/\/(dx\.)?doi\.org\/)/i, ''), type: document.contentType, active: Boolean(globalThis.__paperTranslator), leaving: Boolean(globalThis.__ptLeaving), paper };
      },
    });
    return r?.result;
  } catch {
    return null; // Chrome 自己的页面、应用商店，或没有授权的 file://
  }
}

async function startOnPage(tabId, mode = '') {
  const target = { tabId };
  await chrome.scripting.insertCSS({ target, files: ['content/html.css'] });
  const lang = T.resolve((await getSettings()).ui);
  await chrome.scripting.executeScript({ target, func: (m, l) => Object.assign(globalThis, { __ptMode: m, PT_LANG: l }), args: [mode, lang] });
  await chrome.scripting.executeScript({
    target,
    files: [...(lang === 'en' ? ['lib/words-en.js'] : lang === 'zh-TW' ? ['lib/words-tw.js'] : []), 'lib/i18n.js', 'lib/build.js', 'lib/tokens.js', 'lib/refs.js', 'lib/job.js', 'lib/candy.js', 'lib/names.js', 'lib/signals.js', 'content/ui.js', 'content/menus.js', 'content/panel.js', 'content/side.js', 'content/labels.js', 'content/library.js', 'content/html.js'],
  });
}

// 从文献库打开：阅读时在当前标签页里打开，从知识库页面则开新标签页
async function openFromLibrary({ id, format, spot, newTab }, sender) {
  const paper = (await library.listPapers()).find((p) => p.id === id);
  if (!paper) throw new Error(T`这篇论文已经不在文献库里`);
  const latest = Object.keys(paper.formats).sort((a, b) => paper.formats[b].at - paper.formats[a].at)[0];
  const kind = paper.formats[format] ? format : latest;
  const { url } = paper.formats[kind];
  if (spot) await chrome.storage.session.set({ spot: { paper: id, label: spot, url: paper.labels?.find((x) => x.id === spot)?.url || '', at: Date.now() } });
  const here = !newTab && sender.tab && !sender.url.startsWith(KB) ? sender.tab.id : null;
  // 在旧页面上做个记号，记号没了就说明新页面已经出来
  if (here && kind === 'html') await chrome.scripting.executeScript({ target: { tabId: here }, func: () => (globalThis.__ptLeaving = true) }).catch(() => {});
  const target = { url: kind === 'pdf' ? viewerUrl(url, 'library') : url };
  const tab = here ? await chrome.tabs.update(here, target) : await chrome.tabs.create(target);
  if (kind === 'html') startWhenReady(tab.id); // 论文主页（page）只打开，由用户在那里点图标
}

async function startWhenReady(tabId, mode = 'library') {
  for (let i = 0; i < 200; i++) {
    await new Promise((r) => setTimeout(r, 400));
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) return;
    if (tab.status !== 'complete') continue;
    const probe = await probePage(tabId);
    if (!probe) return; // 打不开的网址
    if (probe.leaving) continue;
    if (!probe.active) await startOnPage(tabId, mode);
    return;
  }
}

// ---------- 翻译任务 ----------

const MAX_TRIES = 4;
const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException(T`已取消`, 'AbortError'));
    }, { once: true });
  });

const streamOf = (settings) => (LOCAL.includes(settings.provider) ? streamLocal : streamOpenAI);

/** 问一次模型并记下用量。tag: { kind, paper }。中途停掉的也花了 token，按已经发出和收到的字数估 */
async function metered({ tag, ...args }) {
  let got = '';
  const guess = () => ({ input: spend.guessTokens(args.system + args.user), cached: 0, output: spend.guessTokens(got), guessed: true });
  try {
    const r = await streamOf(args.settings)({ ...args, onText: (t) => {
      got += t;
      args.onText(t);
    } });
    spend.record(args.settings, tag, r.usage || guess());
    return r;
  } catch (e) {
    if (got || e.name === 'AbortError') spend.record(args.settings, tag, guess());
    throw e;
  }
}

// 太久没有新内容就放弃这一次，免得一直干等。timeout 是两次收到内容之间最多等多久
async function streamWithin(timeout, args) {
  const ctl = new AbortController();
  let timer;
  const touch = () => {
    clearTimeout(timer);
    timer = setTimeout(() => ctl.abort(), timeout);
  };
  touch();
  try {
    return await metered({
      ...args,
      signal: args.signal ? AbortSignal.any([args.signal, ctl.signal]) : ctl.signal,
      onText: (t) => {
        touch();
        args.onText(t);
      },
    });
  } catch (e) {
    if (ctl.signal.aborted && !args.signal?.aborted) throw new LlmError(T`模型 ${timeout / 1000} 秒没有回应`, { code: 'timeout', retryable: true });
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

const BATCH_TIMEOUT = 180000;
// 接口可能是先思考再回答的模型，多等一会儿
const ASK_TIMEOUT = { claude: 25000, codex: 60000, agy: 60000, openai: 60000 };

const scopeOf = (s) => `${s.provider}|${activeModel(s)}|${s.lang}`;

async function runBatch({ segments, context }, paper, signal, emit) {
  const settings = await getSettings();
  const scope = scopeOf(settings); // 中途换了模型，这一批仍算原来的
  if (!isConfigured(settings)) throw new LlmError(T`还没有选择翻译模型`, { code: 'config', fatal: true });
  const system = systemPrompt({ lang: settings.lang, ...context });
  const left = new Map(segments.map((s) => [s.id, s]));

  for (let attempt = 1; ; attempt++) {
    const batch = [...left.values()];
    const parser = new SegmentParser(batch, (id, text) => {
      const seg = left.get(id);
      if (!seg || !text) return;
      left.delete(id);
      emit({ type: 'segment', id, text, scope });
    });
    try {
      const { truncated } = await streamWithin(BATCH_TIMEOUT, {
        settings, system, user: userPrompt(batch), signal, tag: { kind: 'translate', paper }, onText: (t) => parser.push(t),
      });
      parser.end(!truncated);
      return { truncated };
    } catch (e) {
      if (e.name === 'AbortError' || !e.retryable || attempt >= MAX_TRIES) throw e;
      if (!left.size) return { truncated: false };
      await sleep(Math.min(60, e.retryAfter || 2 ** attempt) * 1000 + Math.random() * 500, signal);
    }
  }
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'pt-ask') return serveAsk(port);
  if (port.name !== 'pt-translate') return;
  const running = new Map();
  const send = (msg) => {
    try {
      port.postMessage(msg);
    } catch {
      // 页面已经关掉
    }
  };
  // 这一次打开的论文：译好的段落先攒着，隔一会儿一起记到它名下
  let session = null;
  let timer;
  const scopes = new Set(); // 这个连接里用过的模型
  // 这个模型下全文各段的键，按文中顺序；导出时要按这个顺序排
  const orders = new Map();
  const orderIn = async (scope) => {
    if (!orders.has(scope)) orders.set(scope, await Promise.all(session.texts.map((t) => keyFor(scope, t))));
    return orders.get(scope);
  };
  const flush = async () => {
    clearTimeout(timer);
    timer = null;
    if (!session) return;
    const { pending, id, paper } = session;
    session.pending = new Map();
    for (const [scope, sizes] of pending) await library.addKeys(id, paper, scope, sizes, session.done, session.total, await orderIn(scope));
    if (session.done && session.source) {
      const { source } = session;
      session.source = null;
      await library.saveSource(id, source);
      // 自动标签：看首页和正文，再查论文库，不用模型
      if (await labelPaper(id, { ...session.signals, doi: paper.doi, arxiv: paper.arxiv }).catch(() => false)) chrome.tabs.sendMessage(port.sender.tab.id, { type: 'pt-library' }).catch(() => {});
    }
  };
  port.onDisconnect.addListener(() => {
    running.forEach((c) => c.abort());
    flush();
  });
  port.onMessage.addListener(async (msg) => {
    if (msg.type === 'lookup') {
      const settings = await getSettings();
      const fresh = msg.mode === 'fresh';
      const { id, hits, used } = await library.openPaper(msg.paper, msg.texts, { scope: scopeOf(settings), lang: settings.lang, fresh, peek: msg.mode === 'library' });
      session = { id, texts: msg.texts, paper: msg.paper, mode: msg.mode, fresh, source: { abs: msg.abstract, refs: msg.paper.refs }, signals: msg.signals, pending: new Map(), done: hits.filter(Boolean).length, total: hits.length };
      if (session.done) flush();
      send({ type: 'lookup', id, hits, used: used.map((s) => s.split('|').slice(0, 2).join('|')) });
    } else if (msg.type === 'cancel') {
      running.forEach((c) => c.abort());
    } else if (msg.type === 'accept') {
      // 译文通过占位符校验后才写入缓存，坏结果不会留下来。
      const { scope } = msg;
      if (!scopes.has(scope)) return;
      const key = await keyFor(scope, msg.source);
      await write(key, msg.text);
      session.done++;
      if (!session.pending.has(scope)) session.pending.set(scope, {});
      session.pending.get(scope)[key] = new TextEncoder().encode(msg.text).length;
      timer ??= setTimeout(flush, 1500);
    } else if (msg.type === 'finish') {
      await flush();
      if (session.fresh && !msg.failed) await library.dropOldScopes(session.id, session.paper.format, scopeOf(await getSettings()));
      send({ type: 'saved' });
    } else if (msg.type === 'batch') {
      const ctl = new AbortController();
      running.set(msg.batch, ctl);
      try {
        const { truncated } = await runBatch(msg, session?.id, ctl.signal, (m) => {
          scopes.add(m.scope);
          send({ ...m, batch: msg.batch });
        });
        send({ type: 'done', batch: msg.batch, truncated });
      } catch (e) {
        const cancelled = e.name === 'AbortError';
        send({ type: 'error', batch: msg.batch, cancelled, code: e.code, message: e.message || String(e) });
      } finally {
        running.delete(msg.batch);
      }
    }
  });
});

// ---------- 划词解释、论文介绍 ----------

const clip = (o, max) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, v.slice(0, max)]));

// 一个连接只问一个问题；页面断开连接就取消
function serveAsk(port) {
  const ctl = new AbortController();
  const send = (msg) => !ctl.signal.aborted && port.postMessage(msg);
  port.onDisconnect.addListener(() => ctl.abort());
  port.onMessage.addListener(async ({ kind, payload }) => {
    send({ type: 'start' }); // 页面靠这一条确认后台认识这种请求
    try {
      const answer = { explain, paper: introduce }[kind];
      if (!answer) return;
      const settings = await getSettings();
      if (!isConfigured(settings)) throw new LlmError(T`还没有选择翻译模型`, { code: 'config', fatal: true });
      const p = clip(payload, 6000);
      send({ type: 'done', text: await answer(p, settings, ctl.signal, (text) => send({ type: 'text', text })) });
    } catch (e) {
      if (e.name !== 'AbortError') send({ type: 'error', message: e.message || String(e), code: e.code });
    }
  });
}

async function ask({ system, user: question }, tag, settings, signal, onText) {
  let user = question;
  for (let attempt = 1; ; attempt++) {
    let raw = '';
    try {
      await streamWithin(ASK_TIMEOUT[settings.provider], { settings, system, user, signal, tag, onText: (t) => {
        raw += t;
        const soFar = withoutThinking(raw);
        if (speaks(soFar, settings.lang, false)) onText(soFar); // 语言不对就先不显示，等重答
      } });
      const text = withoutThinking(raw).trim();
      if (!text) throw new LlmError(T`模型没有返回内容`, { retryable: true });
      if (speaks(text, settings.lang) || attempt >= 2) return text;
      user += `\n\nYour last answer was not written in ${settings.lang}. Write it again, entirely in ${settings.lang}.`;
    } catch (e) {
      if (e.name === 'AbortError' || !e.retryable || attempt >= 2) throw e;
      await sleep(Math.min(10, e.retryAfter || 1.5) * 1000, signal);
    }
  }
}

// 解释和介绍的缓存不分模型：问过一次就一直用，换模型也不重问
async function remember(paper, key, text) {
  await write(key, text);
  if (paper) library.addExtra(paper, key, text.length * 3);
}

async function explain(p, settings, signal, onText) {
  const question = ASK.explain(p, settings.lang);
  const key = await keyFor(`explain${ASK_VERSION}|${settings.lang}`, question.user);
  const hit = await read(key);
  if (hit) return hit;
  // 缓存按完整的问题认，以前问过的还能用；真正发出去的只带用得上的部分
  const inTranslation = p.translation && !p.passage?.includes(p.selection);
  const brief = ASK.explain({ ...p, abstract: (p.abstract || '').slice(0, 500), before: (p.before || '').slice(-300), after: (p.after || '').slice(0, 300), translation: inTranslation ? p.translation : '' }, settings.lang);
  const text = await ask(brief, { kind: 'explain', paper: p.paper }, settings, signal, onText);
  await remember(p.paper, key, text);
  return text;
}

// 介绍跟着被引论文走，在哪篇里看过都不用再问；“为什么引用”跟着这一处的段落走
async function introduce(p, settings, signal, onText) {
  const { lang } = settings;
  const tag = { kind: 'intro', paper: p.paper };
  const refKey = await refKeyFor(refName(p));
  const whyKey = await keyFor(`why${ASK_VERSION}|${lang}`, [refKey, p.title, p.passage].join('\n'));
  const [ref, why] = [await read(refKey), await read(whyKey)];
  const both = (a, w) => `<about>${a}</about>\n<why>${w}</why>`;
  // 当时没查到摘要、现在有了，就重写一次介绍
  const about = ref?.thin?.[lang] && p.abstract ? '' : ref?.about?.[lang];
  if (about && why) return both(about, why);
  if (about) {
    onText(both(about, ''));
    const text = await ask(ASK.why({ ...p, about }, lang), tag, settings, signal, (t) => onText(both(about, t)));
    await remember(p.paper, whyKey, text);
    return both(about, text);
  }
  const text = await ask(ASK.paper(p, lang), tag, settings, signal, onText);
  const part = (tag) => text.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1].trim();
  if (part('about')) {
    await library.updateRef(refKey, (old) => ({ about: { ...old.about, [lang]: part('about') }, thin: { ...old.thin, [lang]: !p.abstract } }));
    if (p.paper) library.addExtra(p.paper, refKey, part('about').length * 3);
    if (part('why')) await remember(p.paper, whyKey, part('why'));
  }
  return text;
}

// ---------- 整理未分类的论文、提取概念 ----------

/** 分批问模型，每批的回答交给 use(第几篇 → 内容) */
async function askInBatches(kind, list, size, question, use) {
  const settings = await getSettings();
  if (!isConfigured(settings)) throw new LlmError(T`还没有选择模型`, { code: 'config' });
  for (let i = 0; i < list.length; i += size) {
    const part = list.slice(i, i + size);
    const sources = await library.readSources(part.map((p) => p.id));
    const text = await ask(await question(part.map((p) => ({ title: p.title, abs: (sources[p.id].abs || '').slice(0, 600) })), settings.lang), { kind }, settings, new AbortController().signal, () => {});
    await use([...text.matchAll(/<p id="?(\d+)"?>([\s\S]*?)<\/p>/g)].filter((m) => part[m[1] - 1]).map((m) => ({ id: part[m[1] - 1].id, text: m[2] })));
  }
}

/** 把未分类的论文放进现有的文件夹，不新建文件夹。返回 { placed: [id], left: 没有合适位置的篇数 } */
async function assignPapers() {
  const folders = library.folderTree(await library.listFolders());
  if (!folders.length) throw new Error(T`还没有文件夹，先建几个再分配`);
  const loose = (await library.listPapers()).filter((p) => p.title && !folders.some((f) => f.id === p.folder));
  const placed = [];
  await askInBatches('sort', loose, 25, (papers) => ASK.assign({ papers, folders: folders.map((f) => f.path) }), async (rows) => {
    placed.push(...await library.assignFolders(rows.map(({ id, text }) => ({ id, folder: folders[Number(text.match(/\d+/)?.[0]) - 1]?.id }))));
  });
  return { placed, left: loose.length - placed.length };
}

/** 给还没有概念的论文提取概念和一句话概括，知识库的图谱和索引要用 */
async function extractConcepts(ids) {
  const todo = (await library.listPapers()).filter((p) => ids.includes(p.id) && !p.tags && p.title);
  const used = new Map();
  for (const t of (await library.listPapers()).flatMap((p) => p.tags || [])) used.set(t, (used.get(t) || 0) + 1);
  const field = (text, tag) => text.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1].trim() || '';
  let count = 0;
  await askInBatches('concept', todo, 12, (papers, lang) => ASK.concepts({ papers, tags: [...used].sort((a, b) => b[1] - a[1]).slice(0, 80).map(([t]) => t) }, lang), async (rows) => {
    const results = rows.map(({ id, text }) => ({ id, gist: field(text, 'gist').slice(0, 300), tags: [...new Set(field(text, 'tags').split(/[;；]/).map((t) => t.trim().slice(0, 40)).filter(Boolean))].slice(0, 8) }));
    results.flatMap((r) => r.tags).forEach((t) => used.set(t, (used.get(t) || 0) + 1));
    await library.saveConcepts(results);
    count += results.length;
  });
  return count;
}

// ---------- 自动标签 ----------

const [PINK, , ORANGE, YELLOW, , GREEN, TEAL, SKY, BLUE, PURPLE, MAGENTA] = globalThis.PT_CANDY;
const RANK_COLORS = { 'ccf:a': PINK, 'ccf:b': ORANGE, 'ccf:c': YELLOW, 'core:a*': PURPLE, 'core:a': BLUE, 'core:b': SKY, 'core:c': TEAL };
/** 同一个会议总是同一种颜色，并且不和级别标签撞色 */
const venueColor = (name) => {
  const free = globalThis.PT_CANDY.filter((c) => !Object.values(RANK_COLORS).includes(c) && c !== GREEN && c !== MAGENTA).concat(TEAL, SKY);
  return free[[...name].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % free.length];
};

const describedLabels = async () => (await library.listLabels()).map(describeVenue);

const labelling = new Set();
/** signals: { head: 首页文字, meta: { venue, year }, open: { code, data } | null, doi, arxiv }。已经查定的不再查。返回有没有更新 */
const OPEN_RULES = 2; // 认代码和数据集的规则改了就加一
async function labelPaper(id, { head = '', meta = null, open = null, doi = '', arxiv = '' } = {}) {
  const p = (await library.readLibrary())[id];
  if (!p || labelling.has(id)) return false;
  const venueDue = !p.scan || (p.scan.until && p.scan.until < Date.now());
  const openDue = open && p.scan?.open !== OPEN_RULES;
  if (!venueDue && !openDue) return false;
  labelling.add(id);
  try {
    const found = [];
    const kinds = [];
    const scan = {};
    if (venueDue) {
      const { venue, sure, preprint } = await findVenue({ title: p.title, doi: doi || id.match(/^doi:(.+)/)?.[1] || '', arxiv: arxiv || id.match(/^arxiv:(.+)/)?.[1] || '', head: String(head).slice(0, 12000), meta });
      kinds.push('ccf', 'core', 'venue');
      const rank = (kind, name, value) => value && found.push({ id: `${kind}:${value.toLowerCase()}`, name: `${name} ${value}`, color: RANK_COLORS[`${kind}:${value.toLowerCase()}`], side: 'left' });
      rank('ccf', 'CCF', venue?.ccf);
      rank('core', 'CORE', venue?.core);
      if (venue) found.push({ id: venue.id, name: venue.name, color: venueColor(venue.name), side: 'left', text: `${venue.side || ''}'${String(venue.year).slice(-2)}` });
      // 预印本一个月后再看有没有发表；没查成的明天再查
      scan.until = sure ? 0 : Date.now() + (preprint ? 720 : 24) * HOUR;
    }
    if (openDue) {
      kinds.push('dataset', 'github');
      if (open.data) found.push({ id: 'dataset', name: 'Dataset', color: GREEN, side: 'right', url: typeof open.data === 'string' ? open.data : '' });
      if (open.code) found.push({ id: 'github', name: 'Code', color: MAGENTA, side: 'right', url: open.code });
      scan.open = OPEN_RULES;
    }
    // 以前认出来的、用户自己加的，这次没认出来也留着
    if (openDue && p.scan?.open) for (const l of p.labels || []) if (['dataset', 'github'].includes(l.id) && !found.some((f) => f.id === l.id)) found.push({ ...l, name: l.id === 'github' ? 'Code' : 'Dataset', color: l.id === 'github' ? MAGENTA : GREEN, side: 'right' });
    await library.addAuto(id, found, kinds, scan);
    return true;
  } finally {
    labelling.delete(id);
  }
}

// ---------- 引用页：把被引论文加进文献库 ----------

const webUrl = (u) => (/^https?:\/\//i.test(u) ? u : '');
/** 页面传来的被引论文 → 文献库认得的样子。url 是 PDF，page 是论文主页；连主页都没有就给搜索页 */
function citedPaper(paper) {
  const { title = '', doi = '', arxiv = '', pdf = '', url = '' } = clip(paper, 1000);
  const ax = /^(\d{4}\.\d{4,5}|[a-z-]+(\.[A-Z]{2})?\/\d{7})$/.test(arxiv) ? arxiv : '';
  const home = doi ? `https://doi.org/${doi}` : webUrl(url);
  return { title, doi, arxiv: ax, url: ax ? `https://arxiv.org/pdf/${ax}` : webUrl(pdf), home, page: home || `https://scholar.google.com/scholar?q=${encodeURIComponent(title.slice(0, 200))}` };
}

/** 发表处的名字 → 和文献库里一样的标签。只查插件自带的表，不联网 */
async function venueLabels(name, year) {
  const { autoLabels } = await getSettings();
  const own = await describedLabels();
  const yy = /^\d{4}$/.test(year) ? `'${year.slice(-2)}` : '';
  const { venue, side } = (/arxiv/i.test(name) ? { venue: { abbr: 'arXiv' }, side: '' } : matchVenue(name)) || {};
  if (!venue) return [];
  const rank = (kind, title, value) => (value && !side ? [{ kind, id: `${kind}:${value.toLowerCase()}`, name: `${title} ${value}`, color: RANK_COLORS[`${kind}:${value.toLowerCase()}`] }] : []);
  return [...rank('ccf', 'CCF', venue.ccf), ...rank('core', 'CORE', venue.core), { kind: 'venue', id: `venue:${venue.abbr.toLowerCase().replace(/[^a-z0-9]/g, '')}`, name: `${venue.abbr}${side}${yy}`, color: venueColor(venue.abbr), full: venue.full || '' }]
    .filter((l) => autoLabels[l.kind] !== false).map((l) => ({ name: l.name, full: l.full || '', color: own.find((x) => x.id === l.id)?.color || l.color }));
}

async function refState({ paper, venue = '', year = '' }) {
  const cited = citedPaper(paper);
  const folders = library.folderTree(await library.listFolders());
  const p = await library.savedPaper(cited);
  const folder = p && folders.find((f) => f.id === p.folder);
  return {
    can: Boolean(cited.title),
    opens: cited.url ? 'pdf' : cited.home ? 'page' : 'search',
    saved: p && { id: p.id, folder: folder?.id || '', path: folder?.path || '', done: Math.max(...Object.values(p.formats).map((f) => f.done || 0)) },
    folders: folders.map(({ id, name, depth }) => ({ id, name, depth })),
    labels: await venueLabels(String(venue), String(year)),
  };
}

/** 只登记，不翻译。发表信息和级别照常查好，标签就有了 */
async function addRef({ paper, folder, abstract }, sender) {
  const cited = citedPaper(paper);
  if (!cited.title) throw new Error(T`这条参考文献没有认出标题`);
  const id = await library.addUntranslated(cited, folder);
  if (typeof abstract === 'string' && abstract) await library.saveSource(id, { abs: abstract });
  const tell = () => sender.tab && chrome.tabs.sendMessage(sender.tab.id, { type: 'pt-library' }).catch(() => {});
  tell();
  labelPaper(id, cited).then((done) => done && tell(), () => {});
  return { id };
}

/** 以前译过、还没有标签的论文：发表信息查论文库，代码和数据集从存下的译文里找 */
async function labelOld(id) {
  const [keys, sources] = [await library.readKeys(id), await library.readSources([id])];
  const saved = await chrome.storage.local.get(Object.values(keys.t).flat());
  const text = [sources[id].abs || '', ...Object.values(saved)].filter((t) => typeof t === 'string').join('\n').replace(/<\/?[xg]\d+\/?>/g, ' ');
  return labelPaper(id, { open: globalThis.PT.findOpen({ text }) });
}

// ---------- 备份 ----------

const syncNow = () => cloud.sync((ids) => library.removePapers(ids));

// 论文库有改动就过几秒备份一次；没有改动不碰文件
let syncTimer;
chrome.storage.local.onChanged.addListener((c) => {
  if (!c.library && !c.folders && !c.labels && !c.layoutMod) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => (await cloud.dirty()) && syncNow().catch(() => {}), 5000);
});
chrome.runtime.onStartup.addListener(() => syncNow().catch(() => {}));

// ---------- 被引论文的信息 ----------

// 同一篇在不同论文的参考文献里写法不同，标题最稳定
const refName = ({ title, refTitle = title, doi, arxiv, raw }) => {
  const t = library.titleKey(refTitle);
  return t.length >= 12 ? t : doi || arxiv || library.titleKey(raw);
};

const HOUR = 3600e3;
const lookups = new Map(); // 正在查的，同一篇同时只查一次

/** 有论文库没查成又什么都没有，不能说“没有查到” */
function told({ info, unsure }) {
  if (!info && unsure) throw new Error(T`论文库暂时查不了，稍后再试`);
  return info;
}

async function paperInfo(ref, paper) {
  const name = refName(ref);
  if (!name) return null;
  const key = await refKeyFor(name);
  const saved = await read(key);
  if (saved?.at && (!saved.until || saved.until > Date.now())) {
    if (paper) library.addExtra(paper, key, JSON.stringify(saved).length);
    return told(saved);
  }
  if (!lookups.has(key)) {
    const job = lookupPaper(ref).then(async ({ info, sure }) => {
      // 查全了就一直用；没查到过 30 天再试，有论文库没查成过一天再试
      const until = sure ? (info ? 0 : Date.now() + 720 * HOUR) : Date.now() + (info ? 24 : 1) * HOUR;
      const next = await library.updateRef(key, (old) => ({ info: info || old.info || null, at: Date.now(), until, unsure: !sure }));
      if (paper) library.addExtra(paper, key, JSON.stringify(next).length);
      return told(next);
    });
    lookups.set(key, job);
    // 全都没查成（多半是断网或限流）：一分钟内不再重复请求
    job.then(() => lookups.delete(key), () => setTimeout(() => lookups.delete(key), 60000));
  }
  return lookups.get(key);
}

// ---------- 作者 ----------

// 名单跟着论文存；查到的作者单独存一条，30 天后再更新
async function peopleOf(ref, paper) {
  const key = await refKeyFor(refName(ref));
  const saved = await read(key);
  if (saved?.people?.length) return saved.people;
  const { people, partial } = await authorsOf(ref);
  if (people.length && !partial) {
    const next = await library.updateRef(key, () => ({ people }));
    if (paper) library.addExtra(paper, key, JSON.stringify(next).length);
  }
  return people;
}

async function lookupAuthor(name, ref, paper) {
  const person = pick(await peopleOf(ref, paper).catch(() => []), name) || { name, id: '', orcid: '', at: '' };
  const key = await refKeyFor(`author|${person.id || person.name}`);
  const saved = await read(key);
  if (saved && saved.at > Date.now() - (saved.info.partial ? 1 : 720) * HOUR) return saved.info;
  const info = await authorInfo(person);
  const next = await library.updateRef(key, () => ({ info, at: Date.now() }));
  if (paper) library.addExtra(paper, key, JSON.stringify(next).length);
  return info;
}

// ---------- 设置页和页面脚本用到的小接口 ----------

const cleanRef = (ref) => ({ raw: '', authors: '', title: '', year: '', doi: '', arxiv: '', url: '', ...clip(ref, 1000) });

const NAMES = { claude: 'Claude Code', codex: 'ChatGPT', agy: 'Antigravity' };
const claudeModels = () => [{ id: 'haiku', name: T`Haiku（最快，最省）` }, { id: 'sonnet', name: T`Sonnet（均衡）` }, { id: 'opus', name: T`Opus（质量最好，较慢）` }];

/** 工具栏里选模型用。check 为假时直接给上次查到的，马上能显示 */
async function modelList(check) {
  const s = await getSettings();
  const { localModels: known = {} } = await chrome.storage.session.get('localModels');
  if (check) {
    await Promise.all(LOCAL.map(async (p) => {
      if (known[p]?.at > Date.now() - 300000 && known[p].state === 'ready') return;
      const r = await localStatus(p, true).then((x) => ({ state: !x.installed && !x.path ? 'install' : x.loggedIn ? 'ready' : 'login', models: x.models || [] }), (e) => ({ state: e.code === 'no-host' ? 'host' : 'error', models: [] }));
      known[p] = { ...r, at: Date.now() };
    }));
    await chrome.storage.session.set({ localModels: known });
  }
  const own = (p) => [{ id: 'default', name: p === 'agy' ? T`推荐（最省 token）` : T`默认模型` }, ...(known[p]?.models || [])];
  const withChosen = (list, id) => (list.some((m) => m.id === id) ? list : [...list, { id, name: id }]);
  const chosen = { claude: s.claudeModel, codex: s.codexModel || 'default', agy: s.agyModel || 'default' };
  return {
    provider: s.provider, model: activeModel(s),
    groups: [
      ...LOCAL.map((p) => ({ provider: p, name: NAMES[p], state: known[p]?.state || (p === s.provider ? 'ready' : 'checking'), models: withChosen(p === 'claude' ? claudeModels() : own(p), chosen[p]) })),
      { provider: 'openai', name: T`OpenAI 兼容接口`, state: isConfigured({ ...s, provider: 'openai' }) && s.apiKey + s.baseUrl.match(/localhost|127\.0\.0\.1/) ? 'ready' : 'setup', models: s.model ? [{ id: s.model, name: s.model }] : [] },
    ],
  };
}

async function setModel({ provider, model }) {
  const s = await getSettings();
  if (!/^[\w.:/@ -]{1,80}$/.test(model)) throw new Error(T`模型名不对`);
  if (provider === 'claude' && claudeModels().some((m) => m.id === model)) await saveSettings({ provider, claudeModel: model });
  else if (provider === 'codex' || provider === 'agy') await saveSettings({ provider, [`${provider}Model`]: model === 'default' ? '' : model });
  else if (provider === 'openai' && model === s.model) await saveSettings({ provider });
  else throw new Error(T`没有这个模型`);
  return api.config();
}

const api = {
  models: ({ check }) => modelList(check),
  setModel,
  async setFont({ font }) {
    await saveSettings({ pdfFont: font === 'sans' ? 'sans' : 'serif' });
  },
  async config() {
    const s = await getSettings();
    // Codex 和 Antigravity 并发高了会被限流，条款也不鼓励大量并发
    const concurrency = ['codex', 'agy'].includes(s.provider) ? Math.min(2, s.concurrency) : s.concurrency;
    return { concurrency, range: s.range, provider: s.provider, model: activeModel(s), lang: s.lang, pdfFont: s.pdfFont, explain: s.explain === 'on', library: s.library === 'open', libraryWidth: s.libraryWidth, build: globalThis.PT_BUILD, stale: await isStale() };
  },
  openOptions: ({ section }, sender) => openOptions(sender.tab, section),
  clearSpend: () => spend.clearSpend(),
  checkOpenAlexKey: () => checkOpenAlexKey(),
  async setExplain({ on }) {
    await saveSettings({ explain: on ? 'on' : 'off' });
  },
  async setLibraryWidth({ width }) {
    await saveSettings({ libraryWidth: Math.max(180, Math.min(560, Math.round(width))) });
  },
  async setLibrary({ open }) {
    await saveSettings({ library: open ? 'open' : 'closed' });
  },
  paper: ({ ref, paper }) => paperInfo(cleanRef(ref), paper),
  authors: async ({ ref, paper }) => (await peopleOf(cleanRef(ref), paper)).map((p) => p.name),
  author: ({ name, ref, paper }) => lookupAuthor(String(name).slice(0, 120), cleanRef(ref), paper),
  library: async () => ({ papers: await library.listPapers(), folders: library.folderTree(await library.listFolders()), labels: await describedLabels(), kinds: (await getSettings()).autoLabels, looseFolded: (await getSettings()).looseFolded, bytes: (await library.totalBytes()) + (await filesSize()) }),
  async openKb(_, sender) {
    // 记下从哪篇论文过来的，知识库里给“返回论文”
    if (sender.tab && !sender.url.startsWith(chrome.runtime.getURL('options/')) && !sender.url.startsWith(KB)) await chrome.storage.session.set({ back: { tab: sender.tab.id, url: sender.tab.url, title: sender.tab.title } });
    await openKb();
  },
  /** 设置页的“返回”：回到打开它的那一页；那一页已经关了，就回最近的论文或知识库 */
  async leaveOptions(_, sender) {
    const { optionsFrom } = await chrome.storage.session.get('optionsFrom');
    const tab = optionsFrom && await chrome.tabs.get(optionsFrom).catch(() => null);
    if (tab) {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
    } else if ((await library.listPapers()).length) await api.backToPaper();
    else await openKb();
    await chrome.storage.session.remove('optionsFrom');
    if (sender.tab) await chrome.tabs.remove(sender.tab.id);
  },
  /** 回到刚才那篇论文：标签页还在就切过去，不在就重新打开；没有记录时打开最近看过的 */
  async backToPaper() {
    const { back } = await chrome.storage.session.get('back');
    const tab = back && await chrome.tabs.get(back.tab).catch(() => null);
    if (tab && tab.url === back.url) {
      await chrome.tabs.update(tab.id, { active: true });
      return void await chrome.windows.update(tab.windowId, { focused: true });
    }
    if (back?.url.startsWith(VIEWER)) return void await chrome.tabs.create({ url: back.url });
    const papers = await library.listPapers();
    const p = papers.find((x) => back && Object.values(x.formats).some((f) => f.url === back.url.split('#')[0])) || papers.sort((a, b) => b.at - a.at)[0];
    if (p) await openFromLibrary({ id: p.id, format: back ? 'html' : undefined }, { url: KB });
  },
  async translateTab({ id }) {
    const tab = await chrome.tabs.get(id);
    await chrome.tabs.update(id, { active: true });
    await run(tab, true);
  },
  addFolder: ({ name, parent }) => library.addFolder(name, parent),
  renameFolder: ({ id, name }) => library.renameFolder(id, name),
  removeFolder: ({ id }) => library.removeFolder(id),
  foldFolder: ({ id, folded }) => (id ? library.foldFolder(id, folded) : saveSettings({ looseFolded: folded })),
  setFolder: ({ ids, folder }) => library.setFolder(ids, folder),
  movePaper: ({ id, folder, before }) => library.movePaper(id, folder, before),
  moveFolder: ({ id, parent, before }) => library.moveFolder(id, parent, before),
  setTags: ({ id, tags }) => library.setTags(id, tags),
  setNotes: ({ id, notes }) => library.setNotes(id, notes),
  assignPapers: () => assignPapers(),
  extractConcepts: ({ ids }) => extractConcepts(ids),
  labels: () => describedLabels(),
  async saveLabels({ labels, kinds, paper }) {
    const autos = (await describedLabels()).filter((l) => !l.id.startsWith('u:'));
    // 写了年份的（SIGIR'23）算用户自己的标签；没写年份、又和已有的自动标签同名的，并过去
    const twin = (name) => (globalThis.PT.readLabel(name).year ? '' : autos.find((l) => globalThis.PT.labelNames(l).some((n) => globalThis.PT.sameLabel(name, n)))?.id || '');
    const made = await library.saveLabels(labels, { twin, paper });
    await saveSettings({ autoLabels: { ...(await getSettings()).autoLabels, ...Object.fromEntries(Object.entries(kinds || {}).map(([k, v]) => [k, Boolean(v)])) } });
    return made;
  },
  setPaperLabel: ({ paper, id, on }) => library.setPaperLabel(paper, id, on),
  labelOld: ({ id }) => labelOld(id),
  /** 从别处点了 Code、Dataset，论文打开后来取要跳到哪里 */
  async takeSpot({ id }) {
    const { spot } = await chrome.storage.session.get('spot');
    if (!spot || spot.paper !== id) return null;
    await chrome.storage.session.remove('spot');
    return Date.now() - spot.at < 120000 ? spot : null;
  },
  async removePapers({ ids }) {
    await library.removePapers(ids);
    await cloud.forget(ids);
  },
  /** 回收站：本机删的，加上备份里有、本机没有的。error 是云盘那边读不到时的原因 */
  async trash() {
    const here = Object.values(await library.readTrash()).map((p) => ({ id: p.id, title: p.title || p.name, gone: p.gone, size: p.size }));
    const there = await cloud.listDeleted().catch((e) => ({ error: e.message }));
    return { items: [...here, ...(there.error ? [] : there)].sort((a, b) => b.gone - a.gone), error: there.error || '' };
  },
  async restorePapers({ ids }) {
    const trash = await library.readTrash();
    await library.restorePapers(ids.filter((id) => trash[id]));
    const rest = ids.filter((id) => !trash[id]);
    if (rest.length) await cloud.restoreDeleted((await cloud.listDeleted()).filter((x) => rest.includes(x.id)).map((x) => x.file));
  },
  async purgePapers({ ids }) {
    if (await cloud.waiting()) await syncNow(); // 刚删的还没挪进备份的回收站，先挪
    const trash = await library.readTrash();
    const there = await cloud.listDeleted().catch(() => []);
    await removeFiles(ids.map((id) => trash[id]?.formats.pdf?.url).filter(Boolean));
    await library.purgePapers(ids);
    await cloud.purgeDeleted(ids.map((id) => ({ id, file: there.find((x) => x.id === id)?.file })));
  },
  openPaper: openFromLibrary,
  refState,
  addRef,
  restart: (_, sender) => startOnPage(sender.tab.id, 'fresh'),
  async usage() {
    const u = await library.usage();
    return { ...u, bytes: u.bytes + (await filesSize()) };
  },
  removeStray: () => library.removeStray(),
  async removeAll() {
    await removeAllFiles();
    await library.removeAll();
    await cloud.detach();
  },
  async localStatus({ provider, models }) {
    const s = await localStatus(provider, models);
    const outdated = (s.version || 1) < NEED;
    if (outdated) restartHost(); // 用户可能正在更新它
    return { ...s, outdated };
  },
  setupLocal: ({ provider, action }) => setupLocal(provider, action),
  async loginLocal({ provider }) {
    await chrome.storage.session.remove('signIn');
    await loginLocal(provider, (url) => chrome.storage.session.set({ signIn: { provider, url } }));
    await chrome.storage.session.remove(['signIn', 'localModels']);
  },
  async logoutLocal({ provider }) {
    await logoutLocal(provider);
    await chrome.storage.session.remove('localModels'); // 工具栏里的模型菜单下次重新检测
  },
  cloud: () => cloud.cloudState(),
  cloudPlaces: async () => (await cloudCall('places')).places,
  cloudPick: async () => (await cloudCall('pick')).path,
  async cloudConnect({ root, name }) {
    await cloudCall('scan', { root }); // 先确认能读写，再记下来
    await cloud.connect(root, name);
    return syncNow();
  },
  cloudSync: () => syncNow(),
  async cloudRestore() {
    await cloud.readAll();
    return syncNow();
  },
  cloudReveal: async () => cloudCall('reveal', { root: (await cloud.cloudState()).root }),
  cloudDisconnect: () => cloud.disconnect(),
  async exportPaper({ id }) {
    const p = (await library.readLibrary())[id];
    const folder = library.folderTree(await library.listFolders()).find((f) => f.id === p.folder);
    return { name: fileName(p), text: await paperMarkdown(p, { labels: await describedLabels(), path: folder?.path || '' }) };
  },
  importPaper: ({ bundle }) => cloud.mergePaper(bundle),
  importLayout: ({ layout }) => cloud.mergeLayout(layout),
  async listModels({ settings }) {
    return listModels(settings);
  },
  async test() {
    const settings = await getSettings();
    if (!isConfigured(settings)) throw new LlmError(T`先选好模型再测试`);
    const out = [];
    const t0 = Date.now();
    const sample = [{ id: 1, text: 'Tail latency dominates the performance of synchronous pretraining jobs.' }];
    const parser = new SegmentParser(sample, (id, text) => out.push(text));
    await metered({
      settings,
      tag: { kind: 'test' },
      system: systemPrompt({ lang: settings.lang }),
      user: userPrompt(sample),
      onText: (t) => parser.push(t),
    });
    parser.end(true);
    if (!out.length) throw new LlmError(T`模型有回应，但没有按约定的格式输出译文，换一个模型试试`);
    return { text: out[0], ms: Date.now() - t0 };
  },
};

const FOR_PAGES = new Set(['config', 'models', 'setModel', 'openOptions', 'setExplain', 'setLibrary', 'paper', 'authors', 'author', 'library', 'removePapers', 'restorePapers', 'openPaper', 'refState', 'addRef', 'restart',
  'openKb', 'assignPapers', 'saveLabels', 'setPaperLabel', 'labelOld', 'takeSpot', 'exportPaper', 'setLibraryWidth', 'addFolder', 'renameFolder', 'removeFolder', 'foldFolder', 'setFolder', 'movePaper', 'moveFolder']);

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const fn = Object.hasOwn(api, msg?.api) && api[msg.api];
  if (!fn) return;
  // 网页里的内容脚本只能用这几个接口，其余只对插件自己的页面开放。
  const internal = sender.url?.startsWith(chrome.runtime.getURL(''));
  if (!internal && !FOR_PAGES.has(msg.api)) return;
  speaking.then(() => fn(msg, sender)).then(
    (value) => reply({ ok: true, value }),
    (e) => reply({ ok: false, message: e.message || String(e), code: e.code }),
  );
  return true;
});
