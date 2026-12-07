// 一行放不下时从哪里截：英文等按完整的词、中日文按字，末尾加「…」。一个词就放不下时只剩「…」。
const CJK = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\u3000-\\u303f\\uff00-\\uffef";
const TOKEN = new RegExp(`[${CJK}]\\p{M}*|[^\\s${CJK}]+|\\s+`, "gu");

/** measure(文字) 返回宽度；放得下原样返回 */
export function cutWords(text, width, measure) {
  const line = text.replace(/\s+/g, " ").trim();
  if (measure(line) <= width) return text;
  const tokens = line.match(TOKEN) || [];
  let lo = 0;
  let hi = tokens.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (measure(`${tokens.slice(0, mid).join("").trimEnd()}…`) <= width) lo = mid;
    else hi = mid - 1;
  }
  return `${tokens.slice(0, lo).join("").trimEnd()}…`;
}

/** 路径分成前后两截：末两段留在后一截，省略落在中间 */
export function splitPath(text) {
  const at = [...text.matchAll(/[\\/]/g)].map((m) => m.index).filter((i) => i > 0 && i < text.length - 1);
  if (at.length < 2) return [text, ""];
  const i = at[at.length - 2];
  return [text.slice(0, i), text.slice(i)];
}
