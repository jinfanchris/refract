// 知识图谱：论文、概念、共同引用的文献，和它们之间的连线。
// 文件夹用分区和名字表示，不用颜色：颜色只区分节点类型，多了就分不清。

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}, ...children) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...children);
  return n;
};

// 每个节点的初始位置由它的编号决定，这样每次打开图谱都长得一样
function seeded(id) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    return ((h ^= h >>> 13) >>> 0) / 4294967296;
  };
}

// 标题折成几行，放不下的省略
const textSize = (t) => [...t].reduce((n, c) => n + (c > T`⺀` ? 12.5 : /[A-Z]/.test(c) ? 8.3 : 6.6), 0);
function wrap(text, width, rows) {
  const out = [''];
  for (const word of text.split(/(?<=\s)|(?<=[\u2e80-\uffff])/)) {
    if (textSize(out.at(-1) + word.trimEnd()) > width && out.at(-1)) {
      if (out.length === rows) {
        out[rows - 1] = `${out[rows - 1].trimEnd()}…`;
        return out;
      }
      out.push('');
    }
    out[out.length - 1] += word;
  }
  return out.map((t) => t.trim());
}

const RADIUS = { paper: 8, concept: 5, ref: 4.5 };
const LINE = 15;

// 节点连同它下面的文字一共占多大一块，排布时按这块地方互相避让
function measure(n) {
  n.r = RADIUS[n.type];
  n.rows = wrap(n.label, n.type === 'paper' ? 176 : 150, n.type === 'concept' ? 1 : 2);
  const lines = n.type === 'ref' ? [] : n.rows; // 文献的标题只在突出时显示
  n.w = Math.max(2 * n.r, ...lines.map(textSize)) + 14;
  n.h = 2 * n.r + (lines.length ? lines.length * LINE + 5 : 0) + 10;
  n.down = (n.h - 2 * n.r - 10) / 2; // 这块地方的中心比圆点低多少
}

/**
 * nodes: [{ id, type: 'paper' | 'concept' | 'ref', label, group }]，group 是分区序号，跨分区的是 -1
 * links: [{ from, to, type: 'cite' | 'concept' | 'ref' }]，groups: [{ name }]
 * 给节点和分区填上 x、y（分区还有 r）
 */
export function arrange(nodes, links, groups) {
  nodes.forEach(measure);
  groups.forEach((g, i) => {
    const area = nodes.filter((n) => n.group === i).reduce((sum, n) => sum + (n.w + 12) * (n.h + 14), 0);
    g.r = Math.max(108, Math.sqrt((area * 1.4) / Math.PI) + 32);
    const a = (i / groups.length) * 2 * Math.PI - Math.PI / 2;
    Object.assign(g, { x: Math.cos(a) * 260 * Math.sqrt(groups.length), y: Math.sin(a) * 170 * Math.sqrt(groups.length) });
  });
  // 分区互相推开，又都往中间靠
  for (let t = 0; t < 500; t++) {
    for (const g of groups) {
      g.x *= 0.985;
      g.y *= 0.972;
    }
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const [a, b] = [groups[i], groups[j]];
        const dx = b.x - a.x || 0.1;
        const dy = b.y - a.y || 0.1;
        const d = Math.hypot(dx, dy);
        const lack = a.r + b.r + 56 - d;
        if (lack <= 0) continue;
        a.x -= (dx / d) * lack * 0.5;
        a.y -= (dy / d) * lack * 0.5;
        b.x += (dx / d) * lack * 0.5;
        b.y += (dy / d) * lack * 0.5;
      }
    }
  }

  const at = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) {
    const rnd = seeded(n.id);
    const g = groups[n.group];
    const a = rnd() * 2 * Math.PI;
    const d = Math.sqrt(rnd()) * (g ? g.r * 0.6 : 60);
    Object.assign(n, { x: (g?.x || 0) + Math.cos(a) * d, y: (g?.y || 0) + Math.sin(a) * d, vx: 0, vy: 0 });
  }
  // 跨分区的节点从它连着的论文中间出发
  for (const n of nodes) {
    if (n.group >= 0) continue;
    const near = links.filter((l) => l.to === n.id).map((l) => at.get(l.from));
    if (near.length) Object.assign(n, { x: near.reduce((sum, m) => sum + m.x, 0) / near.length, y: near.reduce((sum, m) => sum + m.y, 0) / near.length });
  }

  // 留在自己的分区里；跨分区的留在所有分区外面
  const confine = (n) => {
    groups.forEach((g, i) => {
      if (!g.name && groups.length === 1) return; // 没有文件夹时不分区
      const cy = n.y + n.down;
      const dx = n.x - g.x;
      const dy = cy - g.y;
      const d = Math.hypot(dx, dy) || 1;
      if (n.group === i) {
        const limit = Math.max(10, g.r - Math.max(n.h / 2, n.w * 0.42) - 4);
        if (d > limit) Object.assign(n, { x: g.x + (dx / d) * limit, y: g.y + (dy / d) * limit - n.down });
        n.y = Math.max(n.y, g.y - g.r + 34 + n.r + 5); // 上面留给文件夹名
      } else {
        const limit = g.r + Math.max(n.h, n.w * 0.7) / 2 + 4;
        if (d < limit) Object.assign(n, { x: g.x + (dx / d) * limit, y: g.y + (dy / d) * limit - n.down });
      }
    });
  };
  const separate = (strength) => {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const [a, b] = [nodes[i], nodes[j]];
        const dx = b.x - a.x;
        const dy = b.y + b.down - a.y - a.down;
        const ox = (a.w + b.w) / 2 - Math.abs(dx);
        const oy = (a.h + b.h) / 2 - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        if (ox < oy) {
          const m = (dx < 0 ? -ox : ox) * strength;
          a.x -= m;
          b.x += m;
        } else {
          const m = (dy < 0 ? -oy : oy) * strength;
          a.y -= m;
          b.y += m;
        }
      }
    }
  };

  const push = { paper: 1, concept: 0.5, ref: 0.35 };
  const length = { cite: 130, concept: 80, ref: 80 };
  for (let t = 0; t < 360; t++) {
    const heat = 1 - t / 380;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const [a, b] = [nodes[i], nodes[j]];
        const dx = b.x - a.x || 0.1;
        const dy = b.y - a.y || 0.1;
        const d2 = dx * dx + dy * dy;
        if (d2 > 90000) continue;
        const f = (4200 * push[a.type] * push[b.type]) / Math.max(d2, 80) / Math.sqrt(d2);
        a.vx -= dx * f;
        a.vy -= dy * f;
        b.vx += dx * f;
        b.vy += dy * f;
      }
    }
    for (const l of links) {
      const [a, b] = [at.get(l.from), at.get(l.to)];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      // 跨文件夹的连线只轻轻拉一下，不然论文都会被拽到分区边上
      const k = a.group === b.group && a.group >= 0 ? 0.035 : 0.002;
      const f = ((d - length[l.type]) / d) * k;
      a.vx += dx * f;
      a.vy += dy * f;
      b.vx -= dx * f;
      b.vy -= dy * f;
    }
    for (const n of nodes) {
      const g = groups[n.group];
      if (g) {
        n.vx += (g.x - n.x) * 0.014;
        n.vy += (g.y - n.y) * 0.014;
      }
      n.x += Math.max(-24, Math.min(24, n.vx)) * heat;
      n.y += Math.max(-24, Math.min(24, n.vy)) * heat;
      n.vx *= 0.6;
      n.vy *= 0.6;
    }
    separate(0.25);
    nodes.forEach(confine);
  }
  for (let t = 0; t < 160; t++) {
    separate(0.5);
    if (t < 150) nodes.forEach(confine);
  }
}

export class Graph {
  /** onSelect(节点或 null)，describe(节点) 返回浮层里的几行文字 */
  constructor(box, { onSelect, describe }) {
    Object.assign(this, { box, onSelect, describe, selected: null, view: { x: 0, y: 0, k: 1 } });
    this.svg = svgEl('svg', { role: 'group', 'aria-label': T`知识图谱` });
    this.svg.append(svgEl('defs', {}, svgEl('marker', { id: 'arrow', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, svgEl('path', { d: 'M0 .8 7 4 0 7.2z', class: 'head' }))));
    this.layer = svgEl('g');
    this.svg.append(this.layer);
    this.tip = Object.assign(document.createElement('div'), { className: 'tip', hidden: true });
    box.append(this.svg, this.tip);
    this.#gestures();
  }

  setData({ nodes, links, groups }) {
    arrange(nodes, links, groups);
    Object.assign(this, { nodes, links, groups });
    this.at = new Map(nodes.map((n) => [n.id, n]));
    this.near = new Map(nodes.map((n) => [n.id, new Set([n.id])]));
    for (const l of links) {
      this.near.get(l.from).add(l.to);
      this.near.get(l.to).add(l.from);
    }
    this.#draw();
    this.fit();
    if (!this.at.has(this.selected)) this.selected = null;
    this.#highlight(this.selected);
  }

  #draw() {
    this.layer.replaceChildren();
    for (const g of this.groups) {
      if (!g.name) continue;
      this.layer.append(svgEl('circle', { class: 'zone', cx: g.x, cy: g.y, r: g.r }));
    }
    for (const l of this.links) {
      l.el = svgEl('line', { class: `link ${l.type}` });
      if (l.type === 'cite') l.el.setAttribute('marker-end', 'url(#arrow)');
      this.layer.append(l.el);
    }
    for (const g of this.groups) if (g.name) this.layer.append(svgEl('text', { class: 'zone-name', x: g.x, y: g.y - g.r + 22 }, g.name));
    for (const n of this.nodes) {
      const { r } = n;
      const shape = n.type === 'concept' ? svgEl('rect', { x: -r, y: -r, width: 2 * r, height: 2 * r, transform: 'rotate(45)' }) : svgEl('circle', { r });
      const label = svgEl('text', {}, ...n.rows.map((t, i) => svgEl('tspan', { x: 0, y: r + 14 + i * LINE }, t)));
      n.el = svgEl('g', { class: `node ${n.type}`, tabindex: 0, role: 'button', 'aria-label': `${{ paper: T`论文`, concept: T`概念`, ref: T`共同引用的文献` }[n.type]}：${n.label}` },
        svgEl('circle', { r: 15, class: 'hit' }), svgEl('circle', { r: r + 4, class: 'ring' }), shape, label);
      n.el.addEventListener('mouseenter', () => this.#hover(n));
      n.el.addEventListener('mouseleave', () => this.#hover(null));
      n.el.addEventListener('focus', () => this.#hover(n));
      n.el.addEventListener('blur', () => this.#hover(null));
      n.el.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), this.select(n.id, true)));
      this.layer.append(n.el);
    }
    this.#move();
  }

  #move() {
    for (const n of this.nodes) n.el.setAttribute('transform', `translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`);
    for (const l of this.links) {
      const [a, b] = [this.at.get(l.from), this.at.get(l.to)];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
      const pad = l.type === 'cite' ? 5 : 1;
      for (const [k, v] of Object.entries({ x1: a.x + ux * a.r, y1: a.y + uy * a.r, x2: b.x - ux * (b.r + pad), y2: b.y - uy * (b.r + pad) })) l.el.setAttribute(k, v.toFixed(1));
    }
  }

  select(id, tell = false) {
    this.selected = id;
    this.#highlight(id);
    if (tell) this.onSelect(this.at.get(id) || null);
  }

  // 只突出一个节点和它的邻居；ids 不为空时突出这一批（搜索结果）
  #highlight(id, ids = null) {
    const near = ids || (id && this.near.get(id));
    this.layer.classList.toggle('focused', Boolean(near));
    for (const n of this.nodes) {
      n.el.classList.toggle('on', Boolean(near?.has(n.id)));
      n.el.classList.toggle('selected', n.id === this.selected);
    }
    for (const l of this.links) l.el.classList.toggle('on', Boolean(id ? l.from === id || l.to === id : near?.has(l.from) && near.has(l.to)));
  }

  /** 搜索时只突出命中的论文；传 null 恢复 */
  match(ids) {
    this.matched = ids;
    this.#highlight(this.selected, this.selected ? null : ids);
  }

  #hover(n) {
    if (this.dragging) return;
    this.#highlight(n?.id || this.selected, n || this.selected ? null : this.matched);
    this.tip.hidden = !n;
    if (!n) return;
    this.tip.replaceChildren(...this.describe(n).map((t, i) => Object.assign(document.createElement('div'), { className: i ? 'dim' : 'title', textContent: t })));
    const [r, b] = [n.el.querySelector('.ring').getBoundingClientRect(), this.box.getBoundingClientRect()];
    const { offsetWidth: w, offsetHeight: h } = this.tip;
    const right = r.right - b.left + 10;
    this.tip.style.left = `${right + w < b.width - 8 ? right : Math.max(8, r.left - b.left - w - 10)}px`;
    this.tip.style.top = `${Math.max(8, Math.min(b.height - h - 8, r.top - b.top - 6))}px`;
  }

  // ---------- 缩放和拖动 ----------

  #apply() {
    const { x, y, k } = this.view;
    this.layer.setAttribute('transform', `translate(${x} ${y}) scale(${k})`);
    this.layer.classList.toggle('far', k < 0.55);
  }

  /** 缩放到刚好放下全部；选中了某个节点时放大到它和它的邻居，字才看得清 */
  fit() {
    const { width: w, height: h } = this.box.getBoundingClientRect();
    if (!this.nodes?.length || !w) return this.#apply();
    const near = this.selected && this.near.get(this.selected);
    const nodes = near ? this.nodes.filter((n) => near.has(n.id)) : this.nodes;
    const zones = near ? [] : this.groups.filter((g) => g.name);
    const xs = [...nodes.flatMap((n) => [n.x - n.w / 2, n.x + n.w / 2]), ...zones.flatMap((g) => [g.x - g.r, g.x + g.r])];
    const ys = [...nodes.flatMap((n) => [n.y - 16, n.y + n.h]), ...zones.flatMap((g) => [g.y - g.r, g.y + g.r])];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min(1.35, (w - 40) / (x1 - x0), (h - 40) / (y1 - y0));
    this.view = { k, x: w / 2 - ((x0 + x1) / 2) * k, y: h / 2 - ((y0 + y1) / 2) * k };
    this.#apply();
  }

  /** 节点在画面外时才挪过去 */
  reveal(id) {
    const n = this.at.get(id);
    const { width: w, height: h } = this.box.getBoundingClientRect();
    if (!n) return;
    const [x, y] = [this.view.x + n.x * this.view.k, this.view.y + n.y * this.view.k];
    if (x < 60 || x > w - 60 || y < 40 || y > h - 60) this.fit();
  }

  zoom(f, cx, cy) {
    const b = this.box.getBoundingClientRect();
    const [px, py] = [cx ?? b.width / 2, cy ?? b.height / 2];
    const k = Math.max(0.15, Math.min(4, this.view.k * f));
    const s = k / this.view.k;
    this.view = { k, x: px - (px - this.view.x) * s, y: py - (py - this.view.y) * s };
    this.#apply();
  }

  #gestures() {
    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const b = this.box.getBoundingClientRect();
      this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - b.left, e.clientY - b.top);
    }, { passive: false });
    this.svg.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      const el = e.target.closest('.node');
      const node = el && this.nodes.find((n) => n.el === el);
      const from = { x: e.clientX, y: e.clientY, vx: this.view.x, vy: this.view.y, nx: node?.x, ny: node?.y };
      let moved = false;
      const move = (m) => {
        const [dx, dy] = [m.clientX - from.x, m.clientY - from.y];
        if (!moved && Math.hypot(dx, dy) < 4) return;
        moved = this.dragging = true;
        this.tip.hidden = true;
        if (node) {
          Object.assign(node, { x: from.nx + dx / this.view.k, y: from.ny + dy / this.view.k });
          this.#move();
        } else {
          Object.assign(this.view, { x: from.vx + dx, y: from.vy + dy });
          this.#apply();
        }
      };
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        this.dragging = false;
        if (!moved) this.select(node?.id || null, true);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    });
  }
}
