// 标签：论文下面那排彩色小块，以及管理标签的面板。文献库和知识库共用。
(() => {
  const PT = (globalThis.PT ||= {});
  const { el } = PT;

  const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const DARK = '#1b1033';
  /** 底色上用白字还是深色字，取对比度高的 */
  PT.ink = (hex) => {
    const l = light(hex);
    return 1.05 / (l + 0.05) > (l + 0.05) / (light(DARK) + 0.05) ? '#fff' : DARK;
  };
  const paint = (node, color) => Object.assign(node.style, { background: color, color: PT.ink(color) });

  const own = (id) => /^(u|new):/.test(id);
  const kindOf = (id) => (own(id) ? 'own' : id.split(':')[0]);
  // 说的是论文公开了什么，正文里有对应的句子可以跳过去
  const OPEN = ['github', 'dataset'];
  const KINDS = [['ccf', T`CCF 级别`], ['core', T`CORE 级别`], ['venue', T`会议和期刊`], ['dataset', T`公开了数据集`], ['github', T`公开了代码`]];

  /** 一篇论文要显示的标签：[{ def, item }]，按左右分开 */
  PT.labelsOf = (p, { labels = [], kinds = {} }) => {
    const all = (p.labels || []).map((item) => ({ item, def: labels.find((l) => l.id === item.id) })).filter(({ def }) => def && !def.gone && kinds[kindOf(def.id)] !== false);
    return { left: all.filter((x) => x.def.side !== 'right'), right: all.filter((x) => x.def.side === 'right') };
  };
  PT.labelText = ({ def, item }) => `${def.name}${item.text || ''}`;

  /** 选中的标签怎么筛：同一类里满足一个就行（CCF A 或 B），不同类要同时满足 */
  PT.passes = (p, picks, labels) => {
    const groups = new Map();
    for (const id of picks) {
      const def = labels.find((l) => l.id === id);
      if (!def) continue;
      const kind = own(id) || OPEN.includes(id) ? id : kindOf(id);
      groups.set(kind, [...(groups.get(kind) || []), def]);
    }
    return [...groups.values()].every((defs) => defs.some((d) => PT.hasLabel(p, d, labels)));
  };

  PT.LABEL_CSS = `
    .labels { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
    .labels > span { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
    .labels > span:last-child { justify-content: flex-end; flex: none; max-width: 60%; }
    .chip { display: inline-flex; max-width: 150px; padding: 0; border: 0; border-radius: 5px; overflow: hidden; font: 600 11px/18px -apple-system, "PingFang SC", system-ui, sans-serif; text-decoration: none; white-space: nowrap; cursor: pointer; }
    .chip > :is(button, span) { padding: 0 6px; border: 0; border-radius: 0; background: none; color: inherit; font: inherit; text-decoration: none; overflow: hidden; text-overflow: ellipsis; cursor: pointer; }
    .chip > button:hover { background: rgb(255 255 255 / .28); }
    .chip > .jump { display: inline-flex; align-items: center; flex: none; padding: 0 3px; border-left: 1px solid rgb(255 255 255 / .45); }
    .chip.on { outline: 1.5px solid var(--fg); outline-offset: 0; }`;

  /**
   * act: { filter(标签 id), spot(论文, 标签 id, 网址) }
   * 点名字按它筛选，再点取消；Code、Dataset 右边的箭头跳到文中提到它的地方
   */
  PT.labelRow = (p, lib, act, together = false) => {
    const { left, right } = PT.labelsOf(p, lib);
    if (!left.length && !right.length) return '';
    const chip = (x) => {
      const { def, item } = x;
      const on = Boolean(lib.picks?.includes(def.id));
      const box = paint2(el('span', `chip${on ? ' on' : ''}`), def.color);
      const b = Object.assign(el('button', '', PT.labelText(x)), { type: 'button', title: `${def.full ? `${def.full}\n` : ''}${on ? T`取消筛选` : T`只看 ${def.name}`}`, onclick: () => act.filter(def.id) });
      b.setAttribute('aria-pressed', on);
      box.append(b);
      // 手动加的、没有出处的，没有地方可以跳
      if (OPEN.includes(def.id) && (item.url || (def.id === 'dataset' && !item.own))) {
        const go = Object.assign(el('button', 'jump', PT.icon('jump', 11)), { type: 'button', title: T`跳到文中提到它的地方`, onclick: () => act.spot(p, def.id, item.url) });
        go.setAttribute('aria-label', T`在文中定位 ${def.name}`);
        box.append(go);
      }
      return box;
    };
    if (together) return el('div', 'chips1', ...[...left, ...right].map(chip)); // 清单里排成一行，不分左右
    return el('div', 'labels', el('span', '', ...left.map(chip)), el('span', '', ...right.map(chip)));
  };
  function paint2(node, color) {
    paint(node, color);
    return node;
  }

  // ---------- 筛选用的一组标签 ----------

  const FEW = 5; // 一类标签多的时候先显示这么多，按篇数从多到少

  /**
   * 筛选面板：每行一个标签，左边是带它颜色的勾选框，右边是篇数。lib.picks 是选中的。
   * 会议、自建标签可能有几十个：先显示篇数最多的几个和已经选中的，其余收起来；标签多时顶上有搜索框
   */
  PT.labelPicker = (lib, { toggle, clear, close }) => {
    const papers = lib.listed;
    const shown = lib.labels.filter((l) => !l.gone && lib.kinds[kindOf(l.id)] !== false).map((l) => ({ l, n: papers.filter((p) => PT.hasLabel(p, l, lib.labels)).length })).filter((x) => x.n);
    const open = new Set(); // 点开看全部的类
    let query = '';
    const row = ({ l, n }) => {
      const on = lib.picks.includes(l.id);
      const box = el('i', '', on ? PT.icon('check', 12) : '');
      Object.assign(box.style, on ? { background: l.color, borderColor: l.color, color: PT.ink(l.color) } : { borderColor: l.color });
      const b = Object.assign(el('button', 'opt', box, el('span', '', l.name), el('em', '', String(n))), { type: 'button', title: l.full || l.name, onclick: () => {
        toggle(l.id);
        draw();
      } });
      b.setAttribute('role', 'checkbox');
      b.setAttribute('aria-checked', on);
      b.setAttribute('aria-label', T`${l.name}，${n} 篇`);
      return b;
    };
    const group = (name, kinds) => {
      const many = ['own', 'venue'].includes(kinds[0]);
      const list = shown.filter((x) => kinds.includes(kindOf(x.l.id)) && (!query || PT.searchLabel(query, [...PT.labelNames(x.l), x.l.full || ''])))
        .sort((x, y) => (many ? y.n - x.n : 0) || x.l.name.localeCompare(y.l.name));
      if (!list.length) return '';
      const folds = many && !query && list.length > FEW + 1; // 只多一个就不值得收
      const some = folds && !open.has(name) ? list.filter((x, i) => i < FEW || lib.picks.includes(x.l.id)) : list;
      const more = folds && (open.has(name) || some.length < list.length) && Object.assign(el('button', 'more', open.has(name) ? T`收起` : T`显示其余 ${list.length - some.length} 个`), { type: 'button', onclick: () => {
        if (!open.delete(name)) open.add(name);
        draw();
      } });
      const box = el('div', 'fgroup', el('div', 'fname', name), ...some.map(row), more || '');
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', name);
      return box;
    };
    const x = Object.assign(el('button', 'x', '✕'), { type: 'button', onclick: close });
    x.setAttribute('aria-label', T`关闭`);
    const wipe = Object.assign(el('button', 'wipe', T`清除`), { type: 'button', onclick: () => {
      clear();
      draw();
    } });
    const find = Object.assign(el('input', 'fseek'), { type: 'search', placeholder: T`查找标签或会议`, hidden: shown.length <= 12, oninput: () => {
      query = find.value.trim();
      body.scrollTop = 0;
      draw();
    } });
    find.setAttribute('aria-label', T`查找标签或会议`);
    const body = el('div', 'fbody');
    const draw = () => {
      const top = body.scrollTop;
      const all = [group(T`我的标签`, ['own']), group(T`级别`, ['ccf', 'core']), group(T`会议和期刊`, ['venue']), group(T`公开的资源`, OPEN)].filter(Boolean);
      body.replaceChildren(...(all.length ? all : [el('div', 'fnone', shown.length ? T`没有匹配的标签` : T`还没有标签`)]));
      body.scrollTop = top;
      wipe.hidden = !lib.picks.length;
    };
    draw();
    return [el('div', 'fhead', el('b', '', T`按标签筛选`), wipe, x), find, body];
  };

  // ---------- 管理面板 ----------

  PT.LABEL_SHEET_CSS = `
    .veil { position: fixed; inset: 0; z-index: 5; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgb(8 12 28 / .45); font-size: 13px; line-height: 1.5; }
    .sheet { display: flex; flex-direction: column; width: 660px; max-width: 100%; height: min(590px, 100%); background: var(--bg); border-radius: 14px; box-shadow: 0 24px 80px rgb(0 0 0 / .4); overflow: hidden; }
    .sheet > header { flex: none; display: flex; align-items: center; padding: 14px 12px 12px 20px; font-size: 15px; font-weight: 650; border-bottom: 1px solid var(--line); }
    .sheet > header span { flex: 1; }
    .cols { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 264px; }
    .cols > div { min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 14px 20px 20px; }
    .edit { background: var(--quote); border-left: 1px solid var(--line); }
    .sheet h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; font-size: 13px; font-weight: 650; }
    .sheet h3 small { font-weight: 400; font-size: 12px; color: var(--dim); }
    .sheet h3 + .set { margin-bottom: 22px; }
    .set { display: flex; flex-wrap: wrap; gap: 7px; }
    .kind { padding: 9px 0; border-top: 1px solid var(--line); }
    .kind:first-of-type { border-top: 0; }
    .kind .top { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
    .kind .top span { flex: 1; color: var(--dim); }
    .kind.off .set, .kind.off .venues { opacity: .4; }
    .pick { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 8px; font-weight: 600; font-size: 12.5px; }
    .pick:hover { filter: brightness(1.06); }
    .pick[aria-pressed=true] { outline: 2px solid var(--fg); outline-offset: 2px; }
    .pick.hid { opacity: .4; text-decoration: line-through; }
    .pick.add { background: none; border: 1.5px dashed var(--line); color: var(--link); }
    .drop { display: flex; align-items: center; width: 100%; padding: 6px 10px; text-align: left; border: 1px solid var(--line); border-radius: 8px; }
    .drop span { flex: 1; }
    .venues { border: 1px solid var(--line); border-top: 0; border-radius: 0 0 8px 8px; }
    .venues input { width: calc(100% - 12px); margin: 6px; }
    .venues .list { max-height: 168px; overflow: auto; padding: 0 5px 5px; }
    .venues .list button { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 8px; text-align: left; }
    .venues .list button[aria-pressed=true] { background: var(--hover); font-weight: 600; }
    .venues .list b { flex: 1; font-weight: inherit; }
    .venues i { width: 11px; height: 11px; border-radius: 3px; }
    .venues .list button.hid b { text-decoration: line-through; color: var(--dim); }
    .edit .big { margin: 2px 0 14px; }
    .edit .big .chip { font-size: 14px; line-height: 26px; border-radius: 7px; max-width: 100%; }
    .edit .big .chip span { padding: 0 11px; }
    .edit .big .note { margin-top: 7px; color: var(--dim); font-size: 12px; line-height: 1.5; }
    .edit label, .edit .label { display: block; margin: 0 0 14px; color: var(--dim); font-size: 12px; }
    .edit input[type=text] { width: 100%; margin-top: 4px; background: var(--bg); border-color: var(--line); font-size: 13px; }
    .palette { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-top: 6px; }
    .palette button { width: 28px; height: 28px; padding: 0; border-radius: 50%; }
    .palette button[aria-pressed=true] { outline: 2px solid var(--fg); outline-offset: 2px; }
    .edit .own-color { display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; cursor: pointer; }
    .own-color input { width: 28px; height: 22px; padding: 0; border: 0; background: none; cursor: pointer; }
    .edit .line { display: flex; align-items: center; justify-content: space-between; margin: 0 0 12px; color: var(--fg); font-size: 13px; }
    .sides { display: inline-flex; padding: 2px; background: var(--hover); border-radius: 7px; }
    .sides button { padding: 2px 12px; font-size: 12.5px; color: var(--dim); border-radius: 5px; }
    .sides button[aria-pressed=true] { background: var(--bg); color: var(--fg); font-weight: 600; box-shadow: 0 1px 3px rgb(0 0 0 / .16); }
    .sw { flex: none; position: relative; width: 34px; height: 20px; padding: 0; border-radius: 10px; background: var(--line); transition: background .15s; }
    .sw:hover { background: var(--line); }
    .sw::after { content: ""; position: absolute; left: 3px; top: 3px; width: 14px; height: 14px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgb(0 0 0 / .3); transition: transform .15s; }
    .sw[aria-checked=true] { background: #2447ff; }
    .sw[aria-checked=true]::after { transform: translateX(14px); }
    .hint { padding: 8px 10px; margin: -6px 0 14px; background: rgb(255 198 26 / .2); border-radius: 8px; font-size: 12px; line-height: 1.5; }
    .blank { margin-top: 90px; text-align: center; color: var(--dim); }
    .sheet > footer { flex: none; display: flex; align-items: center; gap: 8px; padding: 12px 16px 12px 20px; border-top: 1px solid var(--line); }
    .sheet > footer > span { flex: 1; min-width: 0; color: var(--dim); font-size: 12.5px; }
    .sheet footer .warn { color: var(--danger); font-weight: 600; }
    .sheet .main { color: #fff; background: #2447ff; font-weight: 600; padding: 6px 20px; }
    .sheet .main:hover { background: #4a72ff; }
    .sheet .main:disabled { opacity: .4; cursor: default; }
    .sheet .text { padding: 0; color: var(--link); background: none; }
    .sheet .text:hover { text-decoration: underline; }
    .sheet .text.danger { color: var(--danger); }
    @media (max-width: 640px) { .cols { grid-template-columns: 1fr; } .edit { border-left: 0; border-top: 1px solid var(--line); } }`;

  /**
   * 管理标签的面板，放在文献库的 Shadow DOM 里。左边选一个标签，右边改它；改动点“保存”才生效。
   * lib 是文献库；paper 有值时，新建的标签保存后贴到这篇上
   */
  PT.openLabels = (lib, { paper = null, create = false } = {}) => {
    let labels = lib.labels.map((l) => ({ ...l }));
    let kinds = { ...lib.kinds };
    const start = () => JSON.stringify([labels.map(({ id, name, color, side, gone }) => [id, name, color, side, Boolean(gone)]), kinds]);
    let before = start();
    const dirty = () => start() !== before;
    let chosen = null; // 正在改的标签 id
    let listing = false; // 会议下拉列表是否展开
    let find = '';
    let serial = 0;
    const back = document.activeElement;
    const button = (cls, text, onclick) => Object.assign(el('button', cls, text), { type: 'button', onclick });
    const used = (l) => lib.papers.filter((p) => PT.hasLabel(p, l, labels)).length;

    const close = () => {
      document.removeEventListener('keydown', onKey, true);
      veil.remove();
      lib.shelf.inert = false;
      lib.refresh();
      back?.focus?.();
    };
    /** 点 ✕、Esc、面板外面：有修改没保存就先提醒 */
    const leave = () => {
      if (!dirty()) return close();
      status.className = 'warn';
      status.textContent = T`有修改还没保存。保存，还是取消？`;
      save.focus();
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (listing) {
        listing = false;
        return draw();
      }
      leave();
    };

    const toggle = (on, label, run) => {
      const b = button('sw', '', run);
      b.setAttribute('role', 'switch');
      b.setAttribute('aria-checked', on);
      b.setAttribute('aria-label', label);
      return b;
    };
    const pick = (l) => {
      const b = paint2(button(`pick${l.gone ? ' hid' : ''}`, l.name || T`未命名`, () => choose(l.id)), l.color);
      b.setAttribute('aria-pressed', chosen === l.id);
      return b;
    };
    const choose = (id) => {
      chosen = id;
      listing = false;
      draw();
    };
    const add = () => {
      const color = globalThis.PT_CANDY[(labels.filter((l) => own(l.id)).length * 5 + 5) % globalThis.PT_CANDY.length];
      labels.push({ id: `new:${++serial}`, name: '', color, side: 'left' });
      choose(`new:${serial}`);
      right.querySelector('input[type=text]').focus();
    };

    const left = el('div');
    const right = el('div', 'edit');

    function drawLeft() {
      const mine = labels.filter((l) => own(l.id));
      const top = left.scrollTop;
      left.replaceChildren(
        el('h3', '', T`我的标签`),
        el('div', 'set', ...mine.map(pick), button('pick add', T`+ 新建`, add)),
        el('h3', '', T`自动标签`, el('small', '', T`可以隐藏，不能删除`)),
        ...KINDS.map(([kind, name]) => {
          const list = labels.filter((l) => kindOf(l.id) === kind).sort((a, b) => a.name.localeCompare(b.name));
          const on = kinds[kind] !== false;
          const row = el('div', `kind${on ? '' : ' off'}`, el('div', 'top', el('span', '', name), toggle(on, T`显示${name}`, () => {
            kinds[kind] = !on;
            draw();
          })));
          if (!list.length) row.append(el('div', 'note', T`还没有论文用到`));
          else if (kind === 'venue') row.append(...venues(list));
          else row.append(el('div', 'set', ...list.map(pick)));
          return row;
        }),
      );
      left.scrollTop = top;
    }

    // 会议会越来越多，收在下拉列表里
    function venues(list) {
      const now = list.find((l) => l.id === chosen);
      const head = button('drop', '', () => {
        listing = !listing;
        find = '';
        drawLeft();
        left.querySelector('.venues input')?.focus();
      });
      const hidden = list.filter((l) => l.gone).length;
      head.append(el('span', '', now ? now.name : T`${list.length} 个${hidden ? T`，隐藏了 ${hidden} 个` : ''}`), PT.icon('down', 14));
      head.setAttribute('aria-expanded', listing);
      if (!listing) return [head];
      const rows = el('div', 'list');
      const fill = () => rows.replaceChildren(...list.filter((l) => !find || PT.searchLabel(find, [l.name, l.full || '', ...(l.also || [])]) || l.name.toLowerCase().includes(find.toLowerCase())).map((l) => {
        const dot = el('i');
        dot.style.background = l.color;
        const b = Object.assign(button(l.gone ? 'hid' : '', '', () => choose(l.id)), { title: l.full || '' });
        b.append(dot, el('b', '', l.name), el('span', 'count', T`${used(l)} 篇`));
        b.setAttribute('aria-pressed', l.id === chosen);
        return b;
      }));
      const box = Object.assign(el('input'), { type: 'text', placeholder: T`找会议或期刊`, oninput: () => {
        find = box.value.trim();
        fill();
      } });
      box.setAttribute('aria-label', T`找会议或期刊`);
      fill();
      return [head, el('div', 'venues', list.length > 6 ? box : '', rows)];
    }

    function drawRight() {
      const l = labels.find((x) => x.id === chosen);
      if (!l) return right.replaceChildren(el('div', 'blank', T`在左边选一个标签来修改`));
      const mine = own(l.id);
      const preview = el('span', '', l.name || T`未命名`);
      const chip = paint2(el('span', 'chip', preview), l.color);
      const hint = el('div', 'hint');
      const total = el('div', 'note');
      // 用户的标签和自动标签同名：保存时并到一起，免得出现两个 SIGIR
      const check = () => {
        total.textContent = T`${used(l)} 篇论文`;
        const year = PT.readLabel(l.name).year;
        const twin = mine && l.name && !year && labels.find((x) => !own(x.id) && PT.labelNames(x).some((n) => PT.sameLabel(l.name, n)));
        const same = mine && l.name && !twin && used(l);
        hint.hidden = !twin && !(year && same);
        hint.textContent = twin ? T`和自动标签“${twin.name}”是同一个，有 ${used(twin)} 篇。保存后会合并，用你选的颜色。` : T`会自动算上 ${same} 篇已经识别为“${l.name}”的论文。`;
      };
      const name = Object.assign(el('input'), { type: 'text', value: l.name, maxLength: 30, placeholder: T`例如：必读`, oninput: () => {
        l.name = name.value.trimStart();
        preview.textContent = l.name || T`未命名`;
        check();
        drawLeft();
        drawFoot();
      } });
      name.onkeydown = (e) => {
        if (e.key === 'Enter' && !e.isComposing) submit();
      };
      const set = (patch) => {
        Object.assign(l, patch);
        draw();
      };
      const custom = Object.assign(el('input'), { type: 'color', value: l.color, oninput: () => {
        l.color = custom.value;
        paint(chip, l.color);
        drawLeft();
        drawFoot();
      } });
      check();
      right.replaceChildren(
        el('div', 'big', chip, l.full ? el('div', 'note', l.full) : '', total),
        el('label', '', T`名称`, name), hint,
        el('div', 'label', T`颜色`, el('div', 'palette', ...globalThis.PT_CANDY.map((color) => {
          const b = paint2(button('', '', () => set({ color })), color);
          b.setAttribute('aria-label', T`颜色 ${color}`);
          b.setAttribute('aria-pressed', color === l.color.toLowerCase());
          return b;
        })), el('label', 'own-color', custom, T`自选颜色`)),
        el('div', 'line', T`位置`, el('span', 'sides', ...[['left', T`靠左`], ['right', T`靠右`]].map(([side, text]) => {
          const b = button('', text, () => set({ side }));
          b.setAttribute('aria-pressed', l.side === side);
          return b;
        }))),
        ...(mine
          ? [button('text danger', T`删除这个标签`, () => {
            labels = labels.filter((x) => x !== l);
            choose(null);
          })]
          : [el('div', 'line', T`在论文上显示`, toggle(!l.gone, T`在论文上显示`, () => set({ gone: !l.gone })))]),
      );
    }

    const status = el('span');
    const save = button('main', T`保存`, () => submit());
    async function submit() {
      if (!dirty()) return close();
      const blank = labels.find((l) => !l.name.trim());
      if (blank) {
        choose(blank.id);
        status.className = 'warn';
        status.textContent = T`先给这个标签起个名字`;
        return right.querySelector('input[type=text]').focus();
      }
      save.disabled = true;
      try {
        await PT.api('saveLabels', { labels: labels.map(({ id, name, color, side, gone }) => ({ id, name, color, side, gone })), kinds, paper });
        close();
      } catch (e) {
        save.disabled = false;
        status.className = 'warn';
        status.textContent = e.message;
      }
    }
    async function fillOld(list) {
      let failed = 0;
      for (const [i, p] of list.entries()) {
        if (!veil.isConnected) return;
        status.textContent = T`正在识别 ${i + 1}/${list.length}`;
        await PT.api('labelOld', { id: p.id }).catch(() => failed++);
      }
      await lib.refresh();
      // 新识别出来的标签加进来，用户正在改的不动，也不算修改
      const clean = !dirty();
      for (const l of lib.labels) if (!labels.some((x) => x.id === l.id)) labels.push({ ...l });
      if (clean) before = start();
      draw();
      status.textContent = failed ? T`${failed} 篇没查成，过一会儿再试` : T`识别完了`;
    }
    function drawFoot() {
      status.className = '';
      const old = lib.papers.filter((p) => !p.scan && p.title);
      if (dirty()) status.textContent = T`有修改还没保存`;
      else if (old.length) status.replaceChildren(Object.assign(button('text', T`给 ${old.length} 篇以前译的论文补上自动标签`, () => fillOld(old)), { title: T`用标题去公开论文库查发表信息，不用模型` }));
      else status.textContent = '';
      save.disabled = !dirty();
    }
    function draw() {
      drawLeft();
      drawRight();
      drawFoot();
    }

    const x = button('', '✕', leave);
    x.setAttribute('aria-label', T`关闭`);
    const sheet = el('div', 'sheet', el('header', '', el('span', '', T`标签`), x), el('div', 'cols', left, right), el('footer', '', status, button('', T`取消`, close), save));
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', T`标签`);
    const veil = el('div', 'veil', sheet);
    veil.onmousedown = (e) => {
      if (e.target === veil) leave();
    };
    document.addEventListener('keydown', onKey, true); // 内容重画后焦点可能不在面板里
    lib.shelf.inert = true; // 面板开着时，后面的内容点不到也不会被读屏读到
    lib.root.append(veil);
    draw();
    x.focus();
    if (create) add();
  };
})();
