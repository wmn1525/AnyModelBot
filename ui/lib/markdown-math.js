// 在文字里认公式：`$…$`、`$$…$$`、`\(…\)`、`\[…\]`、`\begin{align}…\end{align}`。只认位置和内容，不排版（排版在 lib/math.js）。
// 难的是 `$`：价格（$5 到 $10）、环境变量（$PATH:$HOME）不能当成公式。规则沿用 Pandoc（开头的 $ 后面、结尾的 $ 前面不留空格，
// 结尾的 $ 后面不是数字），再按内容排除读起来是一句话的。

const ENVS = "equation|align|aligned|alignat|alignedat|gather|gathered|multline|eqnarray|split|cases|rcases|dcases|matrix|pmatrix|bmatrix|Bmatrix|vmatrix|Vmatrix|smallmatrix|array|CD|subequations|math|displaymath";
const ENV = new RegExp(`\\\\begin\\{(${ENVS})(\\*?)\\}`, "y");
const CJK = /[぀-ヿ㐀-鿿가-힯]/; // i18n-ignore
const CJK_PUNCT = /[、。！，：；？]/; // i18n-ignore
/** 公式结尾后面允许跟着的一个标点（「$$…$$。」），归到公式里 */
const TAIL = /^[.,;:。，；：]$/; // i18n-ignore
const OPERATOR = /[\\^_=+*/<>{}|\-∀-⋿±×÷Α-ω]/;

/** 从 from 起找没有被反斜杠转义的 mark（"$$"、"\\]"、"\\)"），没有时 -1 */
function closeAt(s, from, mark) {
  for (let j = from; j < s.length; j++) {
    if (s.startsWith(mark, j)) return j;
    if (s[j] === "\\") j++;
  }
  return -1;
}

/** `$…$` 里的内容像不像公式 */
function mathish(tex) {
  if (tex.includes("`") || /https?:\/\//i.test(tex)) return false;
  if (tex.includes("\n") && !/[\\^_{}=]/.test(tex)) return false;
  const command = tex.includes("\\");
  const bare = tex.replace(/\\(?:text|textbf|textit|mathrm|mbox|operatorname)\*?\s*\{[^{}]*\}/g, "");
  if (!command && CJK_PUNCT.test(bare)) return false;
  if (CJK.test(bare) && ((!command && /^\d/.test(bare)) || !OPERATOR.test(bare))) return false;
  if (!/[\\^_={}]/.test(tex)) {
    // 「$5 million or 10$」「$20/month 或 200$」，以及一句英文
    if (/^\d/.test(tex) && /[A-Za-z]{3,}/.test(tex)) return false;
    if ((tex.match(/(?:^|\s)[A-Za-z]{3,}(?=\s|$)/g) || []).length >= 3) return false;
  }
  return true;
}

/** `\[…\]`、`\(…\)` 也可能只是转义过的括号（`\[1\]`、`\(可选\)`） */
function bracketMath(tex) {
  if (!tex || /^[\d\s,，–-]+$/.test(tex)) return false; // i18n-ignore
  const bare = tex.replace(/\\(?:text|mathrm|mbox)\s*\{[^{}]*\}/g, "");
  return !CJK.test(bare) || OPERATOR.test(bare);
}

/** s[i] 处的 `\begin{env}` 到配对的 `\end{env}`；end = -1 表示还没写完 */
function envAt(s, i) {
  ENV.lastIndex = i;
  const m = ENV.exec(s);
  if (!m) return null;
  const open = `\\begin{${m[1]}${m[2]}}`;
  const close = `\\end{${m[1]}${m[2]}}`;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s.startsWith(open, j)) depth++;
    else if (s.startsWith(close, j) && --depth === 0) return { tex: s.slice(i, j + close.length), end: j + close.length };
  }
  return { tex: s.slice(i), end: -1 };
}

/** s[i] 处的一个公式 → { tex, display, end }，不是公式时 null。s 是一段文字（不跨空行） */
export function matchMath(s, i) {
  if (s[i] === "$") {
    if (s[i + 1] === "$") {
      const end = closeAt(s, i + 2, "$$");
      const tex = end < 0 ? "" : s.slice(i + 2, end).trim();
      return tex ? { tex, display: true, end: end + 2 } : null;
    }
    if (s[i + 1] === "`") {
      const end = s.indexOf("`$", i + 2);
      return end > i + 2 ? { tex: s.slice(i + 2, end).trim(), display: false, end: end + 2 } : null;
    }
    if (i + 1 >= s.length || /\s/.test(s[i + 1]) || (i > 0 && /[A-Za-z0-9$\\]/.test(s[i - 1]))) return null;
    let j = i + 1;
    while (j < s.length && s[j] !== "$") j += s[j] === "\\" ? 2 : 1;
    if (j >= s.length || /\s/.test(s[j - 1]) || s[j + 1] === "$" || /\d/.test(s[j + 1] || "")) return null;
    // 后面紧跟字母：只放行序数和复数（the $n$th、$x$s）
    if (/[A-Za-z]/.test(s[j + 1] || "") && !/^(?:th|st|nd|rd|s|es)(?![A-Za-z])/.test(s.slice(j + 1, j + 5))) return null;
    const tex = s.slice(i + 1, j);
    return mathish(tex) ? { tex, display: false, end: j + 1 } : null;
  }
  if (s[i] !== "\\") return null;
  const next = s[i + 1];
  if (next === "(" || next === "[") {
    const end = closeAt(s, i + 2, next === "(" ? "\\)" : "\\]");
    const tex = end < 0 ? "" : s.slice(i + 2, end).trim();
    if (!bracketMath(tex)) return null;
    if (next === "(") return i > 0 && /[A-Za-z0-9]/.test(s[i - 1]) && !OPERATOR.test(tex) ? null : { tex, display: false, end: end + 2 };
    // 行中间的 \[…\]：没有运算符的单词是转义过的方括号，后面跟 ( 的是转义过的链接
    return OPERATOR.test(tex) && s[end + 2] !== "(" ? { tex, display: true, end: end + 2 } : null;
  }
  const env = next === "b" ? envAt(s, i) : null;
  return env && env.end > 0 ? { tex: env.tex, display: true, end: env.end } : null;
}

/** 空行后面的这一行还像公式的一部分 */
const texLine = (l) => /[\\^_=&]|\$\$/.test(l);

/**
 * lines[i] 起的一整块公式 → { tex, next, open?, rest? }：next 是公式后面的行号；open 还没写完（流式）；
 * rest 是结束标记后面同一行剩下的文字（由调用方接着解析 lines[next]）。不是公式时 null。
 */
export function mathBlockAt(lines, i) {
  const m = /^\s{0,3}(\$\$|\\\[|\\begin\{)(.*)$/.exec(lines[i]);
  if (!m) return null;
  if (m[1] === "\\begin{") {
    const text = lines.slice(i, i + 400).join("\n");
    const env = envAt(text, text.indexOf("\\begin{"));
    if (!env) return null;
    if (env.end < 0) return { tex: env.tex.trim(), open: true, next: lines.length };
    const used = text.slice(0, env.end).split("\n").length;
    const rest = text.slice(env.end).split("\n")[0].trim();
    return TAIL.test(rest) || !rest ? { tex: env.tex + rest, next: i + used } : { tex: env.tex, next: i + used - 1, rest };
  }
  const mark = m[1] === "$$" ? "$$" : "\\]";
  const first = m[2];
  const at = closeAt(first, 0, mark);
  if (at >= 0) {
    // 写在一行里：后面还有文字的当作段落里的公式
    const tex = first.slice(0, at).trim();
    const rest = first.slice(at + 2).trim();
    if (!tex || (rest && !TAIL.test(rest)) || (mark === "\\]" && !bracketMath(tex))) return null;
    return { tex: tex + rest, next: i + 1 };
  }
  const body = first.trim() ? [first] : [];
  for (let j = i + 1; j < lines.length; j++) {
    const l = lines[j];
    const p = closeAt(l, 0, mark);
    if (p >= 0) {
      if (l.slice(0, p).trim()) body.push(l.slice(0, p));
      const tex = body.join("\n").trim();
      const rest = l.slice(p + 2).trim();
      if (!tex) return null;
      return TAIL.test(rest) || !rest ? { tex: tex + rest, next: j + 1 } : { tex, next: j, rest };
    }
    if (l.trim()) body.push(l);
    else {
      // 公式里偶尔有空行：下一行还像公式才接着找
      const n = lines.slice(j + 1).find((x) => x.trim());
      if (n === undefined) break;
      if (!texLine(n)) return null;
    }
  }
  const tex = body.join("\n").trim();
  // 到头都没有结束标记：正在输出的公式
  return first.trim() && !OPERATOR.test(tex) ? null : { tex, open: true, next: lines.length };
}

/** 一行文字里打开了、但这一行还没结束的整块公式（「公式为：$$」）的结束标记；没有时 "" */
export function openMath(line) {
  for (let j = 0; j < line.length; j++) {
    const at = line.startsWith("$$", j) ? "$$" : line.startsWith("\\[", j) ? "\\]" : "";
    if (at) {
      const end = closeAt(line, j + 2, at);
      if (end < 0) return at;
      j = end + 1;
    } else if (line[j] === "\\") j++;
    else if (line[j] === "`") {
      const run = /^`+/.exec(line.slice(j))[0];
      const end = line.indexOf(run, j + run.length);
      if (end > -1) j = end + run.length - 1;
    }
  }
  return "";
}
