// 把译文排进原段落占据的位置：自己断行，字号和行距按空间自动收放。单位仍是页面坐标（pt）。
(() => {
  const PT = (globalThis.PT ||= {});

  const CJK = /[\u2e80-\u303f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;
  const NO_START = /^[，。、；：？！）》」』】〉”’％‰…·,.;:!?)\]}%]/;
  const NO_END = /[（《「『【〈“‘([{]$/;

  PT.FONTS = {
    serif: '"Times New Roman", "Songti SC", STSong, "Noto Serif CJK SC", SimSun, serif',
    sans: '"Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
    mono: 'Menlo, Consolas, "PingFang SC", monospace',
  };
  PT.MONO_SCALE = 0.84;

  const ctx = document.createElement('canvas').getContext('2d');
  const cache = new Map();
  // 返回 1pt 字号下的宽度
  function measure(text, family, bold, mono) {
    const key = `${family}|${bold ? 1 : 0}${mono ? 1 : 0}|${text}`;
    let w = cache.get(key);
    if (w === undefined) {
      ctx.font = `${bold ? 700 : 400} 100px ${PT.FONTS[mono ? 'mono' : family]}`;
      w = (ctx.measureText(text).width / 100) * (mono ? PT.MONO_SCALE : 1);
      cache.set(key, w);
    }
    return w;
  }

  // 译文 → 不可再拆的小块。每块含若干 unit：{ text, bold, mono } 或 { atom }
  function chunksOf(seg, translation, family) {
    const chunks = [];
    const styles = [];
    let space = false;
    let glue = false;
    const push = (unit) => {
      const last = chunks.at(-1);
      const stick = last && !space && (glue || (unit.text && NO_START.test(unit.text)) || (last.latinEnd && unit.latin));
      if (stick) last.units.push(unit);
      else chunks.push({ units: [unit], space });
      const c = chunks.at(-1);
      c.latinEnd = Boolean(unit.latin);
      glue = Boolean(unit.text && NO_END.test(unit.text));
      space = false;
    };
    for (const t of PT.parseTokens(translation)) {
      if (t.open) styles.push(t.open);
      else if (t.close) {
        const i = styles.lastIndexOf(t.close);
        if (i >= 0) styles.splice(i);
      } else if (t.x) {
        const atom = seg.atoms[t.x - 1];
        if (atom) push({ atom, latin: true });
      } else {
        const kinds = styles.map((id) => seg.styles[id - 1]);
        const bold = seg.bold || kinds.includes('bold');
        const mono = kinds.includes('mono');
        for (const m of t.text.matchAll(/(\s+)|([\u2e80-\u303f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef“”‘’…—])|([^\s\u2e80-\u303f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef“”‘’…—]+)/g)) {
          if (m[1]) {
            space = chunks.length > 0;
            glue = false;
          } else push({ text: m[0], bold, mono, latin: Boolean(m[3]), w: measure(m[0], family, bold, mono) });
        }
      }
    }
    return chunks;
  }

  const unitWidth = (u, fs) => (u.atom ? (u.atom.x1 - u.atom.x0) * (fs / u.atom.size) : u.w * fs);

  // 太长的英文串（网址等）装不进一行时按字符拆开
  function splitLong(chunk, fs, width, family) {
    const out = [];
    for (const u of chunk.units) {
      if (u.atom || unitWidth(u, fs) <= width) {
        out.push({ units: [u], space: false });
        continue;
      }
      for (const ch of u.text) out.push({ units: [{ ...u, text: ch, w: measure(ch, family, u.bold, u.mono) }], space: false });
    }
    if (out.length) out[0].space = chunk.space;
    return out;
  }

  // 用给定字号和行距试排；放不下时 fits 为 false
  function flow(seg, chunks, fs, lh, family) {
    const spaceW = measure(' ', family, seg.bold, false) * fs;
    const queue = [...chunks];
    const parts = [];
    let fits = true;
    seg.parts.forEach((part, pi) => {
      const isLast = pi === seg.parts.length - 1;
      const lines = [];
      const firstY = part.lines[0].y;
      const lastY = Math.max(part.lines.at(-1).y, firstY) + 0.16 * part.size;
      let hang = 0;
      let prefix = null;
      if (pi === 0 && seg.prefix) {
        const w = measure(seg.prefix, family, seg.bold, false) * fs;
        prefix = { x: part.prefixX, y: firstY, text: seg.prefix, w };
        hang = Math.max(0, part.prefixX + Math.max(w + 0.35 * fs, 0.84 * part.size) - part.x0);
      }
      const singleHang = part.lines.length === 1 ? hang : 0;
      let y = firstY;
      let below = 0;
      while (queue.length) {
        const start = lines.length === 0 ? (pi === 0 ? part.indent * (fs / part.size) + (part.lines.length === 1 ? 0 : hang) : 0) : 0;
        const width = part.x1 - part.x0 - start - singleHang;
        const line = { units: [], w: 0, x: part.x0 + start + singleHang, up: 0, down: 0 };
        const taken = [];
        while (queue.length) {
          const c = queue[0];
          const w = c.units.reduce((n, u) => n + unitWidth(u, fs), 0);
          const gap = c.space && line.units.length ? spaceW : 0;
          if (line.w + gap + w > width + 0.01) {
            if (line.units.length || c.units.length === 1 && [...(c.units[0].text || 'x')].length === 1) {
              if (!line.units.length) taken.push(queue.shift()), line.units.push(...c.units), line.w += w;
              break;
            }
            queue.splice(0, 1, ...splitLong(c, fs, width, family));
            continue;
          }
          queue.shift();
          taken.push(c);
          if (gap) line.units.push({ space: true });
          line.units.push(...c.units);
          line.w += gap + w;
        }
        for (const u of line.units) {
          if (!u.atom) continue;
          line.up = Math.max(line.up, u.atom.up * (fs / u.atom.size));
          line.down = Math.max(line.down, u.atom.down * (fs / u.atom.size));
        }
        if (lines.length) y += lh * fs + Math.max(0, line.up - 0.92 * fs) + below;
        if (y > lastY && lines.length) {
          if (!isLast) {
            queue.unshift(...taken);
            break;
          }
          fits = false;
        }
        below = Math.max(0, line.down - 0.32 * fs);
        line.y = y;
        line.width = width;
        lines.push(line);
      }
      parts.push({ page: part.page, fs, align: part.align, lines, prefix });
    });
    if (queue.length) fits = false;
    // 只有整段的最后一行不拉伸
    const tail = parts.findLast((p) => p.lines.length)?.lines.at(-1);
    for (const p of parts) {
      for (const l of p.lines) {
        const extra = l.width - l.w;
        if (p.align === 'center') l.x += Math.max(0, extra / 2);
        else if (p.align === 'justify' && l !== tail && extra > 0) {
          const spaces = l.units.filter((u) => u.space).length;
          const glyphs = l.units.reduce((n, u) => n + (u.space || u.atom ? 1 : [...u.text].length), 0);
          const cjk = l.units.filter((u) => u.text && CJK.test(u.text)).length > 4;
          if (cjk && extra / glyphs < 0.2 * fs) l.letter = extra / Math.max(1, glyphs - 1);
          else if (!cjk && spaces && extra / spaces < 0.6 * fs) l.word = extra / spaces;
        }
      }
    }
    return { fits, parts };
  }

  /** 返回 [{ page, fs, align, lines: [{ x, y, units, letter, word }], prefix }] */
  PT.typeset = (seg, translation, family) => {
    const chunks = chunksOf(seg, translation, family);
    if (!chunks.length) return [];
    const size = seg.parts[0].size;
    const cjk = CJK.test(translation);
    const [tight, loose] = cjk ? [1.26, 1.56] : [1.1, 1.3];
    let best = null;
    for (const k of [1, 0.97, 0.94, 0.91, 0.88, 0.85, 0.82, 0.79, 0.76, 0.73, 0.7, 0.66, 0.62]) {
      best = flow(seg, chunks, size * k, tight, family);
      if (!best.fits) continue;
      // 放得下就尽量把行距撑开，让段落填满原来的位置
      for (let lh = loose; lh > tight; lh -= 0.04) {
        const r = flow(seg, chunks, size * k, lh, family);
        if (r.fits) return r.parts;
      }
      return best.parts;
    }
    return best.parts;
  };
})();
