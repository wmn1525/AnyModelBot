// 技能的只读详情：机器人设置里的「查看」、过程区里点技能名、成功卡上的「查看」都打开这一份；
// 「我的技能」的「管理」是同一份详情加「导出 ZIP」「恢复上一版」「删除」。
// 「我的技能」读 /my-skills/<名字>（全局一份），其他来源读 /bots/<id>/skills/<名字>；技能已经不在了只提示一句，关掉详情。
// 布局（PRD 2026-11-25 R1、R2）：标题和关闭固定，正文一个滚动区；元数据 → 描述 → 试试这样说 → 技能说明，读不到的只影响自己那一块。
import { useEffect, useErrorBoundary, useLayoutEffect, useRef, useState } from "preact/hooks";
import { html, Button, Icon, Sheet, Spinner } from "./ui.js";
import { Markdown } from "./markdown.js";
import { PathLine, TextLine } from "./full-text.js";
import { api } from "../lib/api.js";
import { confirmSheet, failed, toast, useStore } from "../lib/store.js";
import { t, useLang } from "../lib/i18n.js";
import { closeSkillDetail, kindOf, skillDetail } from "../lib/my-skills.js";
import { copyText } from "../lib/skill-library.js";
import { loadBotSkills } from "../lib/usage.js";
import { openGithub } from "./skill-library.js";
import { sourceLabel } from "../lib/my-library.js";

const when = (at) => (at ? new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "");
const size = (bytes) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** 读一个技能的详情：「我的技能库」的条目按 id 读；「我的技能」优先（全局），其次这个机器人装的；都没有时返回 null */
export async function fetchSkillDetail(botId, name, kind, id) {
  if (kind === "library") {
    try {
      return { ...(await api(`/skill-library/items/${encodeURIComponent(id)}`)).item, libraryItem: true };
    } catch (e) {
      if (e?.status === 404) return null;
      throw e;
    }
  }
  if (kind !== "imported") {
    try {
      return { ...(await api(`/my-skills/${encodeURIComponent(name)}`)).skill, mine: true };
    } catch (e) {
      if (e?.status !== 404 || kind === "mine") throw e;
    }
  }
  if (!botId) return null;
  try {
    return (await api(`/bots/${encodeURIComponent(botId)}/skills/${encodeURIComponent(name)}`)).skill;
  } catch (e) {
    if (e?.status === 404) return null;
    throw e;
  }
}

/** 一块里的「正在读取」「无法读取 · 重试」 */
function Pending({ error, onRetry }) {
  if (!error) return html`<p class="sd-state" role="status"><${Spinner} /> ${t("skillDetail.loading")}</p>`;
  return html`<p class="sd-state" role="alert">${t("skillDetail.cantRead")} <button type="button" class="text" onClick=${onRetry}>${t("skillDetail.retry")}</button></p>`;
}

/** 复制完整值：结果就写在按钮上；复制不了说怎么办 */
function CopyText({ text }) {
  const [state, setState] = useState("");
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    clearTimeout(timer.current);
    try {
      await copyText(text);
      setState("done");
    } catch {
      setState("failed");
    }
    timer.current = setTimeout(() => setState(""), 2000);
  };
  return html`<${Button} size="sm" class="sd-copy" onClick=${copy}><span aria-live="polite">${state === "done" ? t("skillDetail.copied") : state === "failed" ? t("skillDetail.copyFailed") : t("skillDetail.copy")}</span><//>`;
}

const Field = ({ label, wide, children }) => html`<div class=${wide ? "sd-field wide" : "sd-field"}><dt>${label}</dt><dd>${children || t("skillDetail.missing")}</dd></div>`;

/** 来源：GitHub 的点了在浏览器打开仓库 */
function Source({ source }) {
  if (!source) return null;
  const label = sourceLabel(source);
  return source.type === "github" ? html`<a href=${source.url} onClick=${(e) => (e.preventDefault(), openGithub(source.url))}>${label}<${Icon} name="ext" size="xs" /></a>` : label;
}

/** 元数据：来源、使用它的机器人、文件、导入时间同排；位置独占一行。其余有才显示（安装的分支和提交、用到的应用、上一版、导入时补全的） */
function Fields({ skill }) {
  const source = skill.source || (skill.mine ? { type: "mine" } : undefined);
  const bots = (skill.usedBy || []).map((b) => (b.on ? b.name : t("skillLib.detail.off", { bot: b.name })));
  const files = [skill.files && t("skillDetail.files", { count: skill.files }), skill.bytes && size(skill.bytes), skill.scripts && t("skillLib.import.scripts"), skill.depsUnverified && t("skillLib.import.deps")].filter(Boolean).join(" · ");
  const apps = (skill.apps || []).map((a) => (a.alias ? t("mySkills.card.appAlias", { app: a.name, alias: a.alias }) : a.name));
  const completed = (skill.completed || []).map((c) => `${t(`skillLib.import.field.${c.field}`)}: ${c.value}`);
  return html`<dl class="sd-fields">
    <${Field} label=${t("skillDetail.source")}>${source && html`<${Source} source=${source} />`}<//>
    <${Field} label=${t("skillDetail.usedBy")}>${bots.length ? bots.join(t("chat.use.sep")) : t("skillDetail.noBots")}<//>
    <${Field} label=${t("skillDetail.filesLabel")}>${files}<//>
    <${Field} label=${t("skillDetail.importedAt")}>${when(skill.importedAt)}<//>
    ${source?.type === "github" && html`<${Field} label=${t("botSettings.skills.branch")}><span class="mono">${source.ref}</span><//>
      <${Field} label=${t("botSettings.skills.commit")}><span class="mono">${source.commit?.slice(0, 12)}</span><//>`}
    ${apps.length > 0 && html`<${Field} label=${t("mySkills.detail.apps")}>${apps.join(t("chat.use.sep"))}<//>`}
    ${skill.prev && html`<${Field} label=${t("mySkills.detail.prev")}>${when(skill.prev.savedAt)}<//>`}
    ${completed.length > 0 && html`<${Field} label=${t("skillLib.detail.completed")}>${completed.join(t("chat.use.sep"))}<//>`}
    <${Field} wide label=${t("skillDetail.location")}>${skill.location && html`<div class="sd-path"><${PathLine} text=${skill.location} /><${CopyText} key=${skill.location} text=${skill.location} /></div>`}<//>
  </dl>`;
}

/** 描述：最多三行，放不下才有「展开」；收起后标题留在看得见的地方 */
function Description({ text }) {
  const body = useRef(null);
  const head = useRef(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el || open) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [text, open]);
  const toggle = () => {
    setOpen(!open);
    if (open) requestAnimationFrame(() => head.current?.scrollIntoView({ block: "nearest" }));
  };
  return html`<section class="sd-sec">
    <h3 ref=${head}>${t("skillDetail.description")}</h3>
    ${text
      ? html`<p class=${`sd-desc selectable${open ? "" : " clamp"}`} id="skill-desc" ref=${body}>${text}</p>
        ${(long || open) && html`<button type="button" class="text sd-more" aria-expanded=${open} aria-controls="skill-desc" onClick=${toggle}>${t(open ? "skillDetail.collapse" : "skillDetail.expand")}</button>`}`
      : html`<p class="sd-none">${t("skillDetail.noDescription")}</p>`}
  </section>`;
}

/** 有现成的口令才有这一块；模型不能自己用的技能说明怎么用 */
function Example({ skill }) {
  if (skill.modelInvocable === false) return html`<section class="sd-try"><h3>${t("skillDetail.try")}</h3><p class="selectable">${t("botSettings.skills.manualOnly", { name: skill.name })}</p></section>`;
  if (!skill.example) return null;
  return html`<section class="sd-try"><h3>${t("skillDetail.try")}</h3><${TextLine} text=${skill.example} /></section>`;
}

const openLink = (e) => {
  e.preventDefault();
  const url = e.currentTarget.href;
  if (/^(https?|mailto):/i.test(url)) openGithub(url);
};

const Plain = ({ text, note }) => html`${note && html`<p class="sd-note" role="status">${t("skillDetail.formatIssue")}</p>`}<div class="sd-plain selectable">${text}</div>`;

/** 说明正文：按 Markdown 的阅读样式；渲染出错退回纯文本 */
function Doc({ body }) {
  const [error] = useErrorBoundary();
  if (error) return html`<${Plain} text=${body} note />`;
  return html`<div class="sd-doc selectable"><${Markdown} text=${body} still=${openLink} /></div>`;
}

function Instructions({ skill, error, onRetry }) {
  const doc = skill?.doc;
  return html`<section class="sd-sec sd-instructions">
    <h3 class="sd-title">${t("skillDetail.instructions")}</h3>
    ${error || skill?.docError ? html`<${Pending} error onRetry=${onRetry} />`
      : !skill ? html`<${Pending} />`
      : !doc?.body.trim() ? html`<p class="sd-none">${t("skillDetail.noInstructions")}</p>`
      : doc.format === "text" ? html`<${Plain} text=${doc.body} note />`
      : html`<${Doc} key=${doc.body} body=${doc.body} />`}
  </section>`;
}

export function SkillDetailHost() {
  useLang();
  const req = useStore(skillDetail);
  return req ? html`<${SkillDetail} key=${req.at} req=${req} />` : null;
}

function SkillDetail({ req }) {
  const [skill, setSkill] = useState(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState("");
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const load = async () => {
    setError(false);
    try {
      const s = await fetchSkillDetail(req.botId, req.name, req.kind, req.id);
      if (!alive.current) return;
      // 技能已删除，或已从这个机器人移除：只提示，不留着空详情
      if (!s) {
        closeSkillDetail();
        return toast(t("mySkills.activity.gone"));
      }
      setSkill(s);
    } catch (e) {
      if (!alive.current) return;
      if (e?.status === 404) {
        closeSkillDetail();
        return toast(t("mySkills.activity.gone"));
      }
      setError(true);
    }
  };
  useEffect(() => void load(), []);
  // 还没读到时用列表里已有的字段；读失败时也留着
  const shown = skill || req.seed || { name: req.name };
  const known = !!skill || !!req.seed;
  const close = () => !busy && closeSkillDetail();
  const mine = !!skill && !skill.libraryItem && kindOf(skill) === "mine";
  const manage = mine && !!req.manage;
  const refresh = () => {
    if (req.botId) loadBotSkills(req.botId).catch(() => {});
    req.onChanged?.();
  };
  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      failed(e);
    }
    if (alive.current) setBusy("");
  };
  const exportZip = () => run("export", async () => {
    if (skill.kept > 0 && !(await confirmSheet({ title: t("mySkills.detail.export"), body: t("mySkills.detail.exportBody", { count: skill.kept }), confirmLabel: t("mySkills.detail.exportAnyway") }))) return;
    const a = document.createElement("a");
    a.href = `/amb/api/my-skills/${encodeURIComponent(skill.name)}/export`;
    a.download = `${skill.name}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast(t("mySkills.detail.exported"));
  });
  const restore = () => run("restore", async () => {
    await api(`/my-skills/${encodeURIComponent(skill.name)}/restore`, { method: "POST", body: {} });
    await load();
    toast(t("mySkills.detail.restored"));
    refresh();
  });
  const remove = () => run("delete", async () => {
    const rules = skill.rules || 0;
    if (!(await confirmSheet({ title: t("mySkills.detail.deleteTitle", { name: skill.title || skill.name }), body: rules ? t("mySkills.detail.deleteBodyRules", { count: rules }) : t("mySkills.detail.deleteBody"), confirmLabel: t("mySkills.detail.delete"), danger: true }))) return;
    await api(`/my-skills/${encodeURIComponent(skill.name)}`, { method: "DELETE" });
    toast(t("mySkills.detail.deleted", { name: skill.title || skill.name }));
    closeSkillDetail();
    refresh();
  });
  const name = shown.title || shown.name;
  const head = html`<span class="skill-detail-title"><span>${name}</span>${shown.name && shown.name !== name && html`<span class="skill-file">${shown.name}</span>`}</span>`;
  const footer = manage && html`
    <${Button} variant="danger" class="skill-delete" loading=${busy === "delete"} disabled=${!!busy} onClick=${remove}>${t("mySkills.detail.delete")}<//>
    <span class="grow"></span>
    ${skill.prev && html`<${Button} loading=${busy === "restore"} disabled=${!!busy} onClick=${restore}><${Icon} name="refresh" size="sm" />${t("mySkills.detail.restore")}<//>`}
    <${Button} loading=${busy === "export"} disabled=${!!busy} onClick=${exportZip}>${t("mySkills.detail.export")}<//>`;
  return html`<${Sheet} framed title=${head} label=${name} bodyLabel=${name} onClose=${close} class="skill-detail" footer=${footer}>
    ${skill ? html`<${Fields} skill=${skill} />` : html`<${Pending} error=${error} onRetry=${load} />`}
    ${mine && skill.unverified && html`<p class="hint sd-unverified"><span class="badge skill-unverified">${t("mySkills.list.unverified")}</span> ${t("mySkills.detail.unverified")}</p>`}
    ${known && html`<${Description} text=${(shown.summary || shown.description || "").trim()} />`}
    ${skill && html`<${Example} skill=${skill} />`}
    <${Instructions} skill=${skill} error=${error && !skill} onRetry=${load} />
    ${manage && html`<p class="hint skill-export-note">${t("mySkills.detail.exportNote")}</p>`}
  <//>`;
}
