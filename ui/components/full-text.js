// 一行放不下的文字：末尾（英文按完整的词、中文按字）或中间省略，悬停、键盘聚焦、触控点按看全文。
// 全文只在真的放不下时才可聚焦；拖选文字不弹全文。读屏读到的总是全文。
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { html, Popover } from "./ui.js";
import { cutWords, splitPath } from "../lib/cut-words.js";

const POP_W = 360;

let canvas = null;
/** 用元素当前的字体量一段文字的宽度 */
function measurer(el) {
  canvas ||= document.createElement("canvas").getContext("2d");
  const s = getComputedStyle(el);
  canvas.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  if ("letterSpacing" in canvas) canvas.letterSpacing = s.letterSpacing === "normal" ? "0px" : s.letterSpacing;
  return (t) => canvas.measureText(t).width;
}

/** 盒子宽度、字体设置变了就重算 */
function useWatch(ref, run, deps) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    run();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(run);
    ro?.observe(el);
    let live = true;
    document.fonts?.ready?.then(() => live && run());
    const mo = new MutationObserver(run);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-font", "data-text-size", "lang"] });
    return () => {
      live = false;
      ro?.disconnect();
      mo.disconnect();
    };
  }, deps);
}

/** 全文的开合：聚焦时开、离开时关；点按开关（正在选文字时不动） */
function useReveal(cut) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const props = cut
    ? {
        tabIndex: 0,
        role: "button",
        "aria-expanded": open,
        onFocus: (e) => e.currentTarget.matches(":focus-visible") && setOpen(true),
        onBlur: close,
        onClick: () => !String(window.getSelection?.() || "") && setOpen((v) => !v),
        onKeyDown: (e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          setOpen((v) => !v);
        },
      }
    : {};
  return { ref, open: cut && open, close, props };
}

const Full = ({ text, anchor, onClose }) => html`<${Popover} class="full-text-pop" anchor=${anchor} onClose=${onClose} width=${Math.min(POP_W, window.innerWidth - 32)} label=${text} keepFocus><div class="selectable">${text}</div><//>`;

/** 一行文字，末尾按词省略 */
export function OneLine({ text, class: cls = "" }) {
  const [shown, setShown] = useState(text);
  const cut = shown !== text;
  const { ref, open, close, props } = useReveal(cut);
  useWatch(ref, () => {
    const el = ref.current;
    if (el && el.clientWidth) setShown(cutWords(text, el.clientWidth - 1, measurer(el)));
  }, [text]);
  return html`<div class=${`one-line ${cls}`} ref=${ref} title=${cut ? text : undefined} ...${props}>
    <span aria-hidden=${cut ? "true" : undefined}>${shown}</span>${cut && html`<span class="sr-only">${text}</span>`}
    ${open && html`<${Full} text=${text} anchor=${ref.current} onClose=${close} />`}
  </div>`;
}

/** 一行文字，末尾省略；选中复制的是全文 */
export const TextLine = ({ text, class: cls }) => html`<${CutLine} text=${text} parts=${[text, ""]} class=${cls} />`;

/** 路径：中间省略，首尾看得出来；选中复制的是全文 */
export const PathLine = ({ text, class: cls }) => html`<${CutLine} text=${text} parts=${splitPath(text)} class=${`mono ${cls || ""}`} />`;

function CutLine({ text, parts, class: cls = "" }) {
  const [cut, setCut] = useState(false);
  const { ref, open, close, props } = useReveal(cut);
  useWatch(ref, () => {
    const el = ref.current;
    if (el) setCut([...el.querySelectorAll(".cut-head, .cut-tail")].some((x) => x.scrollWidth > x.clientWidth + 1));
  }, [text]);
  return html`<div class=${`cut-line selectable ${cls}`} ref=${ref} title=${cut ? text : undefined} ...${props}>
    <span class="cut-head">${parts[0]}</span>${parts[1] && html`<span class="cut-tail">${parts[1]}</span>`}
    ${open && html`<${Full} text=${text} anchor=${ref.current} onClose=${close} />`}
  </div>`;
}
