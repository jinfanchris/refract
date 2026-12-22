import { LlmError } from './errors.js';

const trimBase = (url) => url.trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '');

function headers(settings) {
  const h = { 'Content-Type': 'application/json' };
  if (settings.apiKey) h.Authorization = `Bearer ${settings.apiKey.trim()}`;
  // Anthropic 的接口要求浏览器来源的请求显式带上这个头。
  if (/^https:\/\/api\.anthropic\.com\//.test(settings.baseUrl)) h['anthropic-dangerous-direct-browser-access'] = 'true';
  return h;
}

async function readError(res) {
  const text = await res.text().catch(() => '');
  try {
    const j = JSON.parse(text);
    return j.error?.message || j.message || (typeof j.error === 'string' ? j.error : '') || text.slice(0, 300);
  } catch {
    return text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
  }
}

function toError(status, detail, retryAfter) {
  const tail = detail ? `：${detail}` : '';
  if (status === 401 || status === 403) return new LlmError(T`接口拒绝了密钥（${status}）${tail}`, { code: 'auth', fatal: true });
  if (status === 402) return new LlmError(T`账户余额不足（402）${tail}`, { code: 'quota', fatal: true });
  if (status === 404) return new LlmError(T`接口地址或模型名不存在（404）${tail}`, { code: 'config', fatal: true });
  if (status === 429 && /insufficient_quota|exceeded your current quota|余额/i.test(detail)) {
    return new LlmError(T`账户额度已用完（429）${tail}`, { code: 'quota', fatal: true });
  }
  if (status === 429 || status === 408 || status >= 500) {
    return new LlmError(T`接口暂时不可用（${status}）${tail}`, { code: 'busy', retryable: true, retryAfter });
  }
  return new LlmError(T`接口返回错误（${status}）${tail}`, { code: 'request' });
}

async function request(url, init) {
  try {
    return await fetch(url, init);
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new LlmError(T`连不上接口 ${new URL(url).host}`, { code: 'network', retryable: true });
  }
}

export async function listModels(settings) {
  const res = await request(`${trimBase(settings.baseUrl)}/models`, { headers: headers(settings) });
  if (!res.ok) throw toError(res.status, await readError(res), 0);
  const body = await res.json();
  const list = Array.isArray(body) ? body : body.data || body.models || [];
  return list.map((m) => m.id || m.name).filter(Boolean).sort();
}

// 流式返回默认不带用量，要用 stream_options 要。不认识这个参数的服务记下来，以后不再带
const noUsage = new Set();
const knows = new Set();

const countUsage = (u) => u && {
  input: u.prompt_tokens || 0,
  cached: u.prompt_tokens_details?.cached_tokens ?? u.prompt_cache_hit_tokens ?? 0,
  output: u.completion_tokens || 0,
};

export async function streamOpenAI({ settings, system, user, onText, signal }) {
  let extra = {};
  if (settings.extraBody?.trim()) {
    try {
      extra = JSON.parse(settings.extraBody);
    } catch {
      throw new LlmError(T`“附加请求参数”不是合法的 JSON`, { code: 'config', fatal: true });
    }
  }
  const base = trimBase(settings.baseUrl);
  const post = (options) => request(`${base}/chat/completions`, {
    method: 'POST',
    headers: headers(settings),
    signal,
    body: JSON.stringify({
      model: settings.model,
      stream: true,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      ...options,
      ...extra,
    }),
  });
  const asks = !noUsage.has(base) && !('stream_options' in extra);
  let res = await post(asks ? { stream_options: { include_usage: true } } : {});
  if (asks && [400, 422].includes(res.status) && !knows.has(base)) {
    // 可能就是不认识 stream_options，去掉再试一次
    const plain = await post({});
    if (plain.ok) {
      noUsage.add(base);
      res = plain;
    }
  } else if (asks && res.ok) knows.add(base);
  if (!res.ok) throw toError(res.status, await readError(res), Number(res.headers.get('retry-after')) || 0);

  // 有的服务会忽略 stream 参数，直接返回整段 JSON。
  if ((res.headers.get('content-type') || '').includes('application/json')) {
    const body = await res.json();
    if (body.error) throw new LlmError(body.error.message || String(body.error), { code: 'request' });
    onText(body.choices?.[0]?.message?.content || '');
    return { truncated: body.choices?.[0]?.finish_reason === 'length', usage: countUsage(body.usage) };
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  let finish = null;
  let usage = null;
  const handle = (line) => {
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') return;
    let j;
    try {
      j = JSON.parse(data);
    } catch {
      return;
    }
    if (j.error) throw new LlmError(j.error.message || T`接口在返回途中报错`, { code: 'busy', retryable: true });
    if (j.usage) usage = j.usage; // 有的每条都带累计值，以最后一条为准
    const choice = j.choices?.[0];
    if (choice?.delta?.content) onText(choice.delta.content);
    if (choice?.finish_reason) finish = choice.finish_reason;
  };
  for (;;) {
    let chunk;
    try {
      chunk = await reader.read();
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new LlmError(T`连接中途断开`, { code: 'network', retryable: true });
    }
    if (chunk.done) break;
    buf += chunk.value;
    const lines = buf.split(/\r?\n/);
    buf = lines.pop();
    lines.forEach(handle);
  }
  handle(buf);
  return { truncated: finish === 'length', usage: countUsage(usage) };
}
