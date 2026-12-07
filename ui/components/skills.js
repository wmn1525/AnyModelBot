import { useEffect, useRef, useState } from "preact/hooks";
import { html, Button, Icon, Sheet, Switch, Skeleton } from "./ui.js";
import { OneLine } from "./full-text.js";
import { api, uploadSkillZip } from "../lib/api.js";
import { confirmSheet, failed, saved } from "../lib/store.js";
import { t, has } from "../lib/i18n.js";
import { fold } from "../lib/text-fold.js";
import { installedExample, loadBotSkills, setBotSkills, skillReady, skillReadyToast, useBotSkills } from "../lib/usage.js";
import { CHIPS, LIST_FOLD_AT, LIST_SEARCH_AT, chipCounts, inChip, kindOf, matches, openSkillDetail, skillsFilter, sortSkills } from "../lib/my-skills.js";
import { openLibraryAdd, openLocalImport, reasonText } from "../lib/my-library.js";
import { useLang } from "../lib/i18n.js";

// 名字被「我的技能」占用（R9）：说是哪个「我的技能」
const errorText = (e) => e?.data?.code === "mine_name" ? t("mySkills.list.mineName", { name: e.data.name || "", title: e.data.title || "" })
  : has(`botSettings.skills.errors.${e?.data?.code}`) ? t(`botSettings.skills.errors.${e.data.code}`)
  : ["name_on", "bot_full", "in_use"].includes(e?.data?.code) ? reasonText(e.data.code) : e?.message || t("common.error");

/** 名字旁的轻量来源标签（仓库、位置这些在详情里） */
const sourceTag = (skill) => t(`botSettings.skills.tag.${kindOf(skill)}`);

/**
 * 名字旁的生效状态：已生效 / 当前任务结束后生效（这次任务还用原来的配置，开和关都一样） / 加载中。
 * 稳定关着的不写
 */
function StateBadge({ skill }) {
  const state = skill.closing ? "waiting" : skill.enabled ? skill.state : "";
  if (!["active", "waiting", "loading"].includes(state)) return null;
  return html`<span class=${`badge ${state === "active" ? "ok" : "warn"} skill-state`}>${t(`botSettings.skills.state.${state}`)}</span>`;
}

/**
 * 机器人设置的技能区：一个列表，导入的技能和「我的技能」在一起（每个机器人都列出全部「我的技能」，在这里打开的算开着）。
 * 开着的在前、关着的在后，组内按显示的名字排；超过 10 个时顶上出搜索框和筛选胶囊，选「全部」且不在搜索时先显示 20 个。
 * 「我的技能」的行：「查看」「管理」和开关（只影响这个机器人）；其他来源：「查看」「删除」和开关。
 * 一行两层（PRD 2026-11-25 R3）：名字、状态、来源标签，下面至多一句描述；示例口令、仓库这些在详情里。
 * 开关是保存下来的下一任务配置：保存时这一行不能再切，没保存上恢复原值并在行里说一句。
 */
export function Skills({ botId, botName = "", onBrowse }) {
  const lang = useLang();
  const base = `/bots/${encodeURIComponent(botId)}/skills`;
  // 和加号菜单共用一份清单（lib/usage.js）：有还没生效的会自己刷新，状态跟着变
  const skills = useBotSkills(botId);
  const setSkills = (list) => setBotSkills(botId, list);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState(null);
  const [fresh, setFresh] = useState("");
  // 正在保存的那一行、没保存上的那些行（按行的 key）
  const [saving, setSaving] = useState("");
  const [unsaved, setUnsaved] = useState(() => new Set());
  const [q, setQ] = useState("");
  const [chip, setChip] = useState("all");
  const [all, setAll] = useState(false);
  const input = useRef(null);
  const working = useRef(false);
  useEffect(() => {
    setError("");
    setQ("");
    setAll(false);
    // 「管理我的技能」（草稿卡上满 100 个时）：打开时筛选「我的技能」
    const pre = skillsFilter.get();
    setChip(pre && pre.botId === botId ? pre.chip : "all");
    if (pre) skillsFilter.set(null);
    loadBotSkills(botId).catch((e) => setError(errorText(e)));
  }, [botId]);
  // 刚导入的那一行亮一下、滚到眼前（成功提示里的「试试这样说」就在这一行上）
  useEffect(() => {
    if (!fresh) return;
    requestAnimationFrame(() => document.querySelector(`.skill-list [data-skill="${CSS.escape(fresh)}"]`)?.scrollIntoView({ block: "nearest" }));
    const timer = setTimeout(() => setFresh(""), 2400);
    return () => clearTimeout(timer);
  }, [fresh]);
  const run = async (fn) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try { await fn(); } catch (e) { failed(errorText(e)); }
    finally { working.current = false; setBusy(false); }
  };
  const reload = () => run(async () => { const r = await api(base); setSkills(r.skills); setError(""); });
  const select = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return failed(t("botSettings.skills.errors.too_large"));
    run(async () => { const r = await uploadSkillZip(base + "/preview", file); setDetail({ ...r.skill, file }); });
  };
  const install = () => run(async () => {
    const q = detail.replaces ? `?replaces=${encodeURIComponent(detail.replaces)}` : "";
    const r = await uploadSkillZip(base + q, detail.file);
    setSkills(r.skills);
    setError("");
    const added = r.skills.find((x) => x.name === detail.name);
    setDetail(null);
    // 写明什么时候能用：已生效 / 当前任务结束后 / 加载中（加载完之前不说已经可用；变成已生效后提示里的说法跟着换）；
    // 下面一行示例和「填入输入框」「复制」。填入时切到这个机器人的对话（它最近的那条）再填
    const name = added?.title || detail.name;
    skillReadyToast((state) => t(`botSettings.skills.imported.${state}`, { name }), added ? skillReady(added) : "loading", botId, detail.name, installedExample(added || detail, name));
    setFresh(detail.name);
  });
  const keyOf = (skill) => (skill.library ? `l:${skill.library.id}` : `${kindOf(skill) === "mine" ? "m" : "s"}:${skill.name}`);
  const markUnsaved = (key, on) => setUnsaved((set) => {
    const next = new Set(set);
    if (on) next.add(key);
    else next.delete(key);
    return next;
  });
  const toggle = async (skill, enabled) => {
    if (saving || working.current) return;
    const key = keyOf(skill);
    setSaving(key);
    markUnsaved(key, false);
    try {
      // 库里的条目：只改这个机器人的开关（同名已开着、容量满了就说原因，不自动关别的）
      const r = skill.library
        ? await api(`/skill-library/items/${encodeURIComponent(skill.library.id)}/bots/${encodeURIComponent(botId)}`, { method: "PUT", body: { on: enabled } })
        : await api(`${base}/${encodeURIComponent(skill.name)}`, { method: "PUT", body: { enabled } });
      setSkills(r.skills);
      saved();
    } catch (e) {
      // 「我的技能」打开时重名：这个机器人上已有同名的技能
      if (kindOf(skill) === "mine" && e?.data?.code === "reserved_name") failed(t("mySkills.list.nameTaken", { bot: botName, name: skill.name }));
      // 有明确原因的（同名、容量、已不在）照原因说；其余是没保存上
      else if (e?.data?.code) failed(errorText(e));
      else markUnsaved(key, true);
      // 以实际保存的为准（可能已经保存上，只是没收到回应）
      await loadBotSkills(botId).then((list) => {
        const now = (list || []).find((x) => keyOf(x) === key);
        if (now && now.enabled === enabled) markUnsaved(key, false);
      }).catch(() => {});
    } finally {
      setSaving("");
      // 保存时开关是禁用的，焦点会丢：还在页面空处就还给这一行的开关
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (document.activeElement === document.body) document.querySelector(`.skill-list [data-row="${CSS.escape(key)}"] [role=switch]`)?.focus({ preventScroll: true });
      }));
    }
  };
  const remove = (skill) => run(async () => {
    if (!await confirmSheet({ title: t("botSettings.skills.removeTitle", { name: skill.name }), body: t("botSettings.skills.removeBody"), confirmLabel: t("common.delete"), danger: true })) return;
    const r = await api(`${base}/${encodeURIComponent(skill.name)}`, { method: "DELETE" });
    setSkills(r.skills);
    saved();
  });
  const view = (skill, manage = false) => {
    const seed = { name: skill.name, title: skill.title, summary: skill.summary, description: skill.description };
    if (skill.library) return openSkillDetail({ botId, name: skill.name, kind: "library", id: skill.library.id, seed });
    openSkillDetail({ botId, name: skill.name, kind: kindOf(skill) === "mine" ? "mine" : "imported", manage, seed });
  };
  const close = () => { if (!working.current) setDetail(null); };

  // —— 排序、搜索、筛选、折叠 ——
  const sorted = sortSkills(skills || [], lang);
  const searching = sorted.length > LIST_SEARCH_AT;
  const needle = searching ? fold(q.trim()) : "";
  const counts = chipCounts(sorted, needle);
  // 选中的胶囊没了（数量为 0 不显示）：回到「全部」
  const cur = searching && chip !== "all" && counts[chip] > 0 ? chip : "all";
  const rows = sorted.filter((s) => (!searching || (inChip(s, cur) && matches(s, needle))));
  const folded = searching && cur === "all" && !needle && !all && rows.length > LIST_FOLD_AT;
  const shown = folded ? rows.slice(0, LIST_FOLD_AT) : rows;
  useEffect(() => {
    // 删到 10 个及以下：搜索和胶囊消失并清空
    if (!searching && (q || chip !== "all")) { setQ(""); setChip("all"); }
  }, [searching]);

  const row = (skill) => {
    const mine = kindOf(skill) === "mine";
    const lib = !!skill.library;
    const key = keyOf(skill);
    const name = skill.title || skill.name;
    const desc = (skill.summary || skill.description || "").trim();
    return html`<div class=${`row skill-item${fresh === skill.name ? " fresh" : ""}${skill.enabled ? "" : " skill-off"}`} key=${key} data-row=${key} data-skill=${skill.name}>
      <div class="who">
        <div class="name skill-name"><span class="skill-title">${name}</span>${mine && skill.title !== skill.name && html`<span class="skill-file">${skill.name}</span>`}<${StateBadge} skill=${skill} />${mine && skill.mine?.unverified && html`<span class="badge skill-unverified">${t("mySkills.list.unverified")}</span>`}<span class="skill-src">${sourceTag(skill)}</span></div>
        ${desc && html`<${OneLine} class="sub skill-desc" text=${desc} />`}
        ${unsaved.has(key) && html`<div class="skill-unsaved" role="alert">${t("botSettings.skills.unsaved")}</div>`}
      </div>
      <div class="ctl">
        <button type="button" class="text" aria-label=${t("botSettings.skills.viewLabel", { name })} disabled=${busy} onClick=${() => view(skill)}>${t(mine ? "mySkills.list.view" : "common.view")}</button>
        ${lib ? null : mine
          ? html`<button type="button" class="text" disabled=${busy} onClick=${() => view(skill, true)}>${t("mySkills.list.manage")}</button>`
          : html`<button type="button" class="text danger" disabled=${busy} onClick=${() => remove(skill)}>${t("common.delete")}</button>`}
        <span class="skill-switch" title=${t("mySkills.list.toggleHint", { bot: botName })}><${Switch} label=${t("botSettings.skills.enable", { name })} value=${skill.enabled} disabled=${busy || !!saving} onChange=${(v) => toggle(skill, v)} /></span>
      </div>
    </div>`;
  };
  return html`
    <div class="list-head" id="bot-skills">${t("botSettings.skills.head")}</div>
    <p class="set-note">${t("botSettings.skills.note")}</p>
    ${searching && html`<div class="skill-filter">
      <div class="search skill-search"><${Icon} name="search" size="sm" />
        <input type="search" value=${q} placeholder=${t("mySkills.list.search")} aria-label=${t("mySkills.list.search")} onInput=${(e) => setQ(e.target.value)} />
        ${q && html`<button type="button" class="text" onClick=${() => setQ("")}>${t("mySkills.list.clear")}</button>`}
      </div>
      <div class="skill-chips" role="radiogroup" aria-label=${t("mySkills.list.search")}>
        ${CHIPS.filter((c) => c === "all" || counts[c] > 0).map((c) => html`<button type="button" role="radio" aria-checked=${cur === c} class=${`chip${cur === c ? " on" : ""}`} onClick=${() => setChip(c)}>${t(`mySkills.list.chips.${c}`, { count: counts[c] })}</button>`)}
      </div>
    </div>`}
    <div class="list skill-list" aria-busy=${busy}>
      <div class="row">
        <div class="who"><div class="name">${t("botSettings.skills.import")}</div><div class="sub">${t("botSettings.skills.importSub")}</div></div>
        <div class="ctl"><input type="file" accept=".zip,application/zip" hidden ref=${input} onChange=${select} />
          ${onBrowse && html`<${Button} onClick=${onBrowse}>${t("botSettings.skills.browse")}<//>`}
          <${Button} disabled=${busy || skills === null} onClick=${() => input.current?.click()}>${busy ? t("common.loading") : t("botSettings.skills.import")}<//></div>
      </div>
      <div class="row skill-lib-row">
        <div class="who"><div class="name">${t("skillLib.title")}</div><div class="sub">${t("skillLib.botRowSub")}</div></div>
        <div class="ctl">
          <${Button} disabled=${busy} onClick=${() => openLocalImport({ botId, botName })}>${t("skillLib.importLocal")}<//>
          <${Button} disabled=${busy || skills === null} onClick=${() => openLibraryAdd({ botId, botName })}>${t("skillLib.addFromLibrary")}<//></div>
      </div>
      ${error ? html`<div class="row"><div class="who">${error}</div><${Button} disabled=${busy} onClick=${reload}>${t("common.retry")}<//></div>`
        : skills === null ? html`<div class="row"><${Skeleton} w="60%" /></div>`
        : !skills.length ? html`<div class="row"><div class="sub">${t("botSettings.skills.empty")}</div></div>`
        : !shown.length ? html`<div class="row skill-none"><div class="sub">${t("mySkills.list.noMatch", { q: q.trim() })}</div><button type="button" class="text" onClick=${() => setQ("")}>${t("mySkills.list.clearSearch")}</button></div>`
        : shown.map(row)}
      ${folded && html`<div class="row skill-more"><button type="button" class="text" onClick=${() => setAll(true)}>${t("mySkills.list.showAll", { count: rows.length })}</button></div>`}
    </div>
    ${detail && html`<${Sheet} title=${detail.name} onClose=${close}>
      <p class="body">${detail.description}</p>
      <p class="body skill-meta">${t("botSettings.skills.files", { count: detail.files, size: Math.ceil(detail.bytes / 1024) })}</p>
      <p class="body">${t(detail.replaces ? "botSettings.skills.replaceBody" : "botSettings.skills.addBody")}</p>
      ${detail.shared?.length > 0 && html`<p class="body hint">${t("skillLib.shared", { bots: detail.shared.join(t("chat.use.sep")) })}</p>`}
      <details class="skill-instructions"><summary>${t("botSettings.skills.instructions")}</summary><pre>${detail.instructions}</pre></details>
      <div class="actions">
        <${Button} disabled=${busy} data-autofocus onClick=${close}>${t("common.cancel")}<//>
        <${Button} variant="primary" disabled=${busy} onClick=${install}>${t(detail.replaces ? "botSettings.skills.replace" : "botSettings.skills.add")}<//>
      </div>
    <//>`}`;
}
