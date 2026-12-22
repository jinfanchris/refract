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

  // ---------- 译文有没有放错段 ----------
  // 模型有时把相邻两段并成一段译，后面的编号就整体错一格。数字、缩写、专有名词在译文里会原样保留，
  // 拿它们和原文对照就能发现，和论文内容、译成什么语言无关。

  const LATIN = /\p{Script=Latin}[\p{Script=Latin}\d]*/gu; // 连字符两边分开看：NIC-level 会译成“NIC 级”
  const NAME = /[A-Za-z\d][A-Z]|[A-Za-z]\d/; // RDMA、GaLore、H100；句首大写的普通词不算

  const wordsOf = (s) => new Set([...s.replace(TOKEN, ' ').matchAll(LATIN)].map(([w]) => w.toLowerCase().replace(/s$/, '')));

  function anchorsOf(text, source) {
    const plain = text.replace(/<x\d+\/>/g, ' ').replace(TOKEN, '');
    const out = new Set([...plain.matchAll(/\d+(?:[.,]\d+)*/g)].map((m) => m[0]));
    const shouting = source && !/\p{Ll}/u.test(plain); // 原文是全大写的标题：每个词都会照常翻译
    if (!shouting) for (const [w] of plain.matchAll(LATIN)) if (NAME.test(w)) out.add(w.toLowerCase().replace(/s$/, ''));
    return out;
  }

  /** 模型有时把原文一字不动地交回来。原文里的普通词几乎都还在，就是没有翻译；代码、人名单这种普通词少的不算 */
  PT.echoes = (source, text) => {
    const plain = (s) => new Set(PT.plainText(s).match(/(?<![\p{L}\d])\p{Ll}{4,}(?![\p{L}\d])/gu) || []);
    const words = plain(source);
    if (words.size < 5) return false;
    const back = plain(text);
    return [...words].filter((w) => back.has(w)).length >= 0.8 * words.size;
  };

  /**
   * 核对一批译文。sources 是按发送顺序排的原文；译文按顺序交给 push，它返回可以放心用的 [序号, 译文]。
   * 没有数字、缩写可对照的段落先留着，等后面有一段对得上再一起放行。发现错位时，错位的那段作废，
   * 留着的那几段按长短起伏判断：和自己的原文像的放行，像是错开一格的作废，等着重译
   */
  PT.Placing = class {
    /** same 为真：译文和原文是同一种语言，原样交回来是正常的 */
    constructor(sources, same = false) {
      this.sources = sources;
      this.same = same;
      this.own = sources.map((s) => anchorsOf(s, true));
      this.said = sources.map(wordsOf);
      this.size = sources.map((s) => PT.plainText(s).length + 1);
      this.ratios = []; // 译文和原文的长度比，每种语言不同，边收边量
      this.held = [];
      this.lost = false; // 留着的这几段，前面刚发现过错位
      this.last = -1;
      this.wrong = new Set(); // 明确对不上的
    }

    /** gaps 为真：中间缺了编号，说明有段落被并掉了 */
    push(i, text, gaps = true) {
      const out = gaps && i > this.last + 1 ? this.#release(true) : [];
      this.last = i;
      if (!this.same && PT.echoes(this.sources[i], text)) return out; // 没翻译，也说明不了有没有错位
      const verdict = this.#look(i, text);
      if (verdict === 'unsure') {
        this.held.push([i, text]);
        return out;
      }
      if (verdict === 'bad') this.wrong.add(i);
      out.push(...this.#release(verdict !== 'good'));
      return verdict === 'good' ? [...out, [i, text]] : out;
    }

    /** 这一批收完了，gaps 为真时最后也不能缺 */
    end(gaps = true) {
      return this.#release(gaps && this.last < this.sources.length - 1, true);
    }

    #look(i, text) {
      const { own, said, ratios } = this;
      const mine = own[i];
      const ids = new Set(xIds(this.sources[i]));
      if (xIds(text).some((x) => !ids.has(x))) return 'bad';
      const got = [...anchorsOf(text)];
      const hits = got.filter((a) => mine.has(a)).length;
      // 自己这段没有、别的段有的才算混进来；模型自己补的说明不算
      const strange = got.filter((a) => !mine.has(a) && !said[i].has(a) && own.some((o) => o.has(a)));
      const near = strange.length >= 2 && own.some((o) => strange.filter((a) => o.has(a)).length >= 2);
      const length = PT.plainText(text).length;
      const ratio = length / this.size[i];
      const usual = ratios.length >= 4 ? middle(ratios) : 0;
      if ((near && strange.length >= 0.3 * got.length) || (mine.size >= 3 && hits < 0.3 * mine.size)) return 'bad'; // 三个里对上一个的不算：UAV、3D 有时会译出来
      // 真译文里，150 字符以上的段落长短比在平常的 0.55～1.85 倍之间；短的起伏大得多
      const [low, high] = this.size[i] >= 150 ? [0.5, 2.1] : [0.33, 3];
      if (usual && Math.max(this.size[i], length) > 60 && (ratio > high * usual || ratio < low * usual)) return 'odd';
      if (hits < 2 || strange.length > 0.3 * got.length || hits < 0.5 * mine.size) return 'unsure';
      ratios.push(ratio);
      return 'good';
    }

    /** 处理留着的一串。next 为真表示它后面紧跟着错位；前面是不是错位看 this.lost */
    #release(next = false, final = false) {
      const list = this.held;
      const before = this.lost;
      this.held = [];
      this.lost = next;
      if (!list.length || (!before && !next && list.length < 4)) return list;
      const t = list.map(([, text]) => PT.plainText(text).length + 1);
      const usual = this.ratios.length >= 4 ? middle(this.ratios) : middle(t.map((x, k) => x / this.size[list[k][0]]));
      const off = (a, i) => (this.size[i] ? Math.min(2, Math.abs(Math.log(a / this.size[i] / usual))) : 2);
      // 每一段：和错开一格的原文比，更像自己的原文多少。标题夹在长段落中间时最明显
      const fits = [1, -1].map((step) => list.map(([i], k) => off(t[k], i + step) - off(t[k], i)));
      const best = (score, from, to) => {
        // 分数之和最大的一截；from、to 为真表示必须从头开始、必须到末尾
        let top = { sum: 0 };
        for (let a = 0; a < (from ? 1 : score.length); a++) {
          let sum = 0;
          for (let b = a; b < score.length; b++) {
            sum += score[b];
            if (sum > top.sum && (!to || b === score.length - 1)) top = { sum, a, b };
          }
        }
        return top;
      };
      if (!before && !next) {
        // 两头都对得上：除非有一截明显更像错开了一格，否则全部放行。到了末尾还没对上的，错开后就一直错到底
        const drop = new Set();
        for (const f of fits) {
          const { sum, a, b } = best(f.map((x) => -x - 0.1), false, false);
          if (sum > 2.5 && b - a >= 2) for (let k = Math.max(0, a - 1); k <= (final ? list.length - 1 : Math.min(list.length - 1, b + 1)); k++) drop.add(k);
        }
        return list.filter((_, k) => !drop.has(k));
      }
      // 挨着错位：只放行有把握的那一截
      const sure = best(fits[0].map((x, k) => Math.min(x, fits[1][k]) - 0.1), !before, !next);
      return sure.sum >= 2 ? list.slice(sure.a, sure.b + 1) : [];
    }
  };

  /**
   * 以前存下的整篇译文里，哪些不能用：放错了段的，和原样没翻译的。texts 里没有译文的写 null。
   * 重译要花 token，所以只认连着错的：真的错位会一连好几段对不上，零星一段多半是写法特殊
   */
  PT.misplaced = (sources, given, same = false) => {
    const echo = new Set(same ? [] : given.flatMap((t, i) => (t && PT.echoes(sources[i], t) ? [i] : [])));
    const texts = given.map((t, i) => (echo.has(i) ? null : t));
    const check = new PT.Placing(sources, same);
    const fine = new Set();
    const keep = (list) => list.forEach(([i]) => fine.add(i));
    texts.forEach((t, i) => t && keep(check.push(i, t, false)));
    keep(check.end(false));
    const out = new Set(echo);
    let run = [];
    const close = () => {
      if (run.filter((i) => check.wrong.has(i)).length >= 2) run.forEach((i) => out.add(i));
      run = [];
    };
    texts.forEach((t, i) => (t && !fine.has(i) ? run.push(i) : t && close()));
    close();
    return out;
  };

  const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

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
