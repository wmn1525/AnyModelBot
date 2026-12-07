// 图表（```mermaid）：用到时才加载 ui/vendor/mermaid（scripts/vendor-markdown.mjs），画成 SVG 后以 <img> 显示。
// 图来自模型的输出，按不可信内容处理：securityLevel strict；图里的文字用 SVG 画，不用 HTML；<img> 里的 SVG 不能跑脚本、不能取外部资源，
// 样式也碰不到页面。画的过程在页面里量尺寸，所以先拒绝能带出请求的写法（图片节点、url()、@import），配色和字体不许图自己改。

let mermaid = null;
let seq = 0;
let queue = Promise.resolve();

/** 太长的不画：版面没法看，也会卡住界面 */
const MAX_SOURCE = 30_000;
const OUTSIDE = /url\s*\(|@import|\bimg\s*:|<\s*(?:img|image|iframe|script|style)\b|javascript:/i;

export const drawable = (src) => !!src.trim() && src.length <= MAX_SOURCE && !OUTSIDE.test(src);

async function load() {
  mermaid ||= import(new URL("../vendor/mermaid/mermaid.esm.min.mjs", import.meta.url).href).then((m) => m.default).catch((e) => {
    mermaid = null;
    throw e;
  });
  return mermaid;
}

/** token 在 el 这里的实际颜色（#rrggbb）：半透明的先铺在底色上，Mermaid 的配色计算只认不透明色 */
function palette(el) {
  const probe = document.createElement("span");
  probe.hidden = true;
  el.append(probe);
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const css = (value) => {
    probe.style.color = value;
    return getComputedStyle(probe).color;
  };
  const surface = css("var(--surface-solid)");
  const color = (token, wash = "") => {
    ctx.globalAlpha = 1;
    for (const c of [surface, wash && css(wash), css(`var(${token})`)]) {
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
    }
    return "#" + [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => v.toString(16).padStart(2, "0")).join("");
  };
  const out = { surface: color("--surface-solid"), well: color("--well"), pill: color("--pill-press"), fg: color("--fg"), fg2: color("--fg-2"), muted: color("--muted"), line: color("--line-2"), amber: color("--amber-wash"), red: color("--red"), chart: [1, 2, 3, 4].map((n) => color(`--chart-${n}`)), font: getComputedStyle(el).fontFamily };
  probe.remove();
  return out;
}

function config(p, dark, room) {
  // 数据系列：四种图表色循环；画在色块上的字用底色（浅色主题是白、深色主题是近黑，两边都读得清）
  const series = {};
  for (let i = 0; i < 12; i++) {
    const c = p.chart[i % p.chart.length];
    Object.assign(series, { [`cScale${i}`]: c, [`cScaleInv${i}`]: c, [`cScalePeer${i}`]: c, [`cScaleLabel${i}`]: p.surface, [`pie${i + 1}`]: c });
    if (i < 8) Object.assign(series, { [`git${i}`]: c, [`gitInv${i}`]: c, [`gitBranchLabel${i}`]: p.surface });
  }
  return {
    startOnLoad: false, securityLevel: "strict", suppressErrorRendering: true, htmlLabels: false, flowchart: { htmlLabels: false }, maxTextSize: MAX_SOURCE, look: "classic",
    gantt: { useWidth: room, axisFormat: "%m-%d" },   // 甘特图按给的宽度排，不给就按整个窗口排，缩进来字就看不清了
    secure: ["secure", "securityLevel", "startOnLoad", "maxTextSize", "maxEdges", "suppressErrorRendering", "htmlLabels", "theme", "themeVariables", "themeCSS", "fontFamily", "altFontFamily", "darkMode"],
    theme: "base", darkMode: dark, fontFamily: p.font, themeCSS: `.lineWrapper line { stroke: ${p.muted}; }`,
    themeVariables: {
      darkMode: dark, background: p.surface, fontFamily: p.font, fontSize: "14px", textColor: p.fg, titleColor: p.fg,
      primaryColor: p.well, primaryTextColor: p.fg, primaryBorderColor: p.muted, secondaryColor: p.pill, secondaryTextColor: p.fg, tertiaryColor: p.surface, tertiaryTextColor: p.fg, tertiaryBorderColor: p.line,
      lineColor: p.muted, mainBkg: p.well, nodeBorder: p.muted, clusterBkg: p.surface, clusterBorder: p.line, edgeLabelBackground: p.surface,
      noteBkgColor: p.amber, noteTextColor: p.fg, noteBorderColor: p.line, actorBkg: p.well, actorBorder: p.muted, actorTextColor: p.fg, signalColor: p.fg2, signalTextColor: p.fg, labelTextColor: p.fg,
      activationBkgColor: p.pill, activationBorderColor: p.muted, pieTitleTextColor: p.fg, pieLegendTextColor: p.fg, pieSectionTextColor: p.surface, pieStrokeColor: p.surface, pieOuterStrokeColor: p.line,
      rowOdd: p.surface, rowEven: p.well, attributeBackgroundColorOdd: p.surface, attributeBackgroundColorEven: p.well,
      commitLabelColor: p.fg, commitLabelBackground: p.surface, tagLabelColor: p.fg, tagLabelBackground: p.pill, tagLabelBorder: p.line,
      taskBkgColor: p.pill, taskBorderColor: p.muted, taskTextColor: p.fg, taskTextDarkColor: p.fg, taskTextOutsideColor: p.fg, activeTaskBkgColor: p.chart[0], activeTaskBorderColor: p.chart[0], doneTaskBkgColor: p.well, doneTaskBorderColor: p.line, critBkgColor: p.red, critBorderColor: p.red, sectionBkgColor: p.well, sectionBkgColor2: p.well, altSectionBkgColor: p.surface, gridColor: p.line, todayLineColor: p.red,
      xyChart: { backgroundColor: p.well, titleColor: p.fg, xAxisLabelColor: p.fg2, xAxisTitleColor: p.fg2, xAxisTickColor: p.muted, xAxisLineColor: p.muted, yAxisLabelColor: p.fg2, yAxisTitleColor: p.fg2, yAxisTickColor: p.muted, yAxisLineColor: p.muted, plotColorPalette: p.chart.join(",") },
      dropShadow: "none", useGradient: false, errorBkgColor: p.well, errorTextColor: p.red, ...series,
    },
  };
}

/** 画一张图 → { url（SVG 的 data 地址）, width, height }；写错的、不让画的会抛出 */
export function renderDiagram(src, el, dark) {
  const run = queue.then(async () => {
    if (!drawable(src)) throw new Error("not drawable");
    const m = await load();
    if (!el.isConnected) throw new Error("gone");
    m.initialize(config(palette(el), dark, Math.min(900, Math.max(480, el.clientWidth - 32))));
    const { svg } = await m.render(`amb-diagram-${++seq}`, src);
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
    const box = (doc.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number);
    if (doc.nodeName !== "svg" || box.length !== 4 || !(box[2] > 0 && box[3] > 0)) throw new Error("bad svg");
    // 状态图不用 HTML 画字时文字靠左：挪回框的中间
    for (const g of doc.querySelectorAll(".statediagram-state > g.label")) {
      const y = /translate\([^,]+,\s*([-\d.]+)\)/.exec(g.getAttribute("transform") || "")?.[1];
      const texts = g.querySelectorAll("text");
      if (y === undefined || !texts.length) continue;
      g.setAttribute("transform", `translate(0, ${y})`);
      for (const x of texts) x.setAttribute("text-anchor", "middle");
    }
    // <img> 里的 SVG 要有自己的尺寸
    const width = Math.ceil(box[2]);
    const height = Math.ceil(box[3]);
    doc.setAttribute("width", String(width));
    doc.setAttribute("height", String(height));
    doc.removeAttribute("style");
    return { url: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(doc)), width, height };
  });
  queue = run.catch(() => {});
  return run;
}

/** 放大查看用的 PNG（右侧预览的图片标签只认位图）：两倍大小，铺上底色 */
export async function diagramPng({ url, width, height }, el) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const scale = Math.min(2, 4096 / Math.max(width, height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(width * scale), height: Math.round(height * scale) });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = palette(el).surface;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}
