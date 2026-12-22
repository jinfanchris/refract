// 按来源的匹配规则。每个来源（或它的模板）自己知道：封面有几页、作者写在哪、哪些是版权声明和页脚，不用翻译。
// 先看网址；同一套模板也会出现在别处（arXiv 上有很多 ACM、IEEE 模板的论文，或者下载到本机的文件），所以再看首页上的标志。
// 没有对上任何来源的，只用最下面 COMMON 里的规则。
(() => {
  const PT = (globalThis.PT ||= {});

  /**
   * url    网址符合就算
   * mark   首页文字里有这个标志也算
   * cover  正文前面的封面有几页（要有 mark 才算，有的链接直接给没有封面的版本）
   * skip   这些段落保留原文：版权、会议信息、引用格式、分类号……
   * stop   从这个标题起后面都不翻译
   */
  const SOURCES = {
    usenix: {
      url: /\busenix\.org\//i,
      mark: /This paper is included in the\s+Proceedings of the\s[\s\S]{0,160}?(USENIX|Symposium|Conference)/i,
      cover: 1,
      skip: [/^(\d+\s+)?USENIX Association\b/i, /^(\d+(st|nd|rd|th)|20\d\d) USENIX (Symposium|Annual|Security|Conference|Workshop)\b.{0,80}$/i],
    },
    acm: {
      url: /\bdl\.acm\.org\//i,
      mark: /Permission to make digital or hard copies|ACM Reference Format|ACM ISBN \d/i,
      skip: [/^Permission to make digital or hard copies/i, /^(ACM )?Reference Format\s*:/i, /^CCS Concepts\b/i, /^(\W*\w+ ['’]\d\d, .{0,80})?©\s*(20|19)\d\d\b/, /^ACM (ISBN|ISSN)\b/i, /^Publication rights licensed to/i, /^This work is licensed under a Creative Commons/i, /^[A-Z][\w+-]* ?['’]\d\d, .{3,80}, \d{4}, [^.]{3,60}$/],
    },
    ieee: {
      url: /\bieeexplore\.ieee\.org\//i,
      mark: /Authorized licensed use limited to|\/\d\d\/\$\d+\.\d\d\s*©|©\s*\d{4}\s*IEEE\b|\bManuscript (received|submitted|created)\b|submitted to the IEEE for possible publication/i,
      skip: [/Authorized licensed use limited to/i, /\/\d\d\/\$\d+\.\d\d\s*©/, /©\s*\d{4}\s*IEEE\b/, /^\W*Manuscript (received|submitted|created)\b/i, /^Digital Object Identifier\b/i, /^Personal use (of this material )?is permitted/i, /submitted to the IEEE for possible publication/i,
        /^[^.]{4,90}(\((Student |Graduate Student |Senior |Life )*(Member|Fellow), IEEE\)\s*)?(received|is currently pursuing|is currently working toward)\b[^.]{0,30}\b(B\.?|M\.?|Ph\.?|bachelor|master|doctor)/i], // 最后的作者简介
    },
    pmlr: {
      url: /\bproceedings\.mlr\.press\//i,
      mark: /\bPMLR \d+\b|International Conference on (Machine Learning|Artificial Intelligence and Statistics)/,
      skip: [/^Proceedings of the \d+\b.{0,20}International Conference on\b/i, /\bPMLR \d+, (19|20)\d\d\b/],
    },
    acl: {
      url: /\baclanthology\.org\//i,
      mark: /©\s*\d{4} Association for Computational Linguistics/i,
      skip: [/^(Proceedings of the|Findings of the Association)\b.{0,260}\b(pages? \d|©)/i, /©\s*\d{4} Association for Computational Linguistics/i],
    },
    neurips: {
      url: /\b(proceedings\.neurips\.cc|papers\.nips\.cc)\//i,
      mark: /\bConference on Neural Information Processing Systems\b/i,
      skip: [/^\d+(st|nd|rd|th)\b.{0,12}Conference on Neural Information Processing Systems\b/i, /^Submitted to \d+/i],
      stop: /^(\W|\d)*NeurIPS (Paper |Reproducibility )?Checklist\b/i,
    },
    cvf: {
      url: /\bopenaccess\.thecvf\.com\//i,
      mark: /Open Access version, provided by the Computer Vision Foundation/i,
      skip: [/Open Access version, provided by the Computer Vision Foundation/i, /^Except for this watermark/i, /^the final published version of the proceedings/i],
    },
    arxiv: {
      url: /\b(arxiv|ar5iv|alphaxiv)(\.labs)?\.(org|arxiv\.org)\//i,
      skip: [/^arXiv:\S+\s/i, /^Preprint\b.{0,60}$/i, /^(Work|Paper) in progress\.?$/i, /^(Under review|Published|Accepted)( as a (conference|workshop) paper)? (at|by|to|in)\b.{0,60}$/i, /^Under review\.?$/i, /hereby grants permission to reproduce the tables and figures/i],
    },
  };

  // 首页底部的小字：共同一作、通讯作者、邮箱、一串单位。各家都差不多
  const COMMON = [/^\W*(\d\W*)?(Equal (contribution|advising|supervision)|(Co-)?Corresponding authors?\b|Correspondence to\b|These authors contributed|(Both|All) authors contributed|(The )?(first|two) authors? contributed|(This )?work (was )?(done|performed|conducted) (while|when|during|at|as)\b)/i, /[\w.}{,-]+@[\w-]+(\.[\w-]+)+/];
  const PLACE = /\b(Universit\w+|Institut\w*|Laborator\w+|Labs?|College|School|Department|Academy|Research|Center|Centre|Corporation|Inc|Ltd|Group|Technolog\w+)\b/gi;

  /** text 是首页（有封面时包括封面和下一页）的文字。返回这篇论文该用的规则 */
  PT.sourceOf = (url, text = '', pages = 1) => {
    const hits = Object.entries(SOURCES).filter(([, s]) => s.url.test(url) || s.mark?.test(text));
    const covers = hits.map(([, s]) => (s.cover && s.mark.test(text) ? s.cover : 0));
    const front = Math.min(Math.max(0, ...covers), pages - 1);
    const skip = hits.flatMap(([, s]) => s.skip);
    const stops = hits.map(([, s]) => s.stop).filter(Boolean);
    return {
      names: hits.map(([name]) => name),
      front,
      /** 这一段保留原文。small 表示它是首页上比正文小的字 */
      drop: (t, small = false) => {
        const s = t.replace(/<\/?[xg]\d+\/?>/g, ' ').replace(/\s+/g, ' ').trim();
        return skip.some((re) => re.test(s)) || (small && (COMMON.some((re) => re.test(s)) || ((s.match(PLACE) || []).length >= 2 && !/[.;:]\s*$/.test(s) && !/\b(we|our|this|is|are|was|were)\b/i.test(s))));
      },
      ends: (t) => stops.some((re) => re.test(t)),
      people: (cover) => (hits.some(([name]) => name === 'usenix') && front ? coverNames(cover) : []),
    };
  };

  const ORG = /\b(Universit\w*|Institut\w*|Lab\w*|College|School|Department|Academy|Research\w*|Cent(er|re)|Corp\w*|Inc|Ltd|LLC|Group|Technolog\w*|Science\w*|Company|Networks?|Systems|Foundation|Hospital|National|State|Tech|Cloud)\b/i;
  /** USENIX 封面上的作者：“甲, 某大学; 乙 and 丙, 某公司” → 名单 */
  function coverNames(text) {
    const out = [];
    for (const group of text.split(/\s*;\s*/)) {
      const bits = group.replace(/\s+/g, ' ').trim().split(/,\s*(?:and\s+)?|\s+and\s+/).filter(Boolean);
      for (const b of bits.slice(0, -1)) { // 最后一项一定是单位
        if (ORG.test(b) || !/^\p{Lu}[\p{L}.'’-]*(\s+[\p{L}.'’-]+){1,4}$/u.test(b)) break;
        out.push(b);
      }
    }
    return [...new Set(out)];
  }
})();
