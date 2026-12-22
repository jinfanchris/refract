// 占位符工具：<xN/> 代表公式、引用等不翻译的内容；<gN>…</gN> 代表带格式的文字。
// 普通脚本，网页注入和 PDF 阅读页共用。
(() => {
  const PT = (globalThis.PT ||= {});
  const TOKEN = /<(\/?)([xg])(\d+)\s*(\/?)>/g;

  // "a <x1/> <g2>b</g2>" → [{text}, {x:1}, {open:2}, {text}, {close:2}]
  PT.parseTokens = (s) => {
    const out = [];
    let last = 0;
    for (const m of s.matchAll(TOKEN)) {
      if (m.index > last) out.push({ text: s.slice(last, m.index) });
      const id = Number(m[3]);
      if (m[2] === 'x') {
        if (!m[1]) out.push({ x: id });
      } else out.push(m[1] ? { close: id } : { open: id });
      last = m.index + m[0].length;
    }
    if (last < s.length) out.push({ text: s.slice(last) });
    return out;
  };

  const xIds = (s) => PT.parseTokens(s).filter((t) => t.x).map((t) => t.x);

  // 译文里每个 <xN/> 都必须在，否则公式或引用会丢。
  PT.missingTokens = (source, translation) => {
    const got = new Set(xIds(translation));
    return xIds(source).filter((id) => !got.has(id));
  };

  // 模型偶尔会把符号转义成 HTML 实体；原文没有实体时还原。
  PT.cleanTranslation = (source, translation) => {
    let t = translation;
    if (!/&(lt|gt|amp|quot|#39);/.test(source)) {
      t = t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    }
    return t.replace(/\s*\n\s*/g, ' ').trim();
  };

  // 占位符换回可读的文字，给模型当上下文用
  PT.fillTokens = (s, atomText) => s.replace(TOKEN, (m, close, kind, id) => (kind === 'x' && !close ? atomText(id - 1) : '')).replace(/\s+/g, ' ').trim();

  PT.plainText = (s) => s.replace(TOKEN, '').replace(/\s+/g, ' ').trim();
})();
