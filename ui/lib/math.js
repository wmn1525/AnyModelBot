// 公式排版：用到时才加载 ui/vendor/katex（scripts/vendor-markdown.mjs），一次加载、之后同步排版，流式输出时不闪。
// KaTeX 直接建 DOM（katex.render），不经过 HTML 字符串；trust: false，\href、\includegraphics、\htmlClass 这类命令一律不执行。
// 排不出来的（写错、用了不支持的命令、太长）返回 false，调用方显示原文。

let katex = null;
let loading = null;

/** 一条公式最多这么长，再长显示原文 */
const MAX_TEX = 20_000;
/** 常见宏包里的写法（physics、bbm、amsmath 的旧环境名），KaTeX 没有内置 */
const MACROS = {
  "\\abs": "\\left\\lvert #1\\right\\rvert", "\\norm": "\\left\\lVert #1\\right\\rVert", "\\dd": "\\mathrm{d}",
  "\\dv": "\\frac{\\mathrm{d} #1}{\\mathrm{d} #2}", "\\pdv": "\\frac{\\partial #1}{\\partial #2}",
  "\\mathbbm": "\\mathbb{#1}", "\\textsc": "\\text{#1}", "\\degree": "^{\\circ}", "\\celsius": "{}^{\\circ}\\mathrm{C}",
};

const vendor = (file) => new URL(`../vendor/katex/${file}`, import.meta.url).href;

function loadStyle() {
  const href = vendor("katex.css");
  if (document.querySelector(`link[href="${href}"]`)) return Promise.resolve();
  return new Promise((done) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = link.onerror = () => done();
    document.head.append(link);
  });
}

export const mathReady = () => !!katex;

/** 加载一次；失败时下次再试 */
export function loadMath() {
  loading ||= Promise.all([import(vendor("katex.mjs")), import(vendor("contrib/mhchem.mjs")), loadStyle()])
    .then(([m]) => {
      katex = m.default;
      document.addEventListener("copy", onCopy);
    })
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

/** KaTeX 不认识、但意思等价的写法 */
export function normalizeTex(tex) {
  return String(tex)
    .replace(/\\label\s*\{[^{}]*\}/g, "")
    .replace(/\\require\s*\{[^{}]*\}/g, "")
    .replace(/\\(begin|end)\s*\{(?:subequations|displaymath|math)\*?\}/g, "")
    .replace(/\\begin\{eqnarray(\*?)\}([\s\S]*?)\\end\{eqnarray\1\}/g, (_, star, body) => `\\begin{align${star}}${body.replace(/&\s*([^&\\]{1,3}|\\[a-zA-Z]+)\s*&\s*/g, "&$1 ")}\\end{align${star}}`)
    .replace(/\\(begin|end)\{multline(\*?)\}/g, "\\$1{gather$2}")
    // 自动编号会在整个对话里一直累加，对不上正文：不编号（自己写的 \\tag 照常显示）
    .replace(/\\(begin|end)\{(equation|align|gather|alignat)\}/g, "\\$1{$2*}")
    .trim();
}

/** 排到 el 里；没加载好、排不出来时返回 false（el 的内容不变） */
export function renderMath(el, tex, display) {
  if (!katex || !el || tex.length > MAX_TEX) return false;
  const box = document.createElement("span");
  try {
    katex.render(normalizeTex(tex), box, { displayMode: !!display, throwOnError: true, strict: false, trust: false, maxSize: 20, maxExpand: 500, macros: { ...MACROS } });
  } catch {
    return false;
  }
  el.replaceChildren(...box.childNodes);
  return true;
}

// —— 复制：选中的公式按 LaTeX 源码进剪贴板（排版出来的 DOM 里有三份文字，直接复制是乱的） ——

const texOf = (el) => el.querySelector("annotation")?.textContent || "";

function onCopy(e) {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !e.clipboardData || e.defaultPrevented) return;
  const range = sel.getRangeAt(0).cloneRange();
  const within = (n) => (n.nodeType === 1 ? n : n.parentElement)?.closest(".katex");
  const first = within(range.startContainer);
  const last = within(range.endContainer);
  // 只选了公式的一部分：按整个公式算
  if (first) range.setStartBefore(first);
  if (last) range.setEndAfter(last);
  const frag = range.cloneContents();
  const list = frag.querySelectorAll(".katex");
  if (!list.length) return;
  for (const k of list) {
    const block = k.closest(".katex-display");
    const tex = texOf(k);
    (block || k).replaceWith(block ? `$$${tex}$$` : `$${tex}$`);
  }
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;translate:-200vw 0;white-space:pre-wrap";
  box.append(frag);
  for (const x of box.querySelectorAll("button")) x.remove();
  document.body.append(box);
  e.clipboardData.setData("text/plain", box.innerText);
  e.clipboardData.setData("text/html", box.innerHTML);
  box.remove();
  e.preventDefault();
}
