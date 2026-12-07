// 设置 › 数据导入（PRD 2026-11-25 R4–R8）：从这台电脑复制 WorkBuddy 的定时任务和记忆。其他应用一律「即将支持」。
// 技能不在这里导入，只有一个去「我的技能库」的入口。WorkBuddy 的读取方式没核实之前（source.confirmed 为 false）
// 只写「导入方式确认中」，不检测、没有数量、没有导入按钮。接口见 src/web/routes/data-import.ts。
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { html, Button, Icon, MenuButton, Sheet, Skeleton, Spinner } from "./ui.js";
import { api } from "../lib/api.js";
import { failed, toast } from "../lib/store.js";
import { fmtSep } from "../lib/format.js";
import { has, t } from "../lib/i18n.js";
import { newRequestId, openMyLibrary } from "../lib/my-library.js";
import { ruleFocus, rulesChanged } from "../lib/scheduled.js";

const OTHERS = ["qwen", "claude", "codex", "doubao"];
const RANGES = ["all", "30", "14", "7"];
const POLL_MS = 500;

/** 去「我的技能库」时记下滚到哪，回来还在那里 */
let backTo = 0;

const kb = (bytes) => (bytes === null ? t("dataImport.sizeUnknown") : `${Math.max(1, Math.ceil(bytes / 1024))} KB`);
const reason = (r) => (has(`dataImport.reason.${r}`) ? t(`dataImport.reason.${r}`) : t("dataImport.reason.write"));
const reasonList = (list) => list.map((x) => (x.count > 1 ? t("dataImport.reasonCount", { reason: reason(x.reason), count: x.count }) : reason(x.reason))).join(t("chat.use.sep"));
const errorText = (e) => (e?.data?.code === "source" ? reason(e.data.reason) : has(`dataImport.error.${e?.data?.code}`) ? t(`dataImport.error.${e.data.code}`) : e?.message || t("common.error"));

/** 一类最近一批的结果：数量、原因、查看和重试 */
function Result({ batch, onView, onRetry }) {
  const n = (key, count) => t(`dataImport.result.${key}`, { count });
  const parts = [n("added", batch.added), n("duplicate", batch.duplicate), batch.unsupported > 0 && n("unsupported", batch.unsupported), n("failed", batch.failed), batch.canceled > 0 && n("canceled", batch.canceled)];
  return html`<div class="di-result" role="status">
    <div class="di-result-text">
      <p>${parts.filter(Boolean).join(" · ")} <span class="hint">${fmtSep(batch.at)}</span></p>
      ${batch.stopped && html`<p class="hint">${t(`dataImport.stopped.${batch.stopped}`)}</p>`}
      ${batch.failedReasons.length > 0 && html`<p class="hint">${t("dataImport.failedBecause", { reasons: reasonList(batch.failedReasons) })}${batch.kind === "tasks" && batch.added > 0 ? ` ${t("dataImport.keptOff")}` : ""}</p>`}
      ${batch.unsupportedReasons.length > 0 && html`<p class="hint">${t("dataImport.unsupportedBecause", { reasons: reasonList(batch.unsupportedReasons) })}</p>`}
    </div>
    <div class="di-actions">
      ${batch.targets.length > 0 && html`<${Button} size="sm" onClick=${() => onView(batch)}>${t(batch.kind === "tasks" ? "dataImport.viewTasks" : "dataImport.viewAboutMe")}<//>`}
      ${batch.retryable && html`<${Button} size="sm" onClick=${() => onRetry(batch)}>${t("dataImport.retryFailed")}<//>`}
    </div>
  </div>`;
}

/** 一类（任务 / 记忆）：状态、数量、导入数据、进度、结果 */
function Category({ kind, summary, batch, checking, busy, onImport, onCancel, onView, onRetry }) {
  const running = batch?.state === "running";
  const fresh = kind === "tasks" ? summary.fresh : summary.found ? summary.left : 0;
  const known = fresh !== undefined;
  const can = kind === "tasks" ? fresh > 0 : summary.found && (!known || fresh > 0);
  const had = kind === "tasks" ? summary.imported > 0 : summary.found;
  const status = running ? "importing" : batch?.failed > 0 ? "partial" : can ? "available" : batch || had ? "done" : "notFound";
  const line = kind === "tasks"
    ? can ? t("dataImport.tasksReady", { count: fresh }) : had ? t("dataImport.nothingNew") : t("dataImport.notDetected")
    : !summary.found ? t("dataImport.notDetected") : !known ? t("dataImport.memoriesUnread") : can ? t("dataImport.memoriesReady", { count: fresh }) : t("dataImport.nothingNew");
  return html`<section class="di-cat" data-kind=${kind} aria-label=${t(`dataImport.kind.${kind}`)}>
    <div class="di-cat-head">
      <div class="who">
        <div class="name">${t(`dataImport.kind.${kind}`)} <span class="di-status">${t(`dataImport.status.${status}`)}</span></div>
        <div class="sub wrap" aria-live="polite">${checking ? t("dataImport.checkingResult") : running ? t("dataImport.progress", { done: batch.done, total: batch.total }) : line}</div>
        ${!running && summary.updates > 0 && html`<div class="sub wrap">${t("dataImport.updates", { count: summary.updates })}</div>`}
        ${!running && summary.unsupported > 0 && html`<div class="sub wrap">${t("dataImport.unsupportedCount", { count: summary.unsupported })}</div>`}
        ${!running && summary.removed > 0 && html`<div class="sub wrap">${t("dataImport.removedCount", { count: summary.removed })} <button type="button" class="text" disabled=${busy} onClick=${() => onImport(kind, true)}>${t("dataImport.again")}</button></div>`}
      </div>
      <div class="di-actions">
        ${checking ? html`<${Spinner} />`
          : running ? html`<${Button} size="sm" onClick=${() => onCancel(batch)}>${t("dataImport.cancelImport")}<//>`
          : can && html`<${Button} size="sm" disabled=${busy} aria-label=${t("dataImport.importLabel", { kind: t(`dataImport.kind.${kind}`) })} onClick=${() => onImport(kind, false)}>${t("dataImport.import")}<//>`}
      </div>
    </div>
    ${batch && !running && !checking && html`<${Result} batch=${batch} onView=${onView} onRetry=${onRetry} />`}
  </section>`;
}

/** 读这一类的预览：读不了说原因，可以重试 */
function usePreview(sid, kind, again) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = () => {
    setError("");
    setData(null);
    api(`/data-import/scans/${sid}/preview`, { method: "POST", body: { kind, again } }).then(setData, (e) => setError(errorText(e)));
  };
  useEffect(load, []);
  return { data, error, load };
}

const Loading = ({ error, onRetry }) => (error ? html`<p class="di-note" role="alert">${error} <button type="button" class="text" onClick=${onRetry}>${t("dataImport.retry")}</button></p>` : html`<p class="di-note" role="status"><${Spinner} /> ${t("dataImport.reading")}</p>`);

/** 任务：目标机器人、范围、导入后全部关闭 */
function TaskDialog({ sid, again, bots, machine, source, onClose, onStart }) {
  const { data, error, load } = usePreview(sid, "tasks", again);
  const [bot, setBot] = useState("");
  const [range, setRange] = useState(again ? "all" : "30");
  const [busy, setBusy] = useState(false);
  const count = data?.ranges[range].count || 0;
  const options = [["", t("dataImport.chooseBot")], ...bots.map((b) => [b.id, b.name])];
  const start = async () => {
    if (busy) return;
    setBusy(true);
    await onStart("tasks", { preview: data.preview, bot, range });
  };
  const footer = html`<${Button} onClick=${onClose}>${t("common.cancel")}<//>
    <${Button} variant="primary" loading=${busy} disabled=${!data || !bot || !count || busy} onClick=${start}>${t("dataImport.start")}<//>`;
  return html`<${Sheet} framed title=${t("dataImport.taskTitle")} onClose=${onClose} class="di-sheet" footer=${footer}>
    <p class="di-note">${t("dataImport.from", { app: source })} · ${t("dataImport.host", { machine })}</p>
    <p class="di-note">${t("dataImport.taskNote")}</p>
    <div class="di-target"><span>${t("dataImport.targetBot")}</span><${MenuButton} label=${t("dataImport.targetBot")} value=${bot} options=${options} onChange=${setBot} /></div>
    ${!data ? html`<${Loading} error=${error} onRetry=${load} />` : html`
      <fieldset class="di-ranges"><legend class="sr-only">${t("dataImport.taskTitle")}</legend>
        ${RANGES.map((r) => html`<label key=${r} class=${`di-range${range === r ? " on" : ""}`}><input type="radio" name="di-range" value=${r} checked=${range === r} onChange=${() => setRange(r)} />
          <span><b>${t(`dataImport.range.${r}`)}</b><small>${t("dataImport.taskCount", { count: data.ranges[r].count })}${data.ranges[r].count > 0 ? ` · ${kb(data.ranges[r].bytes)}` : ""}</small></span></label>`)}
      </fieldset>
      <p class="di-strong">${t("dataImport.allOff")}</p>
      <p class="di-note">${t("dataImport.rangeNote")}</p>
      ${data.undated > 0 && html`<p class="di-note">${t("dataImport.undated")}</p>`}
      ${data.updates > 0 && html`<p class="di-note">${t("dataImport.updates", { count: data.updates })}</p>`}
      ${(data.imported > 0 || data.secrets > 0) && html`<p class="di-note">${[data.imported > 0 && t("dataImport.excludedImported", { count: data.imported }), data.secrets > 0 && t("dataImport.excludedSecrets", { count: data.secrets })].filter(Boolean).join(" · ")}</p>`}
      ${data.unsupported.length > 0 && html`<details class="di-more"><summary>${t("dataImport.unsupportedCount", { count: data.unsupported.length })}</summary>
        <ul>${data.unsupported.map((u, i) => html`<li key=${i}>${u.title || t("dataImport.untitled")} · ${reason(u.reason)}</li>`)}</ul></details>`}`}
  <//>`;
}

/** 记忆：逐条核对，默认一条不选；放不下的不能选 */
function MemoryDialog({ sid, again, machine, source, onClose, onStart }) {
  const { data, error, load } = usePreview(sid, "memories", again);
  const [picked, setPicked] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const used = useMemo(() => (data ? data.items.filter((i) => picked.has(i.key)).reduce((n, i) => n + i.size, 0) : 0), [data, picked]);
  const left = data ? data.room - used : 0;
  const toggle = (key) => setPicked((set) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
  const start = async () => {
    if (busy) return;
    setBusy(true);
    await onStart("memories", { preview: data.preview, keys: [...picked] });
  };
  const footer = html`<${Button} onClick=${onClose}>${t("common.cancel")}<//>
    <${Button} variant="primary" loading=${busy} disabled=${!picked.size || busy} onClick=${start}>${t("dataImport.importSelected")}<//>`;
  const item = (i) => {
    const on = picked.has(i.key);
    const full = !on && i.size > left;
    const off = i.state === "exists" || i.state === "tooLong" || full;
    const note = i.state === "exists" ? t("dataImport.exists") : i.state === "tooLong" ? t("dataImport.tooLong") : full ? t("dataImport.noRoom") : i.state === "review" ? t("dataImport.review") : t("dataImport.candidate");
    return html`<li key=${i.key}><label class=${`di-mem${off ? " off" : ""}`}><input type="checkbox" checked=${on} disabled=${off} onChange=${() => toggle(i.key)} />
      <span><span class="di-mem-text">${i.text}</span><small>${note}</small>${i.existing && i.existing !== i.text && html`<small>${t("dataImport.existing", { text: i.existing })}</small>`}<small class="di-where">${i.location}</small></span></label></li>`;
  };
  return html`<${Sheet} framed title=${t("dataImport.memoryTitle")} onClose=${onClose} class="di-sheet" footer=${footer}>
    <p class="di-note">${t("dataImport.from", { app: source })} → ${t("dataImport.toAboutMe")} · ${t("dataImport.host", { machine })}</p>
    <p class="di-note">${t("dataImport.memoryNote")}</p>
    ${!data ? html`<${Loading} error=${error} onRetry=${load} />`
      : !data.items.length ? html`<p class="di-note">${t("dataImport.noCandidates")}</p>`
      : html`<ul class="di-mems">${data.items.map(item)}</ul>`}
    ${data?.secrets > 0 && html`<p class="di-note">${t("dataImport.excludedSecrets", { count: data.secrets })}</p>`}
    <p class="di-strong">${t("dataImport.mayUse")}</p>
    <p class="di-note" aria-live="polite">${picked.size ? t("dataImport.selected", { count: picked.size }) : t("dataImport.noneSelected")}</p>
  <//>`;
}

/** 设置 › 数据导入 */
export function DataImportPane({ bots = [] }) {
  const [info, setInfo] = useState(null);
  const [scan, setScan] = useState(null);
  const [batches, setBatches] = useState({});
  const [checking, setChecking] = useState({});
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState(null);
  const live = useRef(true);
  const scanRef = useRef(null);
  scanRef.current = scan;
  // 上一次检测到的：再检测时先留着（按钮先不能点），不让结果闪没
  const last = useRef(null);
  if (scan?.state === "done") last.current = scan.status === "ready" ? scan : null;

  const load = async () => {
    const d = await api("/data-import");
    if (!live.current) return null;
    setInfo(d);
    setBatches(d.batches);
    if (Object.keys(d.batches).length) setOpen(true);
    return d;
  };
  const startScan = () => api("/data-import/scans", { method: "POST", body: {} }).then((r) => live.current && setScan(r.scan), (e) => live.current && failed(errorText(e)));
  /** 记下一批的进度；做完了再检测一次，数量跟着变 */
  const adopt = (batch) => {
    if (!live.current) return;
    setBatches((m) => ({ ...m, [batch.kind]: batch }));
    if (batch.state !== "done") return;
    if (batch.kind === "tasks") rulesChanged();
    startScan();
  };
  /** 重新检测：没核实过的只重新看一遍状态 */
  const recheck = async () => {
    try {
      const d = await load();
      if (d?.available && d.source.confirmed) await startScan();
    } catch (e) {
      if (live.current) failed(e);
    }
  };
  useEffect(() => {
    recheck();
    return () => {
      live.current = false;
      // 离开页面：停下没做完的检测；已经提交的批次不取消
      const s = scanRef.current;
      if (s?.state === "scanning") api(`/data-import/scans/${s.id}/cancel`, { method: "POST", body: {} }).catch(() => {});
    };
  }, []);
  useEffect(() => {
    if (!info || !backTo) return;
    const top = backTo;
    backTo = 0;
    requestAnimationFrame(() => document.querySelector('[data-screen="settings"]')?.scrollTo(0, top));
  }, [!!info]);
  useEffect(() => {
    if (scan?.state !== "scanning") return;
    const timer = setInterval(() => api(`/data-import/scans/${scan.id}`).then((r) => live.current && setScan(r.scan), () => live.current && setScan({ ...scan, state: "done", status: "unsupported" })), 300);
    return () => clearInterval(timer);
  }, [scan?.id, scan?.state]);
  // 正在导入的批次：跟着进度
  const running = Object.values(batches).filter((b) => b.state === "running").map((b) => b.id).join();
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => running.split(",").forEach((id) => api(`/data-import/batches/${id}`).then((r) => adopt(r.batch), () => {})), POLL_MS);
    return () => clearInterval(timer);
  }, [running]);

  /** 没收到回应：先按请求号查那一批，查到了就是它，确认没有才算没提交 */
  const settle = async (kind, requestId) => {
    setChecking((m) => ({ ...m, [kind]: true }));
    for (let i = 0; live.current; i++) {
      try {
        const { batch } = await api(`/data-import/batches/${requestId}`);
        adopt(batch);
        break;
      } catch (e) {
        if (e?.status === 404) {
          if (live.current) toast(t("dataImport.notStarted"), "err");
          break;
        }
        await new Promise((r) => setTimeout(r, Math.min(5000, 500 * 2 ** i)));
      }
    }
    if (live.current) setChecking((m) => ({ ...m, [kind]: false }));
  };
  const submit = async (kind, path, body) => {
    const requestId = newRequestId();
    setDialog(null);
    try {
      const { batch } = await api(path, { method: "POST", body: { ...body, requestId } });
      adopt(batch);
    } catch (e) {
      // 服务端明确说没做的：说原因；其余结果不明，先核对
      if (e?.data?.code) {
        failed(errorText(e));
        if (["stale", "scope", "not_found"].includes(e.data.code)) recheck();
      } else await settle(kind, requestId);
    }
  };
  const start = (kind, body) => submit(kind, `/data-import/scans/${scan.id}/import`, body);
  const retry = (batch) => submit(batch.kind, `/data-import/batches/${batch.id}/retry`, {});
  const cancel = (batch) => api(`/data-import/batches/${batch.id}/cancel`, { method: "POST", body: {} }).catch(failed);
  const pick = async () => {
    try {
      const r = await api(`/data-import/scans/${scan.id}/pick`, { method: "POST", body: {} });
      setScan(r.scan);
      if (r.status === "too_broad" || r.status === "missing") toast(t(`dataImport.pick.${r.status}`), "err");
    } catch (e) {
      failed(errorText(e));
    }
  };
  const viewResult = (batch) => {
    if (batch.kind === "memories") return (location.hash = "/settings/aboutMe");
    ruleFocus.set({ id: batch.targets[0], botId: batch.botId, at: Date.now() });
    location.hash = "/scheduled";
  };
  const goSkills = () => {
    backTo = document.querySelector('[data-screen="settings"]')?.scrollTop || 0;
    openMyLibrary();
  };

  if (!info) return html`<div class="list"><div class="row"><${Skeleton} w="45%" /></div><div class="row"><${Skeleton} w="60%" /></div></div>`;
  const confirmed = info.available && info.source.confirmed;
  const scanning = confirmed && (!scan || scan.state === "scanning");
  const ready = confirmed && !!last.current;
  const shown = last.current;
  const summary = ready
    ? [
        shown.tasks.fresh > 0 && t("dataImport.homeTasks", { count: shown.tasks.fresh }),
        shown.memories.found && (shown.memories.left === undefined ? t("dataImport.homeMemoriesUnread") : shown.memories.left > 0 && t("dataImport.homeMemories", { count: shown.memories.left })),
      ].filter(Boolean).join(" · ") || t("dataImport.nothingNew")
    : "";
  const line = !info.available ? t("dataImport.wrongDevice") : !confirmed ? t("dataImport.unconfirmed") : ready ? summary : scanning ? t("dataImport.checking") : t(`dataImport.found.${scan.status || "unsupported"}`);
  const anyRunning = !!running || Object.values(checking).some(Boolean);
  const userBots = bots.filter((b) => b.origin !== "catalog");
  return html`<div class="data-import">
    <p class="set-note">${t("dataImport.desc")}</p>
    <div class="list"><div class="row"><div class="who"><div class="name">${t("dataImport.skills")}</div></div><div class="ctl"><${Button} onClick=${goSkills}>${t("dataImport.goSkills")}<//></div></div></div>
    <div class="di-bar"><span class="hint">${t("dataImport.scanNote")}</span><${Button} size="sm" loading=${scanning} disabled=${!info.available || scanning} onClick=${recheck}>${t(scanning ? "dataImport.checking" : "dataImport.recheck")}<//></div>
    <div class="list di-source" data-source="workbuddy">
      ${ready
        ? html`<button type="button" class="row di-head" aria-expanded=${open} onClick=${() => setOpen(!open)}><span class="who"><span class="name">${info.source.name}</span><span class="sub wrap">${line}</span></span><${Icon} name=${open ? "chevDown" : "chevRight"} size="sm" /></button>`
        : html`<div class="row"><div class="who"><div class="name">${info.source.name}</div><div class="sub wrap" role="status">${line}</div></div>
            ${confirmed && !scanning && scan.status === "missing" && html`<div class="ctl">${info.picker && html`<${Button} size="sm" onClick=${pick}>${t("dataImport.chooseFolder")}<//>`}<${Button} size="sm" onClick=${recheck}>${t("dataImport.recheck")}<//></div>`}</div>`}
      ${ready && open && html`<div class="di-cats">${["tasks", "memories"].map((kind) => html`<${Category} key=${kind} kind=${kind} summary=${shown[kind]} batch=${batches[kind]} checking=${checking[kind]} busy=${anyRunning || scanning}
          onImport=${(k, again) => setDialog({ kind: k, again })} onCancel=${cancel} onView=${viewResult} onRetry=${retry} />`)}
        <p class="hint">${t("dataImport.readNote")}</p></div>`}
    </div>
    ${OTHERS.map((id) => html`<div class="list" key=${id} data-source=${id}><div class="row"><div class="who"><div class="name">${t(`dataImport.app.${id}`)}</div></div><div class="ctl"><span class="di-soon">${t("dataImport.soon")}</span></div></div></div>`)}
    <p class="hint">${t("dataImport.otherApps")}</p>
    ${dialog?.kind === "tasks" && html`<${TaskDialog} sid=${scan.id} again=${dialog.again} bots=${userBots} machine=${info.machine} source=${info.source.name} onClose=${() => setDialog(null)} onStart=${start} />`}
    ${dialog?.kind === "memories" && html`<${MemoryDialog} sid=${scan.id} again=${dialog.again} machine=${info.machine} source=${info.source.name} onClose=${() => setDialog(null)} onStart=${start} />`}
  </div>`;
}
