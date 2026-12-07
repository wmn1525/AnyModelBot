import { localFilePath } from "./resource-preview.js";
import { matchMath, mathBlockAt, openMath } from "./markdown-math.js";
import { decodeEntity, htmlAttr, htmlTag, matchingClose, BLOCK_TAGS, INLINE_TAGS, UNWRAP_TAGS, VOID_TAGS } from "./markdown-html.js";

// 助手消息的 Markdown → 纯数据 AST（不产出 HTML 字符串）。
// 渲染层用 h() 把 AST 变成节点，文本永远是文本节点，所以不需要另做 HTML 清洗；内嵌 HTML 也只是把白名单里的标签翻译成同样的 AST，
// 属性只认链接、图片地址、对齐、合并单元格这几样。唯一会进入属性的是链接地址，只放行 http(s): 与 mailto:（safeHref）。
// 块：段落（软换行保留）、# 标题（一到六级）、=== 标题、``` 代码块（流式中未闭合也按代码块显示）、- / 1. 列表（可嵌套，里面可以有代码块、表格、
// 公式、多个段落；- [ ] / - [x] 任务列表）、> 引用、> [!NOTE] 提示块、GFM 表格、分隔线、公式（lib/markdown-math.js）、脚注、
// <details>、对齐的 <div> / <p>、<table>（lib/markdown-html.js）。整篇文档（doc）另外认文件头、--- 标题和缩进代码块：对话里它们多半不是这个意思。
// 行内：`code`、**粗**、*斜*、***粗斜***、~~删~~、==标记==、公式、[文字](链接)、[文字][引用]、[^脚注]、![说明](图片地址 "标题")、<链接>、裸链接与邮箱、
// <br> <sub> <sup> <kbd> <mark> <u> 等、HTML 实体、\ 转义（行尾的 \ 是换行）。
// 图片只记下地址，能不能加载、怎么加载由渲染层按地址决定（components/markdown.js 的 imageSource）。

const FENCE = /^( {0,3})(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:\s+(.*?))?\s*#*\s*$/;
const HR = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^ {0,3}>\s?/;
const LIST = /^( *)([-*+]|\d{1,9}[.)])( +)(.*)$/;
const TABLE_SEP = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const ALERT = /^\[!([A-Za-z]+)\][+-]?\s*(.*)$/;
/** 提示块：GitHub 的五种，和 Obsidian 常见的别名 */
const ALERTS = {
  note: "note", info: "note", todo: "note", abstract: "note", summary: "note", quote: "note", example: "note",
  tip: "tip", hint: "tip", success: "tip", check: "tip", done: "tip",
  important: "important", question: "important", help: "important", faq: "important",
  warning: "warning", attention: "warning",
  caution: "caution", danger: "caution", error: "caution", bug: "caution", failure: "caution", fail: "caution",
};
/** 引用、列表、HTML 嵌套的层数上限 */
const MAX_DEPTH = 10;

export function safeHref(url) {
  const u = String(url ?? "").trim().replace(/^<|>$/g, "");
  if (!u || /[\s\u0000-\u001f\u007f]/.test(u)) return null;
  return /^(https?:\/\/|mailto:)/i.test(u) ? u : null;
}

// —— 缩进（tab 按 4 列算，只展开行首的） ——

function untab(line) {
  if (!/^ *\t/.test(line)) return line;
  let col = 0;
  let i = 0;
  for (; i < line.length; i++) {
    if (line[i] === " ") col++;
    else if (line[i] === "\t") col += 4 - (col % 4);
    else break;
  }
  return " ".repeat(col) + line.slice(i);
}
const indentOf = (line) => /^ */.exec(untab(line))[0].length;
const outdent = (line, n) => {
  const u = untab(line);
  return u.slice(Math.min(n, indentOf(u)));
};
/** 这一行是不是关掉 ch × len 的代码块 */
const closesFence = (line, mark) => {
  const s = /^ {0,3}(`+|~+)\s*$/.exec(line);
  return !!s && s[1][0] === mark[0] && s[1].length >= mark.length;
};

// —— 上下文：选项、引用链接、脚注 ——

function context(opts) {
  const o = opts && typeof opts === "object" ? opts : { files: !!opts };
  return { files: !!o.files, doc: !!o.doc, lines: !!o.lines, html: 0, refs: new Map(), defs: new Map(), notes: [] };
}

/**
 * opts：true / { files } 认本地文件链接；doc 整篇文档（右侧预览）；lines 顶层标题带上所在行 line（1 起）。
 */
export function parseMarkdown(src, opts = false) {
  const cx = context(opts);
  let lines = String(src ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  if (cx.doc && lines[0].trim() === "---") {
    const end = lines.findIndex((l, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(l));
    if (end > 1 && lines.slice(1, end).some((l) => /^[\w-]+\s*:/.test(l))) {
      out.push({ t: "code", lang: "yaml", text: lines.slice(1, end).join("\n"), open: false });
      lines = lines.map((l, i) => (i <= end ? "" : l));
    }
  }
  collectDefs(lines, cx);
  out.push(...parseLines(lines, 0, cx));
  // 脚注：按正文里第一次引用的顺序编号；脚注里又引用的脚注接着排
  if (cx.notes.length) {
    const items = [];
    for (let k = 0; k < cx.notes.length; k++) items.push({ n: k + 1, c: parseLines(cx.defs.get(cx.notes[k]).slice(), 1, cx) });
    out.push({ t: "notes", items });
  }
  return out;
}

const refKey = (label) => label.trim().replace(/\s+/g, " ").toLowerCase();

/** 引用链接、脚注的定义：先收齐（正文可以先引用后定义），收到的行换成空行；没有被引用的定义原样留着，不丢内容 */
function collectDefs(lines, cx) {
  const found = [];
  let fence = "";
  for (let i = 0; i < lines.length; i++) {
    const f = FENCE.exec(lines[i].trimStart());
    if (fence) {
      if (closesFence(lines[i].trimStart(), fence)) fence = "";
      continue;
    }
    if (f) {
      fence = f[2];
      continue;
    }
    const note = /^ {0,3}\[\^([^\]\s]+)\]:\s*(.*)$/.exec(lines[i]);
    if (note) {
      const body = [note[2]];
      let end = i + 1;
      while (end < lines.length) {
        if (lines[end].trim() ? indentOf(lines[end]) >= 2 : indentOf(lines[end + 1] ?? "") >= 2 && lines[end + 1].trim()) body.push(outdent(lines[end], 4));
        else break;
        end++;
      }
      found.push({ note: true, key: note[1], raw: `[^${note[1]}]`, from: i, end, body });
      i = end - 1;
      continue;
    }
    const ref = /^ {0,3}\[([^\]^][^\]]*)\]:\s+(\S+)(?:\s+(?:"([^"]*)"|'([^']*)'|\(([^)]*)\)))?\s*$/.exec(lines[i]);
    if (ref) {
      const url = ref[2].replace(/^<(.*)>$/, "$1");
      if (safeHref(url) || /^data:image\//i.test(url) || (/[./]/.test(url) && localFilePath(url))) found.push({ key: refKey(ref[1]), raw: `[${ref[1]}]`, from: i, end: i + 1, url, title: ref[3] ?? ref[4] ?? ref[5] ?? "" });
    }
  }
  if (!found.length) return;
  const text = lines.join("\n").toLowerCase();
  for (const d of found) {
    const raw = d.raw.toLowerCase();
    if (text.split(raw).length < 3) continue; // 只出现在定义里
    const map = d.note ? cx.defs : cx.refs;
    if (!map.has(d.key)) map.set(d.key, d.note ? d.body : { url: d.url, title: d.title });
    for (let i = d.from; i < d.end; i++) lines[i] = "";
  }
}

// —— 块 ——

function isTableStart(line, next) {
  return line.includes("|") && next !== undefined && TABLE_SEP.test(next) && next.includes("-") && next.includes("|");
}

function startsBlock(lines, i, cx) {
  const line = untab(lines[i]);
  return FENCE.test(line) || (HEADING.test(line) && /^ {0,3}#{1,6}(\s|$)/.test(line)) || HR.test(line) || QUOTE.test(line) || LIST.test(line)
    || isTableStart(line, lines[i + 1]) || !!mathBlockAt(lines, i) || !!htmlBlockAt(lines, i, cx);
}

/** 一行表格拆成单元格。行内代码和公式里的竖线不算分隔（数量对不上表头时按 GFM 的规则重拆） */
function splitRow(line, want) {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const split = (keep) => {
    const cells = [];
    let cur = "";
    for (let i = 0; i < s.length; i++) {
      if (s[i] === "\\" && s[i + 1] === "|") {
        cur += "|";
        i++;
        continue;
      }
      if (keep && (s[i] === "`" || s[i] === "$" || s[i] === "\\")) {
        let end = -1;
        if (s[i] === "`") {
          const run = /^`+/.exec(s.slice(i))[0];
          const at = s.indexOf(run, i + run.length);
          if (at > -1) end = at + run.length;
        } else end = matchMath(s, i)?.end ?? -1;
        if (end > -1) {
          cur += s.slice(i, end).replace(/\\\|/g, "|");
          i = end - 1;
          continue;
        }
      }
      if (s[i] === "|") {
        cells.push(cur.trim());
        cur = "";
      } else cur += s[i];
    }
    cells.push(cur.trim());
    return cells;
  };
  const kept = split(true);
  if (!want || kept.length === want) return kept;
  const plain = split(false);
  return plain.length === want ? plain : kept;
}

function parseLines(lines, depth, cx) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = untab(lines[i]);
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence) {
      const body = [];
      const pad = fence[1].length;
      i++;
      let open = true;
      while (i < lines.length) {
        if (closesFence(lines[i], fence[2])) {
          open = false;
          i++;
          break;
        }
        body.push(pad ? outdent(lines[i], pad) : lines[i]);
        i++;
      }
      const lang = fence[3] || "";
      if (/^(math|katex)$/i.test(lang)) out.push({ t: "math", tex: body.join("\n").trim(), open });
      else out.push({ t: "code", lang, text: body.join("\n"), open });
      continue;
    }
    const math = mathBlockAt(lines, i);
    if (math) {
      out.push({ t: "math", tex: math.tex, open: !!math.open });
      if (math.rest) lines[math.next] = math.rest;
      i = math.next;
      continue;
    }
    const html = htmlBlockAt(lines, i, cx);
    if (html) {
      const node = htmlBlock(html, depth, cx);
      if (node) out.push(cx.lines && depth === 0 && node.t === "h" ? { ...node, line: i + 1 } : node);
      if (html.rest) lines[html.next] = html.rest;
      i = html.next;
      continue;
    }
    const hd = HEADING.exec(line);
    if (hd && /^ {0,3}#{1,6}(\s|$)/.test(line)) {
      out.push({ t: "h", level: hd[1].length, c: parseInline(hd[2] || "", cx), ...(cx.lines && depth === 0 ? { line: i + 1 } : {}) });
      i++;
      continue;
    }
    if (HR.test(line)) {
      out.push({ t: "hr" });
      i++;
      continue;
    }
    if (isTableStart(line, lines[i + 1])) {
      const align = splitRow(lines[i + 1]).map((c) => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : c.startsWith(":") ? "left" : ""));
      const head = splitRow(line, align.length);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        const cells = splitRow(lines[i], head.length);
        rows.push(head.map((_, k) => parseInline(cells[k] ?? "", cx)));
        i++;
      }
      out.push({ t: "table", head: head.map((c) => parseInline(c, cx)), align: head.map((_, k) => align[k] || ""), rows });
      continue;
    }
    if (QUOTE.test(line)) {
      const inner = [];
      while (i < lines.length && lines[i].trim() && QUOTE.test(untab(lines[i]))) {
        inner.push(untab(lines[i]).replace(QUOTE, ""));
        i++;
      }
      const alert = ALERT.exec(inner[0]);
      const kind = alert && Object.hasOwn(ALERTS, alert[1].toLowerCase()) ? ALERTS[alert[1].toLowerCase()] : "";
      if (depth >= MAX_DEPTH) out.push({ t: "quote", c: [{ t: "p", c: [inner.join("\n")] }] });
      else if (kind) out.push({ t: "alert", kind, title: parseInline(alert[2], cx), c: parseLines(inner.slice(1), depth + 1, cx) });
      else out.push({ t: "quote", c: parseLines(inner, depth + 1, cx) });
      continue;
    }
    if (LIST.test(line)) {
      const list = listAt(lines, i, depth, cx);
      out.push(list.node);
      i = list.next;
      continue;
    }
    if (cx.doc && !cx.html && indentOf(line) >= 4) {
      const body = [];
      while (i < lines.length && (!lines[i].trim() || indentOf(lines[i]) >= 4)) body.push(outdent(lines[i++], 4));
      while (body.length && !body[body.length - 1].trim()) body.pop();
      out.push({ t: "code", lang: "", text: body.join("\n"), open: false });
      continue;
    }
    const from = i;
    const para = [line];
    let level = 0;
    i++;
    while (i < lines.length && lines[i].trim()) {
      // 段落里开了头的整块公式（「公式为：$$」换行写）：一直收到结束标记，里面的 + - 不是列表
      const close = openMath(para[para.length - 1]);
      if (close) {
        let end = i;
        while (end < lines.length && lines[end].trim() && !lines[end].includes(close)) end++;
        if (end < lines.length && lines[end].trim()) {
          para.push([para.pop(), ...lines.slice(i, end + 1)].join("\n"));
          i = end + 1;
          continue;
        }
      }
      if (/^ {0,3}={2,}\s*$/.test(lines[i])) level = 1;
      else if (cx.doc && /^ {0,3}-{2,}\s*$/.test(lines[i])) level = 2;
      if (level) {
        i++;
        break;
      }
      if (startsBlock(lines, i, cx)) break;
      para.push(lines[i]);
      i++;
    }
    const c = parseInline(para.map((l) => l.replace(/^[ \t]+/, "")).join("\n"), cx);
    if (level) out.push({ t: "h", level, c, ...(cx.lines && depth === 0 ? { line: from + 1 } : {}) });
    else if (c.length) out.push({ t: "p", c });
  }
  return out;
}

/**
 * 一个列表。比规范宽松两处（模型常这样写）：里面的内容比列表多缩进两格就算在这一项里，不必对齐到文字；
 * 代码块里没有缩进的行也算在里面，直到代码块结束。
 */
function listAt(lines, start, depth, cx) {
  const head = LIST.exec(untab(lines[start]));
  const ordered = /\d/.test(head[2]);
  const base = head[1].length;
  const items = [];
  let cur = null;
  let fence = "";
  let i = start;
  while (i < lines.length) {
    const l = untab(lines[i]);
    const ind = indentOf(l);
    if (fence) {
      const inner = outdent(l, cur.strip ?? cur.col);
      cur.lines.push(inner);
      if (closesFence(inner, fence)) fence = "";
      i++;
      continue;
    }
    if (!l.trim()) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j >= lines.length) break;
      const nm = LIST.exec(untab(lines[j]));
      const inside = indentOf(lines[j]) >= base + 2;
      if (!inside && !(nm && nm[1].length >= base - 1 && /\d/.test(nm[2]) === ordered && !HR.test(lines[j]))) break;
      if (inside) cur.lines.push("");
      i = j;
      continue;
    }
    const m = LIST.exec(l);
    if (m && ind <= base + 1 && !HR.test(l)) {
      if (ind < base - 1 || /\d/.test(m[2]) !== ordered) break;
      // 标记后面空了五格以上：内容从标记后一格开始（里面是缩进的代码）
      const gap = m[3].length > 4 ? 1 : m[3].length;
      cur = { lines: [m[3].slice(gap) + m[4]], col: ind + m[2].length + gap, strip: null };
      items.push(cur);
      fence = FENCE.exec(cur.lines[0])?.[2] || "";
      i++;
      continue;
    }
    if (ind >= base + 2) {
      cur.strip ??= Math.min(cur.col, ind);
      const inner = outdent(l, cur.strip);
      cur.lines.push(inner);
      fence = FENCE.exec(inner)?.[2] || "";
      i++;
      continue;
    }
    if (startsBlock(lines, i, cx)) break;
    cur.lines.push(l.trim()); // 懒续行
    i++;
  }
  const node = {
    t: ordered ? "ol" : "ul",
    start: ordered ? parseInt(head[2], 10) : undefined,
    items: items.map((it) => {
      const task = /^\[( |x|X)\]\s+/.exec(it.lines[0]);
      const body = task ? [it.lines[0].slice(task[0].length), ...it.lines.slice(1)] : it.lines;
      // 开头的一段是这一项的文字，其余（嵌套列表、代码块、第二段……）是它下面的块
      let k = 0;
      if (body[0].trim() && !startsBlock(body, 0, cx)) for (k = 1; k < body.length && body[k].trim() && !startsBlock(body, k, cx) && !openMath(body.slice(0, k).join("\n")); k++);
      const rest = body.slice(k);
      return {
        c: parseInline(body.slice(0, k).map((x) => x.trim()).join("\n"), cx),
        sub: rest.some((x) => x.trim()) ? (depth < MAX_DEPTH ? parseLines(rest, depth + 1, cx) : [{ t: "p", c: [rest.join("\n")] }]) : [],
        ...(task ? { task: task[1] !== " " } : {}),
      };
    }),
  };
  return { node, next: i };
}

// —— 内嵌 HTML 的块 ——

/** lines[i] 起的一块 HTML → { tag, attrs, inner, next, rest }；注释的 tag 是 "!--"；不认识的、没有配对结束标签的返回 null（照文字显示） */
function htmlBlockAt(lines, i, cx) {
  if (!/^ {0,3}</.test(lines[i])) return null;
  const at = lines[i].indexOf("<");
  const tail = (text, end) => {
    const used = text.slice(0, end).split("\n").length;
    const rest = text.slice(end).split("\n")[0].trim();
    return rest ? { next: i + used - 1, rest } : { next: i + used };
  };
  if (lines[i].startsWith("<!--", at)) {
    const text = lines.slice(i).join("\n");
    const end = text.indexOf("-->", at);
    return end < 0 ? null : { tag: "!--", ...tail(text, end + 3) };
  }
  const tag = htmlTag(lines[i], at);
  if (!tag || tag.close || !Object.hasOwn(BLOCK_TAGS, tag.name)) return null;
  if (tag.name === "hr") return { tag: "hr", ...tail(lines[i], tag.end) };
  const text = lines.slice(i, i + 2000).join("\n");
  const close = matchingClose(text, tag.end, tag.name);
  if (!close) {
    // 折叠块正在输出：先把写出来的显示着
    if (tag.name !== "details") return null;
    return { tag: "details", attrs: tag.attrs, inner: text.slice(tag.end), next: lines.length };
  }
  return { tag: tag.name, attrs: tag.attrs, inner: text.slice(tag.end, close.from), ...tail(text, close.end) };
}

/** HTML 里的 Markdown：标签前的缩进只是排版，去掉（代码块里的不动） */
function htmlLines(text) {
  let fence = "";
  const lines = text.replace(/^\s*\n/, "").split("\n");
  const pad = Math.min(...lines.filter((l) => l.trim()).map(indentOf), 99);
  return lines.map((raw) => {
    const l = outdent(raw, pad);
    if (fence) {
      if (closesFence(l, fence)) fence = "";
      return l;
    }
    fence = FENCE.exec(l)?.[2] || "";
    return /^\s*</.test(l) ? l.trimStart() : l;
  });
}

function htmlBlock(b, depth, cx) {
  if (b.tag === "!--") return null;
  if (b.tag === "hr") return { t: "hr" };
  const align = /^(left|center|right)$/i.exec(htmlAttr(b.attrs, "align"))?.[0].toLowerCase() || (b.tag === "center" ? "center" : "");
  const inside = (text) => {
    if (depth >= MAX_DEPTH) return [{ t: "p", c: [text] }];
    cx.html++;
    const c = parseLines(htmlLines(text), depth + 1, cx);
    cx.html--;
    return c;
  };
  const kind = BLOCK_TAGS[b.tag];
  if (kind === "details") {
    const m = /^\s*<summary\b[^<>]*>([\s\S]*?)(?:<\/summary\s*>|$)/i.exec(b.inner);
    return { t: "details", open: /(?:^|\s)open\b/i.test(b.attrs), summary: m ? parseInline(m[1].trim().replace(/\s*\n\s*/g, " "), cx) : [], c: inside(m ? b.inner.slice(m[0].length) : b.inner) };
  }
  if (kind === "heading") return { t: "h", level: Number(b.tag[1]), c: parseInline(b.inner.trim().replace(/\s*\n\s*/g, " "), cx), ...(align ? { align } : {}) };
  if (kind === "quote") return { t: "quote", c: inside(b.inner) };
  if (kind === "table") return htmlTable(b.inner, cx);
  if (kind === "list") return parseInline(`<${b.tag}>${b.inner}</${b.tag}>`, cx).length ? { t: "p", c: parseInline(`<${b.tag}>${b.inner}</${b.tag}>`, cx) } : null;
  if (kind === "pre") return { t: "code", lang: /\blanguage-([\w+#-]+)/.exec(b.inner)?.[1] || "", text: plainHtml(b.inner).replace(/^\n|\n$/g, ""), open: false };
  return { t: "box", align, c: inside(b.inner) };
}

const span = (attrs, name) => Math.min(50, Math.max(1, parseInt(htmlAttr(attrs, name), 10) || 1));

function htmlTable(inner, cx) {
  const rows = [];
  for (const tr of inner.matchAll(/<tr\b[^<>]*>([\s\S]*?)(?=<tr\b|<\/tr\s*>|$)/gi)) {
    const cells = [];
    for (const m of tr[1].matchAll(/<(t[hd])\b([^<>]*)>([\s\S]*?)(?=<t[hd]\b|<\/t[hd]\s*>|$)/gi)) {
      const align = /^(left|center|right)$/i.exec(htmlAttr(m[2], "align"))?.[0].toLowerCase() || "";
      cells.push({ th: /^th$/i.test(m[1]), c: parseInline(m[3].trim().replace(/\s*\n\s*/g, " "), cx), cols: span(m[2], "colspan"), rows: span(m[2], "rowspan"), align });
    }
    if (cells.length) rows.push(cells);
  }
  return rows.length ? { t: "htable", rows } : null;
}

/** 去掉标签、还原实体后的文字（<code>、<pre> 的内容） */
const plainHtml = (s) => {
  const text = s.replace(/<\/?[a-z][^<>]*>/gi, "");
  let out = "";
  for (let i = 0; i < text.length; ) {
    const e = text[i] === "&" ? decodeEntity(text, i) : null;
    out += e ? e.text : text[i];
    i += e ? e.length : 1;
  }
  return out;
};

// —— 行内 ——

const PUNCT = /[!-/:-@[-`{-~]/;
// 中文标点不算链接的一部分（匹配的是消息正文，不是界面文案）
const TRAIL = /[.,;:!?。，、；：！？'"”’）】》]+$/; // i18n-ignore
const EMAIL = /[A-Za-z0-9][A-Za-z0-9._%+-]*@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}(?![A-Za-z0-9@:/-])/y;

function bareUrl(s, i) {
  const m = /^(?:https?:\/\/|www\.(?=[a-z0-9-]+\.[a-z]))[^\s<>"'`，。；、（）【】《》“”]+/i.exec(s.slice(i, i + 2100)); // i18n-ignore
  if (!m) return null;
  let url = m[0].replace(TRAIL, "");
  // 末尾 ) 只在括号成对时保留
  while (url.endsWith(")") && (url.match(/\(/g) || []).length < (url.match(/\)/g) || []).length) url = url.slice(0, -1);
  return url.length > 8 ? url : null;
}

/** 从 from 起找 mark 的结束位置，跳过转义、行内代码和公式 */
function findClose(s, from, mark) {
  let single = 0;
  for (let j = from; j < s.length; j++) {
    if ((s[j] === "$" || s[j] === "\\") && j > 0) {
      const math = matchMath(s, j);
      if (math) {
        j = math.end - 1;
        continue;
      }
    }
    if (s[j] === "\\") {
      j++;
      continue;
    }
    if (s[j] === "`") {
      const run = /^`+/.exec(s.slice(j))[0];
      const end = s.indexOf(run, j + run.length);
      if (end > -1) j = end + run.length - 1;
      continue;
    }
    if (s[j] !== mark[0]) continue;
    let run = 1;
    while (s[j + run] === mark[0]) run++;
    const spaced = j > 0 && /\s/.test(s[j - 1]);
    if (mark.length === 1 && run === 2) {
      j++;
      continue;
    }
    // ** 里面还开着一个 *：三连的前一个先关掉里面的（**粗 *斜***）
    if (mark.length === 2 && mark[0] !== "=" && run === 3 && single % 2 && !spaced) return j + 1;
    if (mark.length === 1 && run === 3 && !spaced) return j + 2 < s.length && j > from && single % 2 === 0 && s.lastIndexOf(mark + mark, j - 1) >= from ? j + 2 : j;
    if (run >= mark.length && j > from && !spaced) return j;
    if (run === 1) single++;
    j += run - 1;
  }
  return -1;
}

/** s[i] 是 [：配对的 ] 的位置，没有时 -1 */
function bracketEnd(s, i) {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === "\\") j++;
    else if (s[j] === "[") depth++;
    else if (s[j] === "]" && --depth === 0) return j;
    else if (s[j] === "\n" && s[j + 1] === "\n") return -1;
  }
  return -1;
}

function matchLink(s, i) {
  const j = bracketEnd(s, i);
  if (j < 0 || s[j + 1] !== "(") return null;
  let k = j + 2;
  let paren = 0;
  for (; k < s.length; k++) {
    if (s[k] === "(") paren++;
    else if (s[k] === ")") {
      if (paren === 0) break;
      paren--;
    } else if (s[k] === "\n") return null;
  }
  if (k >= s.length) return null;
  const inner = s.slice(j + 2, k).trim();
  const title = /\s+("([^"]*)"|'([^']*)')$/.exec(inner);
  const url = (title ? inner.slice(0, title.index) : inner).replace(/^<(.*)>$/, "$1");
  return { text: s.slice(i + 1, j), url, title: title ? (title[2] ?? title[3]) : "", end: k + 1 };
}

/** 引用式链接：[文字][编号]、[编号][]、[编号] */
function matchRef(s, i, cx) {
  if (!cx.refs.size) return null;
  const j = bracketEnd(s, i);
  if (j < 0) return null;
  const text = s.slice(i + 1, j);
  let label = text;
  let end = j + 1;
  if (s[end] === "[") {
    const k = s.indexOf("]", end);
    if (k > -1) {
      if (k > end + 1) label = s.slice(end + 1, k);
      end = k + 1;
    }
  }
  const ref = cx.refs.get(refKey(label));
  // 文献式的编号 [1] 留着方括号
  return ref ? { text: end === j + 1 && /^\d+$/.test(text) ? `\\[${text}\\]` : text, url: ref.url, title: ref.title, end } : null;
}

const unescape = (s) => s.replace(/\\([!-/:-@[-`{-~])/g, "$1");

/** 行内 HTML：s[i] 是 <。返回 { nodes, end }；不在白名单里、没有结束标签的返回 null（照文字显示） */
function inlineHtml(s, i, cx) {
  if (s.startsWith("<!--", i)) {
    const end = s.indexOf("-->", i);
    return end < 0 ? null : { nodes: [], end: end + 3 };
  }
  const tag = htmlTag(s, i);
  if (!tag) return null;
  const { name, attrs } = tag;
  if (name === "br" && !tag.close) return { nodes: [{ t: "br" }], end: tag.end };
  if (name === "img" && !tag.close) {
    const src = htmlAttr(attrs, "src").trim();
    return src ? { nodes: [{ t: "img", alt: htmlAttr(attrs, "alt"), src, title: htmlAttr(attrs, "title") }], end: tag.end } : null;
  }
  if (VOID_TAGS.has(name)) return { nodes: [], end: tag.end };
  if (tag.close || tag.self || !(Object.hasOwn(INLINE_TAGS, name) || UNWRAP_TAGS.has(name) || name === "a" || name === "ul" || name === "ol")) return null;
  const close = matchingClose(s, tag.end, name);
  if (!close) return null;
  const inner = s.slice(tag.end, close.from);
  const end = close.end;
  if (name === "ul" || name === "ol") {
    const items = [...inner.matchAll(/<li\b[^<>]*>([\s\S]*?)(?=<li\b|<\/li\s*>|$)/gi)].map((m) => parseInline(m[1].trim().replace(/\s*\n\s*/g, " "), cx));
    return items.length ? { nodes: [{ t: "list", ordered: name === "ol", items }], end } : null;
  }
  if (name === "a") {
    const href = safeHref(htmlAttr(attrs, "href"));
    const c = parseInline(inner, cx);
    return { nodes: href ? [{ t: "a", href, c }] : c, end };
  }
  const kind = INLINE_TAGS[name];
  if (!kind) return { nodes: parseInline(inner, cx), end };
  if (kind === "code") return { nodes: [{ t: "code", text: plainHtml(inner) }], end };
  if (kind === "b" || kind === "i" || kind === "s" || kind === "mark") return { nodes: [{ t: kind, c: parseInline(inner, cx) }], end };
  return { nodes: [{ t: "el", tag: kind, c: parseInline(inner, cx) }], end };
}

/** opts：同 parseMarkdown，或解析中的上下文 */
export function parseInline(src, opts = false) {
  const cx = opts && opts.refs ? opts : context(opts);
  const s = String(src ?? "");
  const out = [];
  let text = "";
  const flush = () => {
    if (text) out.push(text);
    text = "";
  };
  const push = (...nodes) => {
    for (const n of nodes) {
      if (typeof n === "string") text += n;
      else {
        flush();
        out.push(n);
      }
    }
  };
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === "$" || ch === "\\") {
      const math = matchMath(s, i);
      if (math) {
        push({ t: "math", tex: math.tex, display: math.display });
        i = math.end;
        continue;
      }
    }
    if (ch === "\\" && i + 1 < s.length && (PUNCT.test(s[i + 1]) || s[i + 1] === "\n")) {
      if (s[i + 1] === "\n") push({ t: "br" });
      else text += s[i + 1];
      i += 2;
      continue;
    }
    if (ch === "\n") {
      push({ t: "br" });
      i++;
      continue;
    }
    if (ch === "`") {
      const run = /^`+/.exec(s.slice(i))[0];
      const end = s.indexOf(run, i + run.length);
      if (end > -1 && s[end + run.length] !== "`") {
        let code = s.slice(i + run.length, end).replace(/\n/g, " ");
        if (/^ .*[^ ].* $/.test(code)) code = code.slice(1, -1);
        push({ t: "code", text: code });
        i = end + run.length;
        continue;
      }
      text += run;
      i += run.length;
      continue;
    }
    if (ch === "!" && s[i + 1] === "[") {
      const m = matchLink(s, i + 1) || matchRef(s, i + 1, cx);
      if (m) {
        push({ t: "img", alt: unescape(m.text), src: m.url.trim(), title: m.title });
        i = m.end;
        continue;
      }
    }
    if (ch === "[" && s[i + 1] === "^") {
      const m = /^\[\^([^\]\s]+)\]/.exec(s.slice(i, i + 80));
      if (m && cx.defs.has(m[1])) {
        let n = cx.notes.indexOf(m[1]) + 1;
        if (!n) n = cx.notes.push(m[1]);
        push({ t: "fn", n });
        i += m[0].length;
        continue;
      }
    }
    if (ch === "[") {
      const m = matchLink(s, i) || matchRef(s, i, cx);
      if (m) {
        const href = safeHref(m.url);
        const c = parseInline(m.text, cx);
        if (href) push({ t: "a", href, c });
        else if (cx.files && localFilePath(m.url)) push({ t: "file", path: localFilePath(m.url), c });
        else push(...c);
        i = m.end;
        continue;
      }
    }
    if (ch === "<") {
      const m = /^<((?:https?:\/\/|mailto:)[^\s<>]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})>/i.exec(s.slice(i, i + 2100));
      if (m) {
        const href = safeHref(/^(?:https?:|mailto:)/i.test(m[1]) ? m[1] : `mailto:${m[1]}`);
        if (href) push({ t: "a", href, c: [m[1]] });
        else text += m[0];
        i += m[0].length;
        continue;
      }
      const html = inlineHtml(s, i, cx);
      if (html) {
        push(...html.nodes);
        i = html.end;
        continue;
      }
    }
    if (ch === "&") {
      const e = decodeEntity(s, i);
      if (e) {
        text += e.text;
        i += e.length;
        continue;
      }
    }
    if (/[A-Za-z0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9/@._%+-]/.test(s[i - 1]))) {
      const url = /[hHwW]/.test(ch) ? bareUrl(s, i) : null;
      if (url) {
        push({ t: "a", href: /^www\./i.test(url) ? `https://${url}` : url, c: [url] });
        i += url.length;
        continue;
      }
      EMAIL.lastIndex = i;
      const mail = EMAIL.exec(s)?.[0];
      if (mail) {
        push({ t: "a", href: `mailto:${mail}`, c: [mail] });
        i += mail.length;
        continue;
      }
    } else if ((ch === "h" || ch === "H") && i > 0 && !/[A-Za-z0-9/]/.test(s[i - 1])) {
      const url = bareUrl(s, i);
      if (url) {
        push({ t: "a", href: url, c: [url] });
        i += url.length;
        continue;
      }
    }
    if (ch === "=" && s[i + 1] === "=" && !/[\s=]/.test(s[i + 2] ?? " ") && !/[A-Za-z0-9=!<>]/.test(s[i - 1] ?? " ")) {
      const end = findClose(s, i + 2, "==");
      if (end > -1 && !/[A-Za-z0-9=]/.test(s[end + 2] || "")) {
        push({ t: "mark", c: parseInline(s.slice(i + 2, end), cx) });
        i = end + 2;
        continue;
      }
    }
    if (ch === "*" || ch === "_" || ch === "~") {
      const em = emphasis(s, i, cx);
      if (em.node) push(em.node);
      else text += em.text;
      i = em.end;
      continue;
    }
    text += ch;
    i++;
  }
  flush();
  return out;
}

/** s[i] 是 * _ ~：认出来返回 { node, end }，否则原样的几个字符 { text, end } */
function emphasis(s, i, cx) {
  const ch = s[i];
  let run = 1;
  while (s[i + run] === ch) run++;
  const literal = (n) => ({ text: ch.repeat(n), end: i + n });
  if (ch === "~" && run < 2) return literal(1);
  // 下划线只在词边界起止，避免 snake_case 被当成斜体；数字之间的 * 是乘号
  if (ch === "_" && i > 0 && /[\p{L}\p{N}]/u.test(s[i - 1])) return literal(1);
  if (ch === "*" && run === 1 && /\d/.test(s[i - 1] || "") && /\d/.test(s[i + 1] || "")) return literal(1);
  const ends = (end, n) => end > -1 && !(ch === "_" && /[\p{L}\p{N}]/u.test(s[end + n] || ""));
  const tryMark = (n) => {
    const from = i + n;
    if (from >= s.length || /\s/.test(s[from])) return null;
    const end = findClose(s, from, ch.repeat(n));
    return ends(end, n) ? end : null;
  };
  if (ch !== "~" && run === 3) {
    const end = tryMark(3);
    if (end !== null) return { node: { t: "b", c: [{ t: "i", c: parseInline(s.slice(i + 3, end), cx) }] }, end: end + 3 };
    // ***粗** 斜*：外面是斜体
    const outer = tryMark(1);
    if (outer !== null) return { node: { t: "i", c: parseInline(s.slice(i + 1, outer), cx) }, end: outer + 1 };
  }
  const n = run >= 2 ? 2 : 1;
  const end = tryMark(n);
  if (end === null) return literal(n);
  return { node: { t: ch === "~" ? "s" : n === 2 ? "b" : "i", c: parseInline(s.slice(i + n, end), cx) }, end: end + n };
}

/** 一段行内 AST 的纯文字（大纲、读屏） */
export function inlineText(nodes) {
  return nodes.map((n) => (typeof n === "string" ? n : n.t === "br" ? " " : n.t === "img" ? n.alt : n.t === "list" ? n.items.map(inlineText).join(" ") : n.tex ?? n.text ?? (n.c ? inlineText(n.c) : ""))).join("");
}

// —— 用户消息 ——

/** 用户消息：原样显示，只把链接变成可点的 */
export function linkify(src) {
  const s = String(src ?? "");
  const out = [];
  let text = "";
  let i = 0;
  while (i < s.length) {
    if ((s[i] === "h" || s[i] === "H") && (i === 0 || !/[A-Za-z0-9/]/.test(s[i - 1]))) {
      const url = bareUrl(s, i);
      if (url) {
        if (text) out.push(text);
        text = "";
        out.push({ t: "a", href: url, c: [url] });
        i += url.length;
        continue;
      }
    }
    text += s[i];
    i++;
  }
  if (text) out.push(text);
  return out;
}

/**
 * 用户消息里照原意显示的部分：``` 代码块、`代码`、公式；其余的字（包括 # * - 这些记号）原样留着，只把链接变成可点的。
 * 返回块的列表：{ t: "text", c } / { t: "code", … } / { t: "math", … }，块前后的一个换行归块自己。
 */
export function parseUserText(src) {
  const lines = String(src ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let buf = [];
  const flush = () => {
    if (buf.some((l) => l.trim())) out.push({ t: "text", c: userInline(buf.join("\n")) });
    buf = [];
  };
  for (let i = 0; i < lines.length; ) {
    const fence = FENCE.exec(lines[i]);
    if (fence) {
      let end = i + 1;
      while (end < lines.length && !closesFence(lines[end], fence[2])) end++;
      // 没有关上的 ``` 不当成代码块：用户的话不是流式的
      if (end < lines.length) {
        flush();
        out.push({ t: "code", lang: fence[3] || "", text: lines.slice(i + 1, end).join("\n"), open: false });
        i = end + 1;
        continue;
      }
    }
    const math = mathBlockAt(lines, i);
    if (math && !math.open) {
      flush();
      out.push({ t: "math", tex: math.tex, open: false });
      if (math.rest) lines[math.next] = math.rest;
      i = math.next;
      continue;
    }
    buf.push(lines[i++]);
  }
  flush();
  return out;
}

function userInline(s) {
  const out = [];
  let from = 0;
  const flush = (to) => {
    if (to > from) out.push(...linkify(s.slice(from, to)));
  };
  for (let i = 0; i < s.length; ) {
    if (s[i] === "$" || s[i] === "\\") {
      const math = matchMath(s, i);
      if (math) {
        flush(i);
        out.push({ t: "math", tex: math.tex, display: math.display });
        from = i = math.end;
        continue;
      }
    }
    if (s[i] === "`") {
      const run = /^`+/.exec(s.slice(i))[0];
      const end = s.indexOf(run, i + run.length);
      if (end > -1 && run.length < 3 && s[end + run.length] !== "`" && !s.slice(i, end).includes("\n")) {
        flush(i);
        out.push({ t: "code", text: s.slice(i + run.length, end) });
        from = i = end + run.length;
        continue;
      }
      i += run.length;
      continue;
    }
    i++;
  }
  flush(s.length);
  return out;
}
