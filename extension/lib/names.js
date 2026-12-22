// 认标签的名字：SIGIR、SIGIR'23、SIGIR 2023、sigir-23 说的是同一个会议。后台和页面共用。
(() => {
  const PT = (globalThis.PT ||= {});
  const fold = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  /** 只留字母、数字和 * +（CORE A*） */
  PT.squash = (s) => fold(s).replace(/[^\p{L}\d*+]+/gu, '');

  /** 拆成名字和两位年份 */
  PT.readLabel = (s) => {
    const m = fold(s).trim().match(/^(.*[\p{L}*+&)])[\s'’‘`´_-]*((?:19|20)?\d\d)$/u);
    return m ? { base: PT.squash(m[1]), year: m[2].slice(-2) } : { base: PT.squash(s), year: '' };
  };
  /** 名字相同，并且年份一致或有一边没写年份 */
  PT.sameLabel = (a, b) => {
    const [x, y] = [PT.readLabel(a), PT.readLabel(b)];
    return Boolean(x.base) && x.base === y.base && (!x.year || !y.year || x.year === y.year);
  };

  /** 搜索框里的字能不能对上某个标签：不计较大小写、空格、引号，2023 和 23 一样 */
  const plain = (s) => PT.squash(String(s).replace(/(?:19|20)(\d\d)(?!\d)/g, '$1'));
  PT.searchLabel = (query, texts) => {
    const q = plain(query);
    return q.length > 1 && texts.some((t) => plain(t).includes(q));
  };

  /** 标签的各种叫法，例如 KDD 也叫 SIGKDD */
  const callings = (def, item) => [def.name, ...(def.also || [])].map((n) => `${n}${item?.text || ''}`);
  PT.labelNames = callings;

  /** 这篇论文算不算有标签 def：贴着它，或者贴着叫法相同的另一个标签 */
  PT.hasLabel = (p, def, labels) => (p.labels || []).some((x) => {
    if (x.id === def.id) return true;
    const other = labels.find((l) => l.id === x.id);
    return Boolean(other) && callings(other, x).some((n) => PT.sameLabel(def.name, n));
  });
})();
