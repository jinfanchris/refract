// 翻译任务：查缓存、分批、并发、校验、重试。网页和 PDF 共用。
(() => {
  const PT = (globalThis.PT ||= {});

  PT.api = async (name, args = {}) => {
    const r = await chrome.runtime.sendMessage({ api: name, ...args });
    if (!r) throw new Error(T`插件后台没有响应，请刷新页面重试`);
    if (!r.ok) throw Object.assign(new Error(r.message), { code: r.code });
    return r.value;
  };

  const LIMITS = {
    // 每次请求都有固定开销（规则，加上本机程序自带的说明），批次大才省；first 是第一批，小一点能早些看到译文
    // page：按需翻译时，攒够这么多字、又到了页尾，就单独成一批
    openai: { first: 2600, chars: 6000, count: 40, page: 1200 },
    claude: { first: 4000, chars: 9000, count: 60, page: 1200 },
    // Codex 要等整批写完才返回
    codex: { first: 3000, chars: 8000, count: 50, page: 2500 },
    // Antigravity 每次自带一万多 token 的说明，次数越少越好
    agy: { first: 8000, chars: 16000, count: 100, page: 12000 },
  };
  const MAX_ROUNDS = 4;
  const SURE = '\u2060'; // 译文末尾的记号（看不见的字符）：单独译过或重译过，不用再核对
  // 这一段是不是接着上一段没说完的话：上一段不是句尾，这一段又以小写字母开头
  const continues = (prev, next) => {
    const a = PT.plainText(prev.text);
    return /^\p{Ll}/u.test(PT.plainText(next.text)) && !/[.!?:;。！？：；][)\]”"'’]*$/.test(a);
  };
  /** 一句话被公式或分栏切成两段时，后半截往后挪一位，不让它们挨着发，免得模型并成一段译 */
  const apart = (segs) => {
    const out = [];
    const wait = [];
    segs.forEach((s, i) => {
      if (i && continues(segs[i - 1], s)) return wait.push(s);
      out.push(s);
      if (wait.length && !continues(s, wait[0])) out.push(wait.shift());
    });
    return [...out, ...wait];
  };

  /** [1, 2, 3, 7] → “1–3、7” */
  const spans = (pages) => {
    const out = [];
    for (const n of pages) {
      if (out.at(-1)?.[1] === n - 1) out.at(-1)[1] = n;
      else out.push([n, n]);
    }
    return out.map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(T('、'));
  };

  PT.Job = class {
    /**
     * @param segments [{ id, text }]，id 从 1 开始且唯一
     * @param rank     (segment) => number，越小越先翻译（用来优先翻译看得见的部分）
     * @param paper    { url, title, doi, arxiv, format, refs }，用来登记到文献库；refs 是参考文献标题
     * @param signals  { head, meta, open }，首页文字和正文里找到的代码、数据集，用来打自动标签
     * @param mode     'library' 从文献库打开：一段都没译过的等用户点“译文”；译过一部分的，按需译就边看边译，译全文则等用户点“翻译其余”；'fresh' 不用其他模型的旧译文
     * @param needs    () => (segment) => boolean，按需翻译时现在要译哪些：正在看的和紧接着的
     * @param pageOf   (segment) => [在哪几页，从 1 开始]；网页没有页，不给
     * @param pageCount 一共几页
     * @param onSaved  文献库里的记录更新后调用
     */
    constructor({ segments, context, config, rank, needs, pageOf, pageCount, paper, signals, mode, onSegment, onState, onSaved }) {
      Object.assign(this, { segments, context, config, rank, needs, pageOf, pageCount, paper, signals, mode, onSegment, onState, onSaved });
      this.used = new Set(); // 这一页的译文出自哪些模型：'来源|模型名'
      this.state = 'idle'; // idle | running | paused | done | error
      this.status = new Map(segments.map((s) => [s.id, { seg: s, done: false, round: 0, failed: false }]));
      this.error = null;
      this.batchId = 0;
      this.batches = new Map();
    }

    /** 译文里不是当前模型出的那些：[[来源, 模型名]] */
    get reused() {
      return [...this.used].map((u) => u.split('|')).filter(([p, m]) => p !== this.config.provider || m !== this.config.model);
    }

    /** 论文多半是英文，译成英文时原样交回来是正常的 */
    get #same() {
      return this.config.lang === 'English';
    }

    /** 看得到的都译好了，剩下的等用户往下翻 */
    get resting() {
      return this.state === 'running' && !this.batches.size && this.queue?.length > 0;
    }

    /** 页面滚动后调用：需要的话接着译 */
    nudge() {
      if (this.resting) this.#pump();
    }

    /** 'seen' 按需翻译，'all' 译完全文。停着的时候换，就接着译；还没开始译的，选译全文才开始 */
    setRange(range) {
      this.config.range = range;
      if (this.queue?.length) this.queue = this.#makeBatches(this.queue.flat().sort((a, b) => a.id - b.id), true);
      if (this.state === 'paused' && (range === 'all' || !this.untouched)) return void this.start();
      this.rested = false;
      this.#notify();
      this.#pump();
    }

    /** 译了百分之多少，按字数算。没有真的译完就不会是 100 */
    get percent() {
      let all = 0;
      let done = 0;
      for (const { seg, done: ok } of this.status.values()) {
        all += seg.text.length;
        if (ok) done += seg.text.length;
      }
      return done ? Math.max(1, Math.floor((done / all) * 100)) : 0;
    }

    /** 具体译到哪了：{ done 译好的, part 译了一部分的, busy 正在译的 }。PDF 是页码“1–3、7”，网页没有页，是段数 */
    get progress() {
      const ok = (s) => this.status.get(s.id).done || this.status.get(s.id).failed;
      const busy = new Set([...this.batches.values()].flatMap((b) => b.segs.filter((s) => !ok(s)).map((s) => s.id)));
      if (!this.pageOf) return { done: this.counts.done, part: '', busy: busy.size };
      if (!this.byPage) {
        this.byPage = new Map();
        for (const s of this.segments) for (const n of this.pageOf(s)) this.byPage.set(n, [...(this.byPage.get(n) || []), s]);
      }
      const kinds = Array.from({ length: this.pageCount }, (_, i) => {
        const segs = this.byPage.get(i + 1);
        if (!segs) return ''; // 参考文献、整页的图、封面：没有要译的
        return segs.some((s) => busy.has(s.id)) ? 'busy' : segs.every(ok) ? 'done' : segs.some(ok) ? 'part' : 'none';
      });
      // 没有要译的页跟着前面一页算，开头的跟着后面一页
      kinds.forEach((k, i) => (kinds[i] = k || kinds[i - 1] || kinds.find(Boolean)));
      const pages = (kind) => spans(kinds.flatMap((k, i) => (k === kind ? [i + 1] : [])));
      return { done: pages('done'), part: pages('part'), busy: pages('busy') };
    }

    /** 从引用里加进文献库、一段都还没译过：先看原文，点“译文”才开始 */
    get untouched() {
      return Boolean(this.archive) && this.state === 'paused' && !this.counts.done;
    }

    /** 换模型：没译的段落改用新的，译好的不动 */
    setModel(config) {
      Object.assign(this.config, config);
      this.#notify();
      this.#pump();
    }

    get counts() {
      let done = 0;
      let failed = 0;
      for (const s of this.status.values()) {
        if (s.done) done++;
        else if (s.failed) failed++;
      }
      return { total: this.status.size, done, failed };
    }

    #set(state, error = null) {
      this.state = state;
      this.error = error;
      this.#notify();
    }

    #notify() {
      this.onState?.(this);
    }

    async start() {
      if (this.state === 'running') return;
      if (this.untouched) Object.assign(this, { looked: false, mode: '' }); // 现在才真的开始，按平常打开的论文重新查一遍缓存
      this.archive = false;
      for (const s of this.status.values()) if (!s.done) Object.assign(s, { round: 0, failed: false });
      this.#set('running');
      const first = !this.looked;
      this.looked = true;
      await this.#open(first);
      if (this.state !== 'running') return;
      if (first) {
        this.onSaved?.();
        if (this.mode === 'library' && (!this.counts.done || (this.config.range === 'all' && this.counts.done < this.segments.length))) {
          this.archive = true;
          this.waited = !this.counts.done;
          return this.#set('paused');
        }
      }
      this.queue = this.#makeBatches([...this.status.values()].filter((s) => !s.done).map((s) => s.seg));
      this.#pump();
    }

    pause() {
      if (this.state !== 'running') return;
      this.port?.postMessage({ type: 'cancel' });
      this.batches.clear();
      this.#set('paused');
      setTimeout(() => this.onSaved?.(), 2000); // 后台隔一会儿才统一登记
    }

    stop() {
      this.pause();
      this.#disconnect();
    }

    /** 连上后台，告诉它在译哪篇、取回存下的译文。断开后重连也要再说一遍，后台才知道译文该记到谁名下 */
    #open(again) {
      if (this.port && !again) return this.opening;
      this.#connect();
      this.opening = new Promise((resolve) => {
        this.onLookup = ({ id, hits, used }) => {
          this.paperId = id;
          used.forEach((u) => this.used.add(u));
          // 存下的译文也核对一遍：以前放错段的不用，等着重译
          const wrong = PT.misplaced(this.segments.map((s) => s.text), hits.map((t) => (t?.endsWith(SURE) ? null : t)), this.#same);
          hits.forEach((text, i) => {
            if (!text) return;
            if (wrong.has(i)) this.status.get(this.segments[i].id).redo = true;
            else this.#accept(this.segments[i].id, text, true);
          });
          if (wrong.size) this.port?.postMessage({ type: 'reject', sources: [...wrong].map((i) => this.segments[i].text) });
          resolve();
        };
        this.port.postMessage({ type: 'lookup', texts: this.segments.map((s) => s.text), paper: this.paper, abstract: this.context.abstract, signals: this.signals, mode: this.mode });
      });
      return this.opening;
    }

    #connect() {
      if (this.port) return;
      this.port = chrome.runtime.connect({ name: 'pt-translate' });
      this.port.onMessage.addListener((m) => this.#onMessage(m));
      this.port.onDisconnect.addListener(() => {
        const idle = this.resting; // 停着等用户往下看时断了没关系，要用时再连
        this.#disconnect();
        if (this.state === 'running' && !idle) this.#set('error', { message: T`插件后台被中断，点“重试”继续` });
      });
      // 定时发消息，避免后台在等模型返回时被 Chrome 休眠。
      this.pinger = setInterval(() => this.port?.postMessage({ type: 'ping' }), 20000);
    }

    #disconnect() {
      clearInterval(this.pinger);
      clearTimeout(this.idler);
      try {
        this.port?.disconnect();
      } catch {
        // 已断开
      }
      this.port = null;
      this.batches.clear();
    }

    #makeBatches(segments, started = false) {
      const { first, chars, count, page } = LIMITS[this.config.provider] || LIMITS.openai;
      const paged = this.config.range === 'seen' && this.pageOf;
      const out = [];
      let cur = [];
      let size = 0;
      for (const s of segments) {
        const turned = paged && cur.length && size >= page && this.pageOf(s)[0] !== this.pageOf(cur.at(-1))[0];
        if (cur.length && (turned || size + s.text.length > (started || out.length ? chars : first) || cur.length >= count)) {
          out.push(cur);
          cur = [];
          size = 0;
        }
        cur.push(s);
        size += s.text.length;
      }
      if (cur.length) out.push(cur);
      return out;
    }

    #pump() {
      if (this.state !== 'running') return;
      while (this.batches.size < this.config.concurrency && this.queue?.length) {
        const need = this.config.range === 'seen' && this.needs?.();
        const score = this.queue.map((b) => (need && !b.some(need) ? Infinity : this.rank ? Math.min(...b.map(this.rank)) : 0));
        const best = score.indexOf(Math.min(...score));
        if (score[best] === Infinity) break;
        if (!this.port) return void this.#open().then(() => this.#pump());
        clearTimeout(this.idler);
        const [segs] = this.queue.splice(best, 1);
        const batch = ++this.batchId;
        const list = apart(segs);
        this.batches.set(batch, { segs, list, check: new PT.Placing(list.map((s) => s.text), this.#same) });
        this.port.postMessage({ type: 'batch', batch, segments: list.map(({ id, text }) => ({ id, text })), context: this.context });
        this.rested = false;
      }
      if (this.resting && !this.rested) {
        this.rested = true;
        this.#notify();
        setTimeout(() => this.onSaved?.(), 2000); // 后台隔一会儿才统一登记
        this.idler = setTimeout(() => this.resting && this.#disconnect(), 30000); // 停着不看就放后台去休息
      }
      if (!this.batches.size && this.queue && !this.queue.length) {
        this.port.postMessage({ type: 'finish', failed: this.counts.failed });
        this.#set('done');
      }
    }

    #accept(id, raw, cached = false, scope = '') {
      const st = this.status.get(id);
      if (!st || st.done) return;
      const text = PT.cleanTranslation(st.seg.text, raw);
      if (!text || PT.missingTokens(st.seg.text, text).length) return;
      st.done = true;
      st.failed = false;
      if (!cached) {
        this.succeeded = true;
        this.used.add(scope.split('|').slice(0, 2).join('|'));
        this.port?.postMessage({ type: 'accept', source: st.seg.text, text: st.redo && !text.endsWith(SURE) ? text + SURE : text, scope });
      }
      this.onSegment(st.seg, text.replace(SURE, ''));
      this.#notify();
    }

    #onMessage(m) {
      if (m.type === 'lookup') return this.onLookup?.(m);
      if (m.type === 'saved') {
        this.#disconnect();
        return this.onSaved?.();
      }
      const work = this.batches.get(m.batch);
      if (!work) return;
      const { segs, list, check } = work;
      const use = ([i, text]) => this.#accept(list[i].id, text, false, work.scope);
      if (m.type === 'segment') {
        work.scope = m.scope;
        const i = list.findIndex((s) => s.id === m.id);
        const text = PT.cleanTranslation(list[i].text, m.text);
        // 只发了一段就不会放错；核对不过的（数字写法特殊等）做个记号，以后不再怀疑它
        if (list.length === 1) use([0, check.push(0, text).length || check.held.length ? text : text + SURE]);
        else check.push(i, text).forEach(use);
        return;
      }
      if (m.type === 'done' && list.length > 1) check.end(!m.truncated).forEach(use);
      this.batches.delete(m.batch);
      if (m.type === 'error') {
        // 后台已经按退避策略重试过。单个批次被接口拒绝（code: request）只影响这一批，其余错误停下来告诉用户。
        if (m.code !== 'request' || !this.succeeded) {
          this.port.postMessage({ type: 'cancel' });
          this.batches.clear();
          return this.#set('error', { message: m.message, code: m.code });
        }
        for (const s of segs) {
          const st = this.status.get(s.id);
          if (!st.done) st.failed = true;
        }
        this.#notify();
        return this.#pump();
      }
      // 没拿到合格译文的段落拆小了再试，超过次数就保留原文并计入失败数。
      const again = segs.map((s) => this.status.get(s.id)).filter((s) => !s.done);
      const retry = [];
      for (const s of again) {
        if (++s.round < MAX_ROUNDS) retry.push(s.seg);
        else s.failed = true;
      }
      // 每次请求都有固定开销：没译好的先合在一起再试，再不行分成几段一组，最后才一段一段来
      const round = Math.max(0, ...retry.map((s) => this.status.get(s.id).round));
      const most = round >= MAX_ROUNDS - 1 ? 1 : round === MAX_ROUNDS - 2 ? 6 : Infinity;
      const half = m.truncated || retry.length === segs.length ? Math.ceil(retry.length / 2) : retry.length;
      const step = Math.max(1, Math.min(most, half));
      for (let i = 0; i < retry.length; i += step) this.queue.unshift(retry.slice(i, i + step));
      this.#notify();
      this.#pump();
    }
  };
})();
