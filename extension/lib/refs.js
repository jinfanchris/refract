// 参考文献：把一条文献拆成作者、标题、出处、年份；在正文里找出引用标记对应哪几条。
// 普通脚本，网页注入和 PDF 阅读页共用。
(() => {
  const PT = (globalThis.PT ||= {});

  const YEAR = /(?:19|20)\d{2}/;
  const ACCENTS = { '´': '\u0301', '`': '\u0300', '¨': '\u0308', ˆ: '\u0302', '˜': '\u0303', '¸': '\u0327', ˇ: '\u030c' };
  const tidy = (s) => s
    .replace(/\s*External Links:.*$/s, '') // LaTeXML 附在条目末尾的链接
    .replace(/([´`¨ˆ˜¸ˇ])\s?(\p{L})/gu, (_, a, l) => (l + ACCENTS[a]).normalize('NFC')) // PDF 里重音常和字母分开
    .replace(/(https?:)\s+(?=\/\/)/g, '$1').replace(/\s+/g, ' ').trim();
  const strip = (s) => s.replace(/^[\s.,;:]+|[\s,;:]+$/g, '').replace(/(?<!\b\p{Lu}|et al)\.$/u, '').trim();

  // 按句号切开，人名缩写（A. Vaswani、et al.、Jr.）后面的点不算
  function sentences(s) {
    const out = [];
    let from = 0;
    // “Anil, R., and Singer, Y. 标题”：姓在前的写法，作者名单以缩写结尾
    const surnameFirst = /^\p{L}[\p{L}'’ -]+,\s?\p{Lu}\.\s?(\p{Lu}\.|,|-|and\b|&|\()/u.test(s) || /^\p{Lu}[\p{L}'’-]+,\s?(\p{Lu}\.[\s-]?)+(?=\p{Lu}[\p{L}-]+\s\p{L}+)/u.test(s);
    for (const m of s.matchAll(/([.?!])["”’']?\s+(?=[\p{Lu}\d“"‘(\p{Ll}])/gu)) {
      const before = s.slice(from, m.index);
      const venue = /^\s+In:?\s+\p{Lu}/u.test(s.slice(m.index + 1)); // “… ASCI Q. In Proceedings”
      const after = s.slice(m.index + 1);
      const lastAuthor = surnameFirst && !out.length && /,\s?(\p{Lu}\.[\s-]?)*\p{Lu}$/u.test(before) && !/^\s*(\p{Lu}\.|and\s|&|et al)/u.test(after);
      if (m[1] === '.' && !venue && !lastAuthor && /(^|[\s.\-‐(])(\p{L}|al|Jr|Sr|vs|vol|no|pp|eds?|St|Proc|Conf|Int|Trans|Adv|Comput|Surv|Dr|Inc)$/u.test(before)) {
        // “et al. 标题”：作者到此为止；其余缩写继续往后找
        if (!/\bal$/.test(before) || !/^\s+[\p{Lu}“"]/u.test(s.slice(m.index + 1))) continue;
      }
      out.push(s.slice(from, m.index + (m[1] === '.' ? 0 : 1)));
      from = m.index + m[0].length;
    }
    out.push(s.slice(from));
    return out.map((x) => x.trim()).filter(Boolean);
  }

  const looksLikeNames = (s) => /,|\band\b|&|et al|\b\p{Lu}\./u.test(s) || /^(\p{Lu}[\p{L}'’.-]+\s?){2,4}$/u.test(s);

  // 整段都是人名：“Naveen Kr.” 这种少见的缩写会把作者名单切成两句
  const allNames = (s) => {
    const items = s.split(/,\s*(?:and\s+)?|\s+and\s+/).filter(Boolean);
    return items.length > 2 && items.filter((x) => /^(?:(?:\p{Lu}[\p{L}'’.-]*|van|von|de[rnl]?|di|da|la|le|al|el|bin)\s?){2,5}$/u.test(x)).length >= items.length - 1;
  };
  // 单位、公司当作者：“Broadcom. ECMP Dynamic Load Balancing.”
  const isOrg = (s, next) => /^(\p{Lu}[\p{L}\d&-]*\s?){1,5}(\([\p{Lu}\d]+\))?$/u.test(s) && next.split(' ').length > 2 && !/^\(|accessed/i.test(next);

  /** 一条文献的原文 → { raw, authors, title, venue, year, doi, arxiv, url } */
  PT.parseReference = (text) => {
    const raw = tidy(text);
    const doi = raw.match(/\b10\.\d{4,9}\/[^\s"<>]+/)?.[0].replace(/[.,;)\]]+$/, '') || '';
    const arxiv = raw.match(/(?:arXiv[:\s]*|arxiv\.org\/(?:abs|pdf)\/|abs\/)(\d{4}\.\d{4,5})/i)?.[1] || '';
    const url = raw.match(/https?:\/\/[^\s"<>]+/)?.[0].replace(/[.,;)\]]+$/, '') || '';
    const body = raw.replace(/\b(URL|DOI|doi):?\s*(?=https?:|10\.)/g, '').replace(/https?:\/\/\S+/g, '').replace(/\bdoi:\s*\S+/gi, '').trim();
    const years = [...body.matchAll(/(?<![\d.:/])((?:19|20)\d{2})([a-z])?(?![\d.]\d|\/)/g)].filter((m) => !/pages?\s*[\d–-]*$|pp\.\s*[\d–-]*$/.test(body.slice(0, m.index)));
    const last = years.find((m) => body[m.index - 1] === '(') || years.at(-1);
    const year = last ? last[1] : '';
    const suffix = last?.[2] || '';

    let authors = '';
    let title = '';
    let venue = '';
    const quoted = body.match(/[“"]([^”"]{8,})[”"]/);
    if (quoted) {
      authors = body.slice(0, quoted.index);
      title = quoted[1];
      venue = body.slice(quoted.index + quoted[0].length);
    } else {
      // LNCS：“Vaswani, A., Shazeer, N.: Attention …”
      const colon = body.match(/^((?:\p{Lu}[\p{L}'’ -]+,\s?(?:\p{Lu}\.[\s-]?)+,?\s?(?:et al\.?)?)+):\s+/u);
      const parts = colon ? [colon[1], ...sentences(body.slice(colon[0].length))] : sentences(body);
      // 软件、网页之类没有作者的条目：第一句就是标题
      if (parts.length > 1 && (looksLikeNames(parts[0]) || isOrg(parts[0], parts[1]))) authors = parts.shift();
      while (authors && parts.length > 1 && allNames(parts[0])) authors += `. ${parts.shift()}`;
      // ACM：作者后面单独一句年份；APA：“Smith, J. (2019). 标题”
      if (parts.length > 1 && /^\(?(?:19|20)\d{2}[a-z]?\)?$/.test(parts[0])) parts.shift();
      title = parts.shift() || '';
      // Elsevier：“A. Vaswani, N. Shazeer, 标题, in: …”，全靠逗号分隔
      const commas = !authors && body.match(/^((?:(?:\p{Lu}\.[\s-]?)+[\p{Script=Latin}'’ -]+?,\s)+(?:et al\.?,\s)?)(.{12,})$/u);
      if (commas) {
        authors = commas[1];
        const cut = commas[2].search(/,\s+(?=in:|\p{Lu})/u);
        title = cut > 11 ? commas[2].slice(0, cut) : commas[2];
        parts.splice(0, parts.length, cut > 11 ? commas[2].slice(cut + 1).trim() : '');
      }
      venue = parts.join('. ');
    }
    authors = strip(authors.replace(/\(?\b(?:19|20)\d{2}[a-z]?\)?\s*[.,]?\s*$/, ''));
    title = strip(title.replace(/,?\s*\(?(?:19|20)\d{2}[a-z]?\)?\.?$/, ''));
    venue = strip(venue.replace(/^\s*,?\s*In:?\s+/i, '').replace(/\b(Full version )?available at\b.*$/i, ''));
    return { raw, authors, title, venue, year, suffix, doi, arxiv, url };
  };

  /** 参考文献的年份和第一作者：{ 标题: '2017|Vaswani et al.|DOI' }，知识库列出还没收的文献时用 */
  PT.refInfo = (refs) => Object.fromEntries(refs.filter((r) => r.title).map((r) => {
    const names = (r.authors || '').split(/,\s*(?:and\s+)?|\s+and\s+|;\s*/).filter((x) => /\p{L}{2}/u.test(x) && !/^et al/i.test(x));
    const first = names[0]?.replace(/\s+et al\.?$/i, '').replace(/\b(\p{Lu}\.[\s-]?)+/gu, '').trim() || '';
    return [r.title.slice(0, 140), `${r.year || ''}|${first ? `${first.split(/\s+/).at(-1)}${names.length > 1 || /et al/i.test(r.authors) ? ' et al.' : ''}` : ''}|${r.arxiv ? `10.48550/arxiv.${r.arxiv}` : (r.doi || '').toLowerCase()}`];
  }));

  /** 去掉年份、页码、卷号等零碎，只留下会议或期刊名 */
  PT.shortVenue = (ref) => {
    if (/arxiv|^corr\b/i.test(ref.venue) || (!ref.venue && ref.arxiv)) return 'arXiv';
    const short = strip(ref.venue
      .replace(/,?\s*(pages?|pp\.?|vol(ume)?\.?|no\.?)\s*[\d–‑-].*$/i, '')
      .replace(/,?\s*\d+\s*\(\d+\)\s*[:,].*$/, '').replace(/,?\s*\d+\s*:\s*[\d– -]+.*$/, '')
      .replace(/,?\s*((Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+)?(?:19|20)\d{2}[a-z]?\s*([).,;].*)?$/, '')
      .replace(/,\s*((Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+)?(?:19|20)\d{2}[a-z]?\b.*$/, '')
      .replace(/,?\s*(\d+\s*,\s*)?\d+(\s*[–-]\s*\d+)[^\p{L}]*$/u, '').replace(/,?\s*\d+\s*,\s*\d+[^\p{L}]*$/u, '').replace(/[\s(]+$/, ''));
    return /\p{L}{2}/u.test(short) ? short : /\p{L}{2}/u.test(ref.venue) ? strip(ref.venue) : '';
  };

  const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const nameWords = (s) => (fold(s).match(/[\p{L}'’-]{2,}/gu) || []).filter((w) => !['and', 'et', 'al', 'van', 'von', 'der', 'den', 'the'].includes(w));

  PT.arxivId = (url) => url.match(/ar(?:xiv|5iv)[^/]*\/(?:abs|pdf|html)\/((?:[a-z-]+(?:\.[A-Z]{2})?\/)?\d{4}\.?\d{3,5})/i)?.[1] || '';

  /** 在论文开头找作者名。names 是论文库给的名单，写法可能略有不同（中间名、重音）。返回 find(text) → [{ start, end, name }] */
  PT.nameFinder = (names) => {
    // 去掉重音但长度不变，这样位置对得上
    const plainLetter = { Ł: 'L', ł: 'l', Ø: 'O', ø: 'o', Đ: 'D', đ: 'd', ı: 'i' }; // 这几个拆不出重音
    const even = (s) => s.replace(/[\u00c0-\u024f\u1e00-\u1eff]/g, (c) => plainLetter[c] || c.normalize('NFD')[0]).toLowerCase();
    // PDF 里重音常和字母分开（Bj¨orn），所以字母之间允许夹一个重音符号
    const esc = (s) => [...s].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[´`¨ˆ˜¸ˇ˘˚]?');
    const rules = names.map((name) => {
      const w = even(name).split(/[\s.]+/).filter((x) => x && !/^(jr|sr|ii|iii|iv)$/.test(x));
      if (w.length < 2) return null;
      const [first, last] = [w[0], w.at(-1)];
      const middle = "(?:[\\s\\u00a0]+[\\p{L}.'’-]+){0,2}?[\\s\\u00a0]+";
      const start = first.length > 1 ? esc(first) : `${esc(first)}[\\p{L}.'-]*`;
      return { name, full: new RegExp(`(?<!\\p{L})${start}${middle}${esc(last)}(?!\\p{L})`, 'u'), short: new RegExp(`(?<!\\p{L})${esc(first[0])}\\.(?:\\s*\\p{L}\\.)*[\\s\\u00a0]*${esc(last)}(?!\\p{L})`, 'u') };
    }).filter(Boolean);
    return (text) => {
      const plain = even(text);
      const out = [];
      for (const r of rules) {
        const m = plain.match(r.full) || plain.match(r.short);
        if (m && !out.some((o) => m.index < o.end && o.start < m.index + m[0].length)) out.push({ start: m.index, end: m.index + m[0].length, name: r.name });
      }
      return out.sort((a, b) => a.start - b.start);
    };
  };

  /** 选中的文字正好是名单里某位作者的名字，就返回那个名字 */
  PT.whoIs = (names, text) => {
    const t = text.replace(/[\s\d*∗†‡§,;]+$/u, '').trim();
    const hit = t.length < 60 && PT.nameFinder(names)(t)[0];
    return hit && hit.end - hit.start >= t.length - 1 ? hit.name : null;
  };

  /** refs: [{ id, label, authors, year, suffix }]，返回 find(text) → [{ start, end, ids }] */
  PT.citeFinder = (refs) => {
    const byLabel = new Map(refs.filter((r) => r.label).map((r) => [r.label, r]));
    const numeric = [...byLabel.keys()].every((k) => /^\d+$/.test(k));
    const byYear = new Map();
    for (const r of refs) {
      if (!r.year || !r.authors) continue;
      // 第一作者：“Vaswani, A., Shazeer…”“A. Vaswani, N. Shazeer…”“Ashish Vaswani and …”
      const first = r.authors.split(/\s+(?:and|&)\s+|;|et al/)[0].split(',').slice(0, 1).join(' ');
      if (!byYear.has(r.year)) byYear.set(r.year, []);
      byYear.get(r.year).push({ ref: r, names: nameWords(first) });
    }

    function inBrackets(text, out) {
      for (const m of text.matchAll(/[[［]([^[\]［］]{1,160})[\]］]/g)) {
        const base = m.index + 1;
        const found = [];
        let bad = false;
        for (const t of m[1].matchAll(/[^,，;；、\s–—‑-][^,，;；、–—‑-]*/g)) {
          const label = t[0].trim();
          if (byLabel.has(label)) found.push({ start: base + t.index, end: base + t.index + label.length, ref: byLabel.get(label) });
          else if (/^\d+$/.test(label)) bad = true; // [0, 1] 之类的区间
        }
        if (bad) continue;
        found.forEach((f, i) => {
          const ids = [f.ref.id];
          const next = found[i + 1];
          // 3–7 这样的区间：两端都能点，浮层里列出中间的全部文献
          const span = numeric && next && /^\s*[–—‑-]\s*$/.test(text.slice(f.end, next.start));
          if (span) {
            for (let n = Number(f.ref.label) + 1; n <= Number(next.ref.label) && ids.length < 30; n++) if (byLabel.has(String(n))) ids.push(byLabel.get(String(n)).id);
            out.push({ start: f.start, end: next.end, ids });
            next.done = true;
          } else if (!f.done) out.push({ start: f.start, end: f.end, ids });
        });
      }
    }

    function byAuthor(text, out) {
      const re = /(\p{Lu}[\p{Script=Latin}'’\-´`¨]+(?:\s\p{Lu}[\p{Script=Latin}'’-]+)?)((?:\s*(?:et\s+al\.?|等人?|及其同事|和同事)|\s*(?:and|&|和|与|及)\s*\p{Lu}[\p{Script=Latin}'’-]+)?)\s*(?:的(?:工作|研究|方法)?)?\s*([,，]?\s*[(（[]?\s*)((?:19|20)\d{2})([a-z]?)((?:\s*[,，、]\s*(?:(?:19|20)\d{2})?[a-z]?(?![\p{L}\d]))*)/gu;
      for (const m of text.matchAll(re)) {
        const names = nameWords(tidy(m[1]));
        const pick = (year, suffix) => {
          const hits = (byYear.get(year) || []).filter((e) => names.some((n) => e.names.includes(n))).map((e) => e.ref);
          return suffix && hits.some((r) => r.suffix === suffix) ? hits.filter((r) => r.suffix === suffix) : hits;
        };
        const hits = pick(m[4], m[5]);
        if (!hits.length) continue;
        const end = m.index + m[0].length - m[6].length;
        out.push({ start: m.index, end, ids: hits.map((r) => r.id) });
        // “Smith et al., 2019, 2020a, b”
        let year = m[4];
        for (const t of m[6].matchAll(/((?:19|20)\d{2})?([a-z]?)(?=\s*([,，、]|$))/g)) {
          if (!t[0]) continue;
          year = t[1] || year;
          const more = pick(year, t[2]);
          if (more.length) out.push({ start: end + t.index, end: end + t.index + t[0].length, ids: more.map((r) => r.id) });
        }
      }
    }

    return (text) => {
      const out = [];
      if (byLabel.size) inBrackets(text, out);
      if (byYear.size && (!numeric || !byLabel.size)) byAuthor(text, out);
      return out.sort((a, b) => a.start - b.start);
    };
  };
})();
