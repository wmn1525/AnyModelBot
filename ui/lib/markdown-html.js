// 内嵌 HTML 的白名单与取词（lib/markdown.js 用）：只认这里列出的标签，翻译成和 Markdown 一样的 AST；其余的标签照文字显示。
// 不保留任何属性，需要的几个（href、src、align、colspan……）由调用方逐个取、逐个检查。

/** 成块的标签 → 怎么处理 */
export const BLOCK_TAGS = {
  details: "details", table: "table", blockquote: "quote", pre: "pre", hr: "hr", ul: "list", ol: "list",
  h1: "heading", h2: "heading", h3: "heading", h4: "heading", h5: "heading", h6: "heading",
  div: "box", p: "box", center: "box", section: "box", article: "box", header: "box", footer: "box", main: "box", aside: "box", figure: "box", figcaption: "box",
};
/** 行内标签 → AST 的种类（b / i / s / mark / code）或要画的元素 */
export const INLINE_TAGS = {
  b: "b", strong: "b", i: "i", em: "i", cite: "i", dfn: "i", var: "i", s: "s", strike: "s", del: "s", mark: "mark", code: "code", tt: "code", samp: "code",
  sub: "sub", sup: "sup", kbd: "kbd", u: "u", ins: "u", small: "small", q: "q",
};
/** 去掉标签、留下内容 */
export const UNWRAP_TAGS = new Set(["span", "font", "big", "center", "abbr", "bdi", "picture", "p", "div", "time", "label"]);
/** 没有内容、也不需要画的 */
export const VOID_TAGS = new Set(["wbr", "source"]);

const TAG = /<(\/?)([a-z][a-z0-9]*)((?:\s+[a-z_:@][\w:.-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>`=]+))?)*)\s*(\/?)>/iy;

/** s[i] 处的标签 → { name, attrs, close, self, end }，不是标签时 null */
export function htmlTag(s, i) {
  TAG.lastIndex = i;
  const m = TAG.exec(s);
  return m ? { close: !!m[1], name: m[2].toLowerCase(), attrs: m[3] || "", self: !!m[4], end: i + m[0].length } : null;
}

/** 从 from 起找和 <name> 配对的结束标签（数嵌套，跳过行内代码和代码块）→ { from, end }，没有时 null */
export function matchingClose(s, from, name) {
  let depth = 1;
  const re = new RegExp(`(\`+)|<(/?)${name}(?=[\\s/>])[^<>]*>`, "gi");
  re.lastIndex = from;
  for (let m; (m = re.exec(s)); ) {
    if (m[1]) {
      const end = s.indexOf(m[1], re.lastIndex);
      if (end > -1) re.lastIndex = end + m[1].length;
      continue;
    }
    if (!m[2]) depth += /\/>$/.test(m[0]) ? 0 : 1;
    else if (--depth === 0) return { from: m.index, end: re.lastIndex };
  }
  return null;
}

/** 一个属性的值（还原实体），没有时 "" */
export function htmlAttr(attrs, name) {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'<>]+))`, "i").exec(attrs);
  return m ? (m[1] ?? m[2] ?? m[3]).replace(/&(?:#\d+|#x[\da-f]+|\w+);/gi, (e) => decodeEntity(e, 0)?.text ?? e) : "";
}

const ENTITIES = {
  nbsp: "\u00a0", ensp: "\u2002", emsp: "\u2003", thinsp: "\u2009", zwnj: "\u200c", zwj: "\u200d", shy: "\u00ad",
  lt: "<", gt: ">", amp: "&", quot: "\"", apos: "'", copy: "©", reg: "®", trade: "™", hellip: "…", mdash: "—", ndash: "–", middot: "·", bull: "•",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»", times: "×", divide: "÷", plusmn: "±", deg: "°", micro: "µ", para: "¶", sect: "§",
  euro: "€", pound: "£", yen: "¥", cent: "¢", frac12: "½", frac14: "¼", frac34: "¾", sup1: "¹", sup2: "²", sup3: "³",
  larr: "←", uarr: "↑", rarr: "→", darr: "↓", harr: "↔", lArr: "⇐", rArr: "⇒", hArr: "⇔", le: "≤", ge: "≥", ne: "≠", asymp: "≈", equiv: "≡", sim: "∼",
  infin: "∞", sum: "∑", prod: "∏", radic: "√", int: "∫", part: "∂", nabla: "∇", forall: "∀", exist: "∃", empty: "∅", isin: "∈", notin: "∉", cap: "∩", cup: "∪",
  sub: "⊂", sube: "⊆", and: "∧", or: "∨", not: "¬", perp: "⊥", ang: "∠", minus: "−", prime: "′", check: "✓", hearts: "♥", star: "☆",
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", theta: "θ", lambda: "λ", mu: "μ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", omega: "ω",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Pi: "Π", Sigma: "Σ", Phi: "Φ", Psi: "Ψ", Omega: "Ω",
};

/** s[i] 处的实体 → { text, length }，不认识时 null（照文字显示） */
export function decodeEntity(s, i) {
  const m = /^&(?:#(\d{1,7})|#x([\da-f]{1,6})|([A-Za-z][A-Za-z\d]{1,7}));/i.exec(s.slice(i, i + 12));
  if (!m) return null;
  if (m[3]) return Object.hasOwn(ENTITIES, m[3]) ? { text: ENTITIES[m[3]], length: m[0].length } : null;
  const code = m[1] ? Number(m[1]) : parseInt(m[2], 16);
  const ok = code >= 0x20 && code <= 0x10ffff && !(code >= 0x7f && code < 0xa0) && !(code >= 0xd800 && code <= 0xdfff);
  return ok ? { text: String.fromCodePoint(code), length: m[0].length } : null;
}
