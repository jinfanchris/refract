// 从论文正文里判断有没有公开代码和数据集，不用模型。只认论文自己的，引用别人的仓库和常用数据集不算。
(() => {
  const PT = (globalThis.PT ||= {});

  const CODE = /(?:https?:\/\/)?(?:www\.)?((?:github|gitlab|gitee)\.com|bitbucket\.org|codeberg\.org)\/([\w.-]+)\/([\w.-]+)/gi;
  const DATA = /(?:https?:\/\/)?(?:www\.)?(huggingface\.co\/datasets\/[\w./-]+|kaggle\.com\/(?:datasets|competitions|c)\/[\w./-]+|zenodo\.org\/(?:records?|doi)\/[\w./-]+|doi\.org\/10\.5281\/zenodo\.\d+|(?:[\w-]+\.)?figshare\.com\/[\w./-]+|ieee-dataport\.org\/[\w./-]+|data\.mendeley\.com\/[\w./-]+|osf\.io\/\w+)/gi;

  // “我们的代码在…”“source code is available at…”
  const OURS = /\b(our|source|the|all|its) (source )?(code|codebase|implementation|artifacts?|prototype|software|scripts?|toolkit|system|framework|models?|package|library)\b|\b(code|implementation|artifacts?)\b[^.]{0,60}\b(available|released?|open[- ]?sourced?|public|provided|found)\b|\bwe\b[^.]{0,40}\b(release|open[- ]?source|publish|make)\b|\b(project (page|website)|code|available|released) ?(at|on|:)|(代码|源码|实现|项目主页|工件)[^。]{0,40}(开源|公开|发布|获取|可在|可从|见|：)/i;
  // “基于…的官方实现”“我们使用…”
  const THEIRS = /\b(official|original|existing|third[- ]party|their|based on|built (up)?on|adapted from|borrowed|forked?|we (?:use|used|adopt|adopted|employ|run|ran)|using|taken from|obtained from|provided by|implementation of|integrated (?:with|into)|packages? such as|tools? such as)\b[^.]{0,80}$|(基于|采用|使用|沿用)[^。]{0,40}$/i;
  // 网址前紧挨着“代码……可在”：最可靠
  const RIGHT = /\b(code|codebase|implementations?|artifacts?|prototype|scripts?|checkpoints?|package|toolkit|source)\b[^.]{0,110}\b(available|avail-? ?able|released?|open[- ]?sourced?|public|provided?|found|hosted|accessible|at)\b[^.]{0,30}$|(代码|源码|实现)[^。]{0,40}(在|见|：|:)[^。]{0,10}$/i;
  const SAID = /\b(our|the|source) (source )?code\b[^.]{0,80}\b(available|released?|open[- ]?sourced?|public)|\bwe\b[^.]{0,30}\b(open[- ]?source|release)\b[^.]{0,60}\b(code|implementation|artifacts?|system|prototype)/i;

  // “We release a new dataset”“我们公开了一个数据集”
  const RELEASED = /\bwe\b[^.]{0,40}\b(release|publish|open[- ]?source)\b(?:(?!\b(?:on|in|with|using|from|for|over|than)\b)[^.:;]){0,70}\b(datasets?|data sets?|benchmarks?|corpus|corpora|traces)\b|我们[^。：；]{0,20}(发布|公开(?!可用|可得|可获取|的|数据|基准)|开源(?!的|数据|基准))[^。：；]{0,40}(数据集|基准|语料)/i;
  // “We introduce FooQA, a benchmark…”：数据集必须就是提出来的东西。“提出一种方法，用来找出数据集里的…”“本节介绍所用的数据集”都不算
  const PROPOSED = /\bwe\b[^.]{0,40}\b(introduce|contribute|present|propose)\b(?!\s+the\s+(?:datasets?|data sets?|benchmarks?|traces)\b)(?:(?!\b(?:on|in|with|using|from|for|over|than|to|that|which|whose|where|by|via|methods?|approach(?:es)?|algorithms?|frameworks?|systems?|models?|evaluat\w+|test\w*|conduct\w*|collect\w*|(?<!(?:suite|set|collection|series|pair|family) )of)\b)[^.:;]){0,70}\b(datasets?|data sets?|benchmarks?|corpus|corpora|traces)\b(?!\s+(?:results?|evaluations?|comparisons?|experiments?|statistics|scores?|performance|numbers|used|we use|and (?:baselines?|metrics?|settings?|evaluation|experiment\w*|implementation)))|我们[^。：；]{0,20}(提出|贡献|构建)(?:(?!方法|模型|框架|系统|算法)[^。，：；在]){0,24}(数据集|基准|语料)(?![上中里])/i;
  const NEW_DATA = { test: (s) => RELEASED.test(s) || PROPOSED.test(s) };
  const OUR_DATA = /\b(our|collected|new) (?:[\w-]+ ){0,3}(datasets?|data sets?|data|benchmarks?|corpus|traces)\b[^.]{0,50}\b(is|are|will be|has been|have been|made)\b[^.]{0,30}\b(available|released|open[- ]?sourced|public)\b|数据集[^。]{0,30}(公开|开源|获取|发布|可在|可从)/i;
  // “Data used in the research are available in the above-mentioned repository”：数据跟着自己的仓库一起放出来
  const DATA_HERE = /\b(data|data ?sets?|traces|benchmarks?)\b[^.]{0,90}\b(is|are|will be|has been|have been|can be)\b[^.]{0,40}\b(available|released|provided|included|shared|deposited|found|accessed|downloaded)\b[^.]{0,70}\b(repository|repo|github|gitlab|zenodo|figshare|above[- ]mentioned|aforementioned|project (?:page|website))\b|数据[^。]{0,40}(仓库|代码库)[^。]{0,16}(获取|获得|下载|找到|提供|公开)/i;
  const ON_REQUEST = /\b(up)?on (reasonable )?request\b|not (be )?(publicly )?(available|released)|cannot be (shared|released)/i;

  const tidy = (u) => `https://${u.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[.,;:)\]]+$/, '').replace(/\.git$/, '')}`;

  // 版本号、小数、网址和文件名里的点不是句号，先换掉再判断；长度不变，位置还对得上
  const flat = (s) => s.replace(/(?<=[\p{L}\d])\.(?=[\p{L}\d])/gu, '_');

  /** text 是不含参考文献的正文，links 是页面里的链接。返回 { code: 网址, data: 网址或 true, where: { github, dataset } }，where 是提到它们的那句话 */
  PT.findOpen = ({ text: raw = '', links = [] }) => {
    // 行尾断开的网址和单词先接上
    const text = raw.replace(/(https?:\/\/)\s+/g, '$1').replace(/((?:github|gitlab|gitee)\.com\/|huggingface\.co\/(?:datasets\/)?)\s+/gi, '$1').replace(/(\p{Ll})- (?=\p{Ll})/gu, '$1')
      // 仓库名最后几个字母被挤到下一行：“…/scratc h.”
      .replace(/(\b(?:github|gitlab|gitee)\.com\/[\w.-]+\/[\w-]{3,})\s(?!(?:it|is|in|on|at|as|an|or|by|to|we|and|for|the|see|too|via|all|now|url)\b)([a-z]{1,3})(?=[.,;)。])/gi, '$1$2');
    const spots = (re) => {
      const out = [];
      for (const m of text.matchAll(re)) out.push({ url: tidy(m[0]), at: m.index, end: m.index + m[0].length });
      for (const link of links) {
        re.lastIndex = 0;
        const m = re.exec(link);
        re.lastIndex = 0;
        if (!m) continue;
        const url = tidy(m[0]);
        // 网址在行尾断开时正文里只有前一半，以链接为准
        const cut = out.find((o) => url.startsWith(o.url));
        if (cut) cut.url = url;
        else {
          const at = text.search(new RegExp([...url.slice(8, 40)].map((ch) => ch.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('\\s*')));
          out.push({ url, at, end: at < 0 ? -1 : at + url.length });
        }
      }
      return out;
    };
    // 正文只写“代码见此链接”，网址藏在超链接里：取第一个代码仓库
    const hint = text.match(/\bcode\b[^.]{0,60}\b(provided|available|released|open[- ]?sourced?|found)\b[^.]{0,30}\b(link|here|repository|url|this)\b|(代码|源码)[^。]{0,20}(此处|这里|链接)/i);
    const score = ({ at, end }, i) => {
      if (at < 0) return hint && i === 0 ? 3 : 0;
      const before = flat(text.slice(Math.max(0, at - 220), at));
      const after = flat(text.slice(end, end + 100));
      if (RIGHT.test(before) && !/\b(based|built) (up)?on\b[^.]*$/i.test(before)) return 6 + (at < 6000 ? 1 : 0);
      return (OURS.test(before) || OURS.test(after) ? 3 : 0) - (THEIRS.test(before) ? 5 : 0) + (at < 6000 ? 2 : 0) + (SAID.test(text) ? 1 : 0);
    };
    const best = (list, floor) => list.map((s, i) => ({ ...s, score: score(s, i) })).filter((s) => s.score >= floor).sort((a, b) => b.score - a.score || a.at - b.at)[0];

    /** 网址所在的那句话；网址藏在超链接里时就是说到代码的那句 */
    const quote = (spot) => {
      if (!spot) return '';
      if (spot.at < 0) return hint ? hint[0] : '';
      const before = text.slice(Math.max(0, spot.at - 160), spot.at);
      const cut = Math.max(before.lastIndexOf('. '), before.lastIndexOf('。'), before.lastIndexOf('\n'));
      return (before.slice(cut + 1) + text.slice(spot.at, spot.end)).trim();
    };

    const code = best(spots(CODE).filter((s) => !/github\.com\/(features|about|topics|orgs|sponsors)\//i.test(s.url)), 2);
    const near = (s) => {
      if (s.at < 0) return false;
      const around = text.slice(Math.max(0, s.at - 260), s.end + 60);
      return /\b(data ?sets?|data|benchmarks?|corpus|traces)\b|数据/i.test(around) && !THEIRS.test(text.slice(Math.max(0, s.at - 120), s.at));
    };
    const hosted = spots(DATA).find(near);
    const lines = text.split(/(?<=[.。])\s/);
    const said = lines.filter((s) => {
      const t = flat(s);
      return NEW_DATA.test(t) || ((OUR_DATA.test(t) || DATA_HERE.test(t)) && !ON_REQUEST.test(t));
    });
    // 说到数据集的那句话里写着仓库地址，就用它
    const inRepo = said.flatMap((s) => [...s.matchAll(CODE)]).map((m) => tidy(m[0]))[0] || '';
    const claim = said[0] || (text.match(RELEASED) || text.match(PROPOSED))?.[0] || '';
    // 标签是从译文里认出来的，或者以前的规则认的：原文里没有完全对上的句子，就退一步找说到数据、代码在哪的那句
    const nearest = (what) => lines.find((s) => s.length < 600 && new RegExp(`\\b(${what})\\b[^.]{0,120}\\b(available|released|provided|shared|downloaded|open[- ]?sourced?)\\b`, 'i').test(flat(s)))?.trim().slice(0, 300) || '';
    return {
      code: code?.url || '', data: hosted?.url || inRepo || Boolean(claim),
      where: { github: quote(code) || nearest('code|implementation|software|artifacts?'), dataset: (hosted ? quote(hosted) : claim.trim().slice(0, 300)) || nearest('data|data ?sets?|benchmarks?|traces') },
    };
  };
})();
