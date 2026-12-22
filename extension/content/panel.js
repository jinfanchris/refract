// 网页论文顶部的工具栏，样子和 PDF 阅读页的一致：进度、原文/译文切换、暂停、重试。放在 Shadow DOM 里，不受网页样式影响。
(() => {
  const PT = (globalThis.PT ||= {});

  // 两种工具栏共用的状态文案。
  PT.describe = (job) => {
    const { total, done, failed } = job.counts;
    const pct = total ? Math.round((done / total) * 100) : 0;
    switch (job.state) {
      case 'running':
        if (job.resting) return { text: T`已译 ${done}/${total}，往下看会接着译`, pct, action: 'all' };
        return { text: T`正在翻译 ${done}/${total}`, pct, action: 'pause' };
      case 'paused':
        return { text: job.untouched ? T`还没翻译` : job.archive ? T`存档里有 ${done}/${total} 段` : T`已暂停 ${done}/${total}`, pct, action: 'resume' };
      case 'error':
        return { text: job.error.message, pct, action: 'retry' };
      case 'done':
        return failed
          ? { text: T`${failed} 段没翻好，保留了原文`, pct, action: 'retry' }
          : { text: T`已译完`, pct: 100, action: job.reused.length ? 'redo' : null };
      default:
        return { text: T`准备中`, pct: 0, action: null };
    }
  };
  PT.actionLabel = (job, action) => ({ pause: T`暂停`, all: T`译完全文`, resume: job.untouched ? T`开始翻译` : job.archive ? T`翻译其余` : T`继续`, retry: T`重试`, redo: T`用 ${PT.modelName(job.config.provider, job.config.model)} 重译` })[action] || '';

  /** 模型按钮：写现在选的模型；译文出自别的模型时在提示里说明 */
  PT.modelLabel = (job) => {
    const now = PT.modelName(job.config.provider, job.config.model);
    const others = job.reused.map((m) => PT.modelName(...m));
    return { text: now, title: others.length ? T`这一页的译文出自 ${others.join(T('、'))}，接下来用 ${now}` : T`正在用 ${now}，点这里换模型` };
  };

  PT.SWITCH_CSS = `
          button.switch { display: inline-flex; align-items: center; gap: 6px; }
          button.switch i { width: 24px; height: 14px; border-radius: 7px; background: var(--line); position: relative; transition: background .15s; }
          button.switch i::after { content: ""; position: absolute; left: 2px; top: 2px; width: 10px; height: 10px; border-radius: 50%; background: var(--bg); transition: transform .15s; }
          button.switch[aria-checked="true"] i { background: var(--accent); }
          button.switch[aria-checked="true"] i::after { transform: translateX(10px); }`;

  // 工具栏里的控件，网页（Shadow DOM）和 PDF 阅读页（viewer.css 里同样的一份）长得一样
  const BAR_CSS = `
          .part { flex: none; display: flex; align-items: center; gap: 2px; }
          .part + .part { margin-left: 4px; padding-left: 10px; border-left: 1px solid var(--line); }
          button { flex: none; padding: 5px 9px; white-space: nowrap; }
          button.act { color: var(--accent); }
          button.pick { display: inline-flex; align-items: center; gap: 4px; padding-right: 5px; }
          button.pick span { max-width: 170px; overflow: hidden; text-overflow: ellipsis; }
          button.icon { display: inline-flex; color: var(--dim); padding: 6px; }
          button.icon:hover, button[aria-expanded=true] { color: var(--fg); background: var(--hover); }
          .seg { display: inline-flex; padding: 2px; background: #1a2342; border-radius: 8px; }
          .seg button { padding: 3px 11px; border-radius: 6px; color: var(--dim); }
          .seg button[aria-pressed=true] { color: #fff; background: linear-gradient(180deg, #3d66ff, #2447ff); font-weight: 600; }`;

  PT.Panel = class {
    constructor({ onView, onAction, onModel, onMore, onExplain, onClose }) {
      this.host = document.createElement('paper-translator-panel');
      const root = this.host.attachShadow({ mode: 'closed' });
      root.innerHTML = `
        <style>${PT.BASE_CSS}
          .root { ${PT.BAR_COLORS} color-scheme: dark; position: fixed; inset: 0 0 auto; display: flex; align-items: center; gap: 8px; height: ${PT.BAR_HEIGHT}px; padding: 0 8px 0 16px; background: var(--bg); border-bottom: 1px solid var(--line); font-size: 13px; line-height: 1.4; }
          .name { flex: 1 1 0; min-width: 0; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .text { flex: 0 1 auto; min-width: 0; color: var(--dim); font-size: 12.5px; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .text.bad { color: var(--danger); }
          .bar { position: absolute; left: 0; bottom: -1px; height: 2px; background: linear-gradient(90deg, #2f5bff, #35e0ff); box-shadow: 0 0 10px rgb(53 224 255 / .55); width: 0; transition: width .3s; }
          ${BAR_CSS}
          ${PT.SWITCH_CSS}
          @media (max-width: 760px) { .name { display: none; } .text { flex: 1; } .switch { display: none !important; } }
          @media (prefers-reduced-motion: reduce) { .bar { transition: none; } }
        </style>
        <div class="root" role="region" aria-label="${T`Refract 工具栏`}">
          <div class="bar"></div>
          <span class="name"></span>
          <span class="text" role="status"></span>
          <button class="act" hidden></button>
          <div class="part tools" hidden>
            <button class="switch" role="switch" aria-checked="false" title="${T`选中文字后，在右侧结合上下文解释`}">${T`划词解释`}<i></i></button>
            <button class="pick" aria-haspopup="dialog" aria-expanded="false"><span></span></button>
          </div>
          <div class="part views" hidden><div class="seg" role="group" aria-label="${T`显示`}"><button data-view="translated">${T`译文`}</button><button data-view="original">${T`原文`}</button></div></div>
          <div class="part">
            <button class="icon more" aria-label="${T`设置`}" title="${T`设置`}" aria-haspopup="dialog" aria-expanded="false"></button>
            <button class="icon close" aria-label="${T`关闭并恢复原文`}" title="${T`关闭并恢复原文`}">✕</button>
          </div>
        </div>`;
      const $ = (s) => root.querySelector(s);
      this.el = { name: $('.name'), text: $('.text'), bar: $('.bar'), act: $('.act'), tools: $('.tools'), views: $('.views'), pick: $('.pick'), explain: $('.switch'), more: $('.more') };
      this.el.pick.append(PT.icon('down', 14));
      this.el.more.append(PT.icon('gear'));
      this.el.views.onclick = (e) => e.target.dataset.view && onView(e.target.dataset.view === 'translated');
      this.el.act.onclick = () => onAction(this.action);
      this.el.pick.onclick = () => onModel(this.el.pick);
      this.el.more.onclick = () => onMore(this.el.more);
      this.el.explain.onclick = onExplain;
      $('.close').onclick = onClose;
      document.documentElement.append(this.host);
      this.setView(true);
    }

    setName(title) {
      this.el.name.textContent = this.el.name.title = title;
    }

    setExplain(on) {
      this.el.explain.setAttribute('aria-checked', on);
    }

    setView(translated) {
      for (const b of this.el.views.querySelectorAll('button')) b.setAttribute('aria-pressed', (b.dataset.view === 'translated') === translated);
    }

    message(text) {
      this.el.text.textContent = text;
      this.el.act.hidden = this.el.tools.hidden = this.el.views.hidden = true;
    }

    update(job) {
      const d = PT.describe(job);
      this.action = d.action;
      this.el.text.textContent = this.el.text.title = d.text;
      this.el.text.classList.toggle('bad', job.state === 'error');
      this.el.bar.style.width = `${d.pct}%`;
      this.el.act.hidden = !d.action;
      this.el.act.textContent = PT.actionLabel(job, d.action);
      const m = PT.modelLabel(job);
      this.el.tools.hidden = false;
      this.el.pick.querySelector('span').textContent = m.text;
      this.el.pick.title = m.title;
      this.el.views.hidden = !job.counts.done && !job.waited; // 一段都没译出来时，没有可切换的内容；等着点“译文”的除外
    }

    remove() {
      this.host.remove();
    }
  };
})();
