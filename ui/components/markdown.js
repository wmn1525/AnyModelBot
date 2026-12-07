// AST → Preact 节点。文本始终作为文本节点渲染；链接已在解析时经 safeHref 过滤。
// 图片（PRD R7、R8）：https 直接加载（不带来源信息）、data 内嵌的 png / jpg / gif / webp 直接显示、本地图片走文件接口
// （预览里相对路径按 Markdown 文件所在的文件夹，对话里按工作区）；其他地址不加载，说明文字显示成普通链接。
// 点图片在右侧「预览」新开图片标签（没有面板的页面在浏览器里打开），图片外面有链接时走链接。
// 公式（lib/math.js）和 ```mermaid 图表（lib/diagram.js）用到时才加载；没写完、写错、加载失败时显示原文。
import { h } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { parseInline, parseMarkdown, parseUserText, safeHref } from "../lib/markdown.js";
import { html, CopyButton, Icon, IconButton } from "./ui.js";
import { appFileResource, fileResource, localFilePath, resourceFileUrl, openResource, plainClick, previewWebsite, webImageResource } from "../lib/resource-preview.js";
import { highlightLines } from "../lib/highlight.js";
import { loadMath, mathReady, renderMath } from "../lib/math.js";
import { diagramPng, drawable, renderDiagram } from "../lib/diagram.js";
import { t } from "../lib/i18n.js";

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;

/** 图片地址 → { kind: "web" | "data" | "local", url, resource, label } 或 { kind: "link", href? } */
export function imageSource(src, ctx = {}) {
  const raw = String(src || "").trim();
  if (/^https:\/\//i.test(raw)) {
    const resource = webImageResource(raw);
    if (!resource) return { kind: "link", href: safeHref(raw) };
    let label = raw;
    try {
      const u = new URL(raw);
      label = u.hostname + (u.pathname.split("/").filter(Boolean).length ? `/${u.pathname.split("/").filter(Boolean).pop()}` : "");
    } catch { /* 原样显示 */ }
    return { kind: "web", url: raw, resource, label };
  }
  if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(raw)) return { kind: "data", url: raw, resource: webImageResource(raw), label: "data:image" };
  if (/^[a-z][a-z\d+.-]*:/i.test(raw) && !/^(file|sandbox):/i.test(raw) && !/^[A-Za-z]:[\\/]/.test(raw)) return { kind: "link", href: safeHref(raw) };
  let path = localFilePath(raw);
  if (!path || !(ctx.conv || ctx.botId)) return { kind: "link", href: null };
  if (ctx.filePath && !/^(?:[A-Za-z]:[\\/]|\/)/.test(path)) path = ctx.filePath.replace(/[^\\/]+$/, "") + path;
  const resource = ctx.botId ? appFileResource(path, ctx.botId, ctx.canOpen) : fileResource({ path }, ctx.conv, ctx.canOpen);
  if (!resource) return { kind: "link", href: null };
  // 不是图片的本地文件：和文件链接一样，点了在右侧预览打开
  if (!IMAGE_EXT.test(path)) return { kind: "link", href: resourceFileUrl(resource), resource };
  return { kind: "local", url: resourceFileUrl(resource), resource, label: raw };
}

/** 一张图片：加载中是一块浅灰（预览 160 高、对话 120 高），失败是虚线占位 + 地址 + 「重试」 */
function MdImage({ node, ctx }) {
  const src = imageSource(node.src, ctx);
  const [state, setState] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  // 静态预览：网上的图片不自动加载，说明文字当链接
  if (ctx.still && src.kind === "web") return ctx.inLink ? node.alt || node.src : h("a", { href: src.url, target: "_blank", rel: "noopener noreferrer", onClick: ctx.still }, node.alt || node.src);
  if (src.kind === "link") {
    const text = node.alt || node.src;
    if (src.resource) return h("a", { href: src.href, target: "_blank", rel: "noopener noreferrer", onClick: (e) => plainClick(e) && openResource(src.resource) && e.preventDefault() }, text);
    return src.href ? h("a", { href: src.href, target: "_blank", rel: "noopener noreferrer", onClick: ctx.still || previewWebsite }, text) : text;
  }
  const open = (e) => {
    if (ctx.inLink || !plainClick(e)) return;
    e.preventDefault();
    if (!openResource(src.resource) && src.kind !== "data") window.open(src.url, "_blank", "noopener,noreferrer");
  };
  const url = src.kind === "local" && attempt ? `${src.url}&r=${attempt}` : src.url;
  if (state === "error") {
    return html`<span class=${`md-img-fail${ctx.doc ? " doc" : ""}`} role="img" aria-label=${node.alt ? `${node.alt} · ${t("markdown.imageFailed")}` : t("markdown.imageFailed")}>
      <${Icon} name="photo" size="lg" />
      ${node.alt && html`<span class="md-img-alt">${node.alt}</span>`}
      <span>${t("markdown.imageFailed")}</span>
      <span class="md-img-src"><span class="v">${src.label}</span> · <button type="button" class="link" onClick=${(e) => { e.preventDefault(); e.stopPropagation(); setState("loading"); setAttempt((n) => n + 1); }}>${t("common.retry")}</button></span>
    </span>`;
  }
  const img = h("img", {
    key: attempt, src: url, alt: node.alt, title: node.title || undefined, referrerpolicy: "no-referrer", loading: "lazy", decoding: "async",
    onLoad: () => setState("ok"), onError: () => setState("error"),
  });
  const cls = `md-img${ctx.doc ? " doc" : ""}${state === "loading" ? " loading" : ""}`;
  if (ctx.inLink) return h("span", { class: cls }, img);
  return h("a", { class: cls, href: src.kind === "data" ? undefined : src.url, target: "_blank", rel: "noopener noreferrer", title: node.title || node.alt || undefined, onClick: open }, img);
}

/** 一条公式：排好之前、排不出来时是等宽的原文（.raw）。内容由 KaTeX 直接建在节点里，Preact 不管它的子节点 */
function Formula({ tex, display, open }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    let live = true;
    const put = () => {
      const ok = !open && renderMath(el, tex, display);
      if (!ok) el.textContent = tex;
      el.classList.toggle("raw", !ok);
    };
    put();
    if (!open && !mathReady()) loadMath().then(() => live && put(), () => {});
    return () => { live = false; };
  }, [tex, display, open]);
  return h("span", { ref, class: display ? "md-formula block" : "md-formula" });
}

/** 单独成块的公式：居中，太长时自己左右滑动；悬停时右上角可以复制 LaTeX */
function MathBlock({ tex, open }) {
  return html`<div class="md-math"><${Formula} tex=${tex} display open=${open} />${!open && html`<${CopyButton} text=${tex} label=${t("markdown.copyFormula")} />`}</div>`;
}

const reveal = (e, selector) => {
  const el = e.currentTarget.closest(".md")?.querySelector(selector);
  if (!el) return;
  el.scrollIntoView({ block: "nearest" });
  el.focus({ preventScroll: true });
};

/** ctx.plain：放在按钮里，链接只留文字 */
function inline(nodes, ctx = {}) {
  return nodes.map((n, i) => {
    if (typeof n === "string") return n;
    switch (n.t) {
      case "br":
        return h("br", { key: i });
      case "code":
        return h("code", { key: i }, n.text);
      case "b":
        return h("strong", { key: i }, inline(n.c, ctx));
      case "i":
        return h("em", { key: i }, inline(n.c, ctx));
      case "s":
        return h("del", { key: i }, inline(n.c, ctx));
      case "mark":
        return h("mark", { key: i }, inline(n.c, ctx));
      case "el":
        return h(n.tag, { key: i }, inline(n.c, ctx));
      case "list":
        return h(n.ordered ? "ol" : "ul", { key: i }, n.items.map((c, k) => h("li", { key: k }, inline(c, ctx))));
      case "math":
        return h(Formula, { key: i, tex: n.tex, display: n.display });
      case "fn":
        return h("sup", { key: i, class: "md-fn" }, h("button", { type: "button", "data-fnref": n.n, "aria-label": t("markdown.footnote", { n: n.n }), onClick: (e) => reveal(e, `[data-fn="${n.n}"]`) }, n.n));
      case "a":
        if (ctx.plain) return inline(n.c, ctx);
        return h("a", { key: i, href: n.href, target: "_blank", rel: "noopener noreferrer", onClick: ctx.still || previewWebsite }, inline(n.c, { ...ctx, inLink: true }));
      case "img":
        if (ctx.plain) return n.alt;
        return h(MdImage, { key: `${i}:${n.src}`, node: n, ctx });
      case "file": {
        let path = n.path;
        if (ctx?.filePath && !/^(?:[A-Za-z]:[\\/]|\/)/.test(path)) path = ctx.filePath.replace(/[^\\/]+$/, "") + path;
        if (ctx.plain || !path || !(ctx?.conv || ctx?.botId)) return inline(n.c, ctx);
        const resource = ctx.botId ? appFileResource(path, ctx.botId, ctx.canOpen) : fileResource({ path }, ctx.conv, ctx.canOpen);
        if (!resource) return inline(n.c, ctx);
        return h("a", { key: i, href: resourceFileUrl(resource), target: "_blank", rel: "noopener noreferrer", onClick: (e) => {
          if (plainClick(e) && openResource(resource)) e.preventDefault();
        } }, inline(n.c, { ...ctx, inLink: true }));
      }
      default:
        return null;
    }
  });
}

/** 超过这么长的代码块不着色 */
const MAX_COLOR = 200_000;

/** 代码块：语言名 + 复制；写完的按语言着色（同代码视图，components/code-view.js），还在输出的是素的 */
function CodeBlock({ lang, text, open, note, actions }) {
  const ref = useRef(null);
  const color = !open && text.length <= MAX_COLOR;
  useLayoutEffect(() => {
    if (!color || !ref.current) return;
    let live = true;
    const el = ref.current;
    el.textContent = text;
    highlightLines(text, lang).then((lines) => {
      if (live) el.innerHTML = lines.join("\n");
    });
    return () => { live = false; };
  }, [text, lang, color]);
  return html`<div class="codeblock">
    <div class="bar"><span class="lang">${lang || t("markdown.code")}${note && html`<span class="lang-note">${note}</span>`}</span>${actions}<${CopyButton} text=${text} label=${t("markdown.copyCode")} /></div>
    <pre><code key=${color} ref=${ref}>${color ? null : text}</code></pre>
  </div>`;
}

/** 当前的深浅主题（<html data-theme>，lib/theme.js），换主题时重画图表 */
function useDark() {
  const read = () => document.documentElement.getAttribute("data-theme") === "dark";
  const [dark, setDark] = useState(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setDark(read()));
    mo.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return dark;
}

/** ```mermaid：写完后画成图，可以切到源码、放大；没写完、写错了就是普通代码块 */
function Diagram({ text, open, doc }) {
  const ref = useRef(null);
  const dark = useDark();
  const [pic, setPic] = useState(null);
  const [failed, setFailed] = useState(false);
  const [source, setSource] = useState(false);
  useEffect(() => {
    if (open) return;
    if (!drawable(text)) return setFailed(true);
    let live = true;
    renderDiagram(text, ref.current, dark).then(
      (p) => live && (setPic(p), setFailed(false)),
      () => live && (setPic(null), setFailed(true)),
    );
    return () => { live = false; };
  }, [text, open, dark]);
  const enlarge = async () => {
    const png = await diagramPng(pic, ref.current).catch(() => "");
    const resource = png && webImageResource(png, t("markdown.diagram"));
    if (resource && !openResource(resource)) window.open(URL.createObjectURL(await (await fetch(png)).blob()), "_blank", "noopener,noreferrer");
  };
  const shown = pic && !open;
  const toggle = shown && html`<${IconButton} icon=${source ? "photo" : "code"} label=${t(source ? "markdown.showDiagram" : "markdown.showSource")} onClick=${() => setSource(!source)} />`;
  return html`<div class="md-diagram" ref=${ref}>${shown && !source
    ? html`<div class="codeblock">
        <div class="bar"><span class="lang">${t("markdown.diagram")}</span><${IconButton} icon="expand" label=${t("markdown.enlarge")} onClick=${enlarge} />${toggle}<${CopyButton} text=${text} label=${t("markdown.copyCode")} /></div>
        <button type="button" class=${`diagram${doc ? " doc" : ""}`} title=${t("markdown.enlarge")} onClick=${enlarge}><img src=${pic.url} width=${pic.width} height=${pic.height} alt=${t("markdown.diagram")} /></button>
      </div>`
    : html`<${CodeBlock} lang="mermaid" text=${text} open=${open} note=${failed && !open ? t("markdown.diagramFailed") : ""} actions=${toggle} />`}</div>`;
}

const ALERT_ICON = { note: "info", tip: "bulb", important: "chat", warning: "warning", caution: "alert" };

const cell = (tag, c, align, ctx, key, extra) => h(tag, { key, style: align ? { textAlign: align } : undefined, ...extra }, inline(c, ctx));

function htmlTable(rows, ctx) {
  let heads = 0;
  while (heads < rows.length && rows[heads].every((c) => c.th)) heads++;
  const tr = (cells, k) => h("tr", { key: k }, cells.map((c, j) => cell(c.th ? "th" : "td", c.c, c.align, ctx, j, { colSpan: c.cols > 1 ? c.cols : undefined, rowSpan: c.rows > 1 ? c.rows : undefined })));
  return h("table", null, heads > 0 && h("thead", null, rows.slice(0, heads).map(tr)), h("tbody", null, rows.slice(heads).map(tr)));
}

function blocks(list, ctx) {
  return list.map((b, i) => {
    switch (b.t) {
      case "p":
        return h("p", { key: i }, inline(b.c, ctx));
      case "h":
        return h("h" + b.level, { key: i, "data-h": ctx.top ? ctx.heads.n++ : undefined, style: b.align ? { textAlign: b.align } : undefined }, inline(b.c, ctx));
      case "hr":
        return h("hr", { key: i });
      case "code":
        if (/^mermaid$/i.test(b.lang) && !ctx.still) return h(Diagram, { key: i, text: b.text, open: b.open, doc: ctx.doc });
        return h(CodeBlock, { key: i, lang: b.lang, text: b.text, open: b.open });
      case "math":
        return h(MathBlock, { key: i, tex: b.tex, open: b.open });
      case "quote":
        return h("blockquote", { key: i }, blocks(b.c, { ...ctx, top: false }));
      case "alert":
        return h("div", { key: i, class: `md-alert ${b.kind}`, role: "note" },
          h("div", { class: "md-alert-title" }, h(Icon, { name: ALERT_ICON[b.kind], size: "sm" }), h("span", null, b.title.length ? inline(b.title, ctx) : t(`markdown.alert.${b.kind}`))),
          blocks(b.c, { ...ctx, top: false }));
      case "details":
        return h("details", { key: i, class: "md-details", open: b.open || undefined },
          h("summary", null, h(Icon, { name: "chevRight", size: "xs" }), h("span", null, b.summary.length ? inline(b.summary, { ...ctx, inLink: true, plain: true }) : t("markdown.details"))),
          h("div", { class: "md-details-body" }, blocks(b.c, { ...ctx, top: false })));
      case "box":
        return h("div", { key: i, class: b.align ? `md-box ${b.align}` : "md-box" }, blocks(b.c, { ...ctx, top: false }));
      case "notes":
        return h("ol", { key: i, class: "md-notes", "aria-label": t("markdown.footnotes") }, b.items.map((it) =>
          h("li", { key: it.n, "data-fn": it.n, tabIndex: -1 }, blocks(it.c, { ...ctx, top: false }),
            h("button", { type: "button", class: "md-fnback", title: t("markdown.footnoteBack"), "aria-label": t("markdown.footnoteBack"), onClick: (e) => reveal(e, `[data-fnref="${it.n}"]`) }, "↩"))));
      case "ul":
      case "ol":
        return h(b.t, { key: i, start: b.t === "ol" && b.start !== 1 ? b.start : undefined, class: b.items.some((it) => it.task !== undefined) ? "tasks" : undefined }, b.items.map((it, k) =>
          h("li", { key: k, class: it.task !== undefined ? "task" : undefined },
            it.task !== undefined ? h("input", { type: "checkbox", checked: it.task, disabled: true, tabIndex: -1, "aria-label": t(it.task ? "markdown.taskDone" : "markdown.taskTodo") }) : null,
            inline(it.c, ctx), it.sub.length ? blocks(it.sub, { ...ctx, top: false }) : null)));
      case "table":
        return h("div", { key: i, class: "table-wrap" },
          h("table", null, h("thead", null, h("tr", null, b.head.map((c, k) => cell("th", c, b.align[k], ctx, k)))),
            h("tbody", null, b.rows.map((r, k) => h("tr", { key: k }, r.map((c, j) => cell("td", c, b.align[j], ctx, j)))))));
      case "htable":
        return h("div", { key: i, class: "table-wrap" }, htmlTable(b.rows, ctx));
      default:
        return null;
    }
  });
}

/**
 * document：右侧预览里的整篇文档（图片放大一些、认文件头和缩进代码块、顶层标题带 data-h 序号给大纲用）；默认是对话里的消息。
 * still：静态预览（技能说明）：按整篇文档的写法解析（文件头已去掉），网上的图片不加载、图表当代码，链接点了交给 still(e)
 */
export function Markdown({ text, conv, botId, filePath, canOpen, document: doc = false, still }) {
  const ast = still ? parseMarkdown(`\n${text}`, { doc: true }) : parseMarkdown(text, { files: !!(conv || botId), doc });
  return h("div", { class: `md${doc ? " md-doc" : ""}` }, blocks(ast, { conv, botId, filePath, canOpen, doc, still, top: doc, heads: { n: 0 } }));
}

/** 一句话里的 Markdown（提问卡的问题和选项）：只有行内的记号；plain 时链接只留文字（放在按钮里） */
export function MarkdownLine({ text, plain = false }) {
  return inline(parseInline(text), { plain });
}

/** 用户消息：代码块、`代码`、公式照原意显示，其余的字原样，链接可以点 */
export function Linkified({ text }) {
  return parseUserText(text).map((b, i) => (b.t === "text" ? inline(b.c) : b.t === "math" ? h(MathBlock, { key: i, tex: b.tex }) : h(CodeBlock, { key: i, lang: b.lang, text: b.text })));
}
