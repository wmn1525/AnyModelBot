/**
 * 数据导入的引擎（PRD 2026-11-25 R4–R8）：检测 → 预览 → 确认 → 逐项写入 → 结果。一期只有一个来源（workbuddy.ts）。
 *
 * - 检测只读元信息（不读记忆全文、不读提示词）；同一时间一次，离开页面就停。来源没核实过（confirmed 是 false）不检测。
 * - 预览才读所选那一类的内容，只在内存里；确认时按预览的条目和版本写，写之前再读一遍来源核对，变了的这一项不写。
 * - 一次一批、逐项写：任务的规则和账本同一个事务；记忆的句子和来源记录同一个文件。只追加，不改、不覆盖已有的。
 * - 账本（来源实例 + 条目 + 内容版本 → 写成了哪一条）决定重复：一样的跳过；内容变了另存一份；副本删了的不自动补回，要「重新导入」。
 * - 同一个请求号再提交返回原来那一批；进程退出后没写完的按账本核对，写进去的算成功，其余可以重试。
 * - 资料范围（这台电脑、数据目录、登录身份）或目标机器人变了：停下没写的，重新确认。
 * - 内容不进日志、不进批次记录（任务只留名称），不调用模型，不改来源。
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import type { AboutMe } from "../agent/about-me.js";
import { logger } from "../log.js";
import type { ImportItemRow, RuleOrigin, Store } from "../store/db.js";
import type { Schedule } from "../domain/schedule.js";
import { closest, hasSecret, sha, splitMemories, squash, type MemoryCandidate } from "./memories.js";
import { mapTrigger, type MapProblem } from "./schedule-map.js";
import { SourceError, type Detection, type ImportSource, type SourceTask, type TaskMeta } from "./types.js";

const log = logger("dataimport");

export type Kind = "tasks" | "memories";
export type Range = "all" | "30" | "14" | "7";
export const RANGES: Range[] = ["all", "30", "14", "7"];
const DAY = 86_400_000;
const KV = "data-import:batch:";
const KV_MEMORY = "data-import:memory:";
const KEEP_BATCHES = 20;
/** 和规则的原话、名称的上限一致：放不下就不导入，不截断提示词 */
const PROMPT_MAX = 2000;
const SESSION_TTL = 6 * 3600_000;

/** 不能导入（unsupported）的原因 */
export type SkipReason = MapProblem | "no_title" | "no_prompt" | "long_prompt" | "secret";
/** 失败的原因；能直接重试的见 RETRYABLE */
export type FailReason = "changed" | "gone" | "busy" | "denied" | "parse" | "disk" | "bot_full" | "full" | "interrupted" | "write";
const RETRYABLE = new Set<FailReason>(["busy", "denied", "gone", "parse", "disk", "bot_full", "full", "interrupted", "write"]);

export interface BatchItem {
  key: string;
  digest: string;
  title?: string;
  state: "pending" | "added" | "duplicate" | "unsupported" | "failed" | "canceled";
  reason?: SkipReason | FailReason;
  targetId?: string;
}

export interface Batch {
  id: string;
  kind: Kind;
  app: string;
  instance: string;
  folder?: string;
  botId?: string;
  botName?: string;
  scope: string;
  at: number;
  state: "running" | "done";
  /** 用户取消 · 资料范围变了 · 目标机器人没了 */
  stopped?: "canceled" | "scope" | "bot";
  again?: boolean;
  retryOf?: string;
  items: BatchItem[];
}

export class ImportError extends Error {
  constructor(readonly code: "not_found" | "unconfirmed" | "busy" | "stale" | "scope" | "bot" | "empty" | "invalid" | "source", readonly status = 409, readonly reason = "") {
    super(code);
  }
}

interface TaskItem {
  task: SourceTask;
  key: string;
  digest: string;
  at: number;
  state: "new" | "update" | "imported" | "removed" | "unsupported";
  reason?: SkipReason;
  schedule?: Schedule;
}

type Preview =
  | { id: string; kind: "tasks"; again: boolean; scope: string; items: TaskItem[] }
  | { id: string; kind: "memories"; again: boolean; scope: string; items: MemoryCandidate[]; state: Map<string, MemoryState> };

interface MemoryState {
  state: "new" | "review" | "exists" | "removed" | "tooLong";
  existing?: string;
}

interface Session {
  id: string;
  at: number;
  state: "scanning" | "done" | "canceled" | "failed";
  folder?: string;
  detection?: Detection;
  abort: AbortController;
  run?: Promise<void>;
  preview?: Preview;
}

export interface DataImportOptions {
  store: Store;
  source: ImportSource;
  aboutMe: () => AboutMe;
  /** 当前的资料范围（换宿主、换数据目录、换登录身份就变） */
  scope: () => string;
  bot: (id: string) => { name: string } | undefined;
  createTask: (o: { botId: string; title: string; instruction: string; schedule: Schedule; origin: RuleOrigin }) => { rule?: { id: string }; error?: string };
  /** 这个机器人的规则已经到上限 */
  tasksFull: (botId: string) => boolean;
  ruleExists: (id: string) => boolean;
  picker: () => ((o?: { purpose?: "skills" | "import" }) => Promise<string | undefined>) | undefined;
  now?: () => number;
}

const tick = () => new Promise<void>((r) => setImmediate(r));
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

export function taskDigest(t: SourceTask): string {
  return sha(JSON.stringify([oneLine(t.title), t.prompt.replace(/\r\n?/g, "\n").trim(), t.trigger, t.tz ?? "", t.validFrom ?? 0, t.validUntil ?? 0, t.paths ?? [], t.skills ?? [], t.connectors ?? []]));
}

/** 有效的更新时间；没有就用创建时间；都没有是 0（只归入「全部」） */
export function taskTime(t: Pick<TaskMeta, "createdAt" | "updatedAt">): number {
  const ok = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : 0);
  return ok(t.updatedAt) || ok(t.createdAt);
}

export function inRange(at: number, range: Range, now: number): boolean {
  return range === "all" || (at > 0 && at >= now - Number(range) * DAY);
}

export class DataImports {
  private sessions = new Map<string, Session>();
  private running = new Map<string, { cancel: boolean; done: Promise<void> }>();
  private readonly now: () => number;

  constructor(private o: DataImportOptions) {
    this.now = o.now ?? Date.now;
  }

  get source(): ImportSource {
    return this.o.source;
  }

  // ———————————————— 检测 ————————————————

  private session(id: string): Session {
    for (const [k, s] of this.sessions) if (this.now() - s.at > SESSION_TTL) this.sessions.delete(k);
    const s = this.sessions.get(id);
    if (!s) throw new ImportError("not_found", 404);
    s.at = this.now();
    return s;
  }

  private confirmed(): void {
    if (!this.o.source.confirmed) throw new ImportError("unconfirmed");
  }

  /** 开始检测；已经在检测就是那一次 */
  start(folder?: string) {
    this.confirmed();
    const live = [...this.sessions.values()].find((s) => s.state === "scanning" && s.folder === folder);
    if (live) return this.view(live);
    const s: Session = { id: crypto.randomBytes(12).toString("base64url"), at: this.now(), state: "scanning", ...(folder ? { folder } : {}), abort: new AbortController() };
    for (const old of this.sessions.values()) old.abort.abort();
    this.sessions.clear();
    this.sessions.set(s.id, s);
    s.run = this.o.source
      .detect({ ...(folder ? { folder } : {}), signal: s.abort.signal })
      .then((d) => {
        if (s.state === "scanning") (s.detection = d), (s.state = "done");
      })
      .catch((e) => {
        if (s.state !== "scanning") return;
        s.state = "done";
        s.detection = { status: e instanceof SourceError && e.code === "denied" ? "denied" : "unsupported" };
        if (!(e instanceof SourceError)) log.warn("detection failed", { code: (e as NodeJS.ErrnoException).code ?? (e as Error).name });
      });
    return this.view(s);
  }

  get(id: string) {
    return this.view(this.session(id));
  }

  async settled(id: string) {
    await this.session(id).run;
    return this.get(id);
  }

  /** 离开页面：停下没做完的检测 */
  cancelScan(id: string) {
    const s = this.session(id);
    if (s.state === "scanning") {
      s.state = "canceled";
      s.abort.abort();
    }
    return this.view(s);
  }

  /** 选择文件夹…：主目录、磁盘根不查；选到的位置交给适配器认 */
  async pick(id: string) {
    this.confirmed();
    this.session(id);
    const pick = this.o.picker();
    if (!pick) throw new ImportError("invalid", 400);
    const chosen = await pick({ purpose: "import" });
    if (!chosen) return { status: "canceled" as const, scan: this.get(id) };
    const real = path.resolve(chosen);
    if (!path.isAbsolute(chosen) || chosen.includes("\0")) return { status: "missing" as const, scan: this.get(id) };
    if (path.parse(real).root === real || real === path.resolve(os.homedir())) return { status: "too_broad" as const, scan: this.get(id) };
    return { status: "picked" as const, scan: this.start(real) };
  }

  private view(s: Session) {
    const d = s.detection;
    const ready = d?.status === "ready";
    return {
      id: s.id,
      state: s.state,
      at: s.at,
      ...(s.folder ? { folder: s.folder } : {}),
      ...(d ? { status: d.status } : {}),
      ...(ready ? { tasks: this.taskSummary(d), memories: this.memorySummary(d) } : {}),
    };
  }

  /** 检测时的任务数量：还没导入、能映射的；已导入、不支持的另外数 */
  private taskSummary(d: Detection) {
    const now = this.now();
    const ledger = this.ledger("tasks", d.instance ?? "");
    let fresh = 0, updates = 0, imported = 0, unsupported = 0, removed = 0;
    for (const t of d.tasks ?? []) {
      const rows = t.key ? ledger.filter((r) => r.key === t.key) : [];
      const newer = rows.length > 0 && taskTime(t) > Math.max(...rows.map((r) => r.sourceUpdatedAt));
      if (rows.length && !newer) {
        imported++;
        if (!rows.some((r) => this.o.ruleExists(r.targetId))) removed++;
      } else if (mapTrigger(t, now).problem) unsupported++;
      else {
        fresh++;
        if (newer) updates++;
      }
    }
    return { fresh, updates, imported, unsupported, removed };
  }

  /** 记忆没读之前不知道有几条；读过、文件没再变的，用上次读完剩下的条数 */
  private memorySummary(d: Detection) {
    const docs = d.memories ?? [];
    const seen = this.seen(d.instance ?? "");
    const same = !!seen && seen.print === this.print(d);
    const rows = this.o.aboutMe().imports().filter((r) => r.app === this.o.source.id && r.instance === (d.instance ?? ""));
    const removed = same ? rows.filter((r, i) => rows.findIndex((x) => x.digest === r.digest) === i && !rows.some((x) => x.digest === r.digest && this.o.aboutMe().line(x.lineId))).length : 0;
    return { found: docs.length > 0, removed, ...(same ? { left: seen!.left } : {}) };
  }

  private print(d: Detection): string {
    return sha(JSON.stringify((d.memories ?? []).map((m) => [m.location, m.bytes, m.mtime]).sort()));
  }
  private seen(instance: string): { print: string; left: number } | undefined {
    try {
      return JSON.parse(this.o.store.getKV(`${KV_MEMORY}${this.o.source.id}:${instance}`) || "null") ?? undefined;
    } catch {
      return undefined;
    }
  }

  private ledger(kind: Kind, instance: string): ImportItemRow[] {
    if (kind === "tasks") return this.o.store.listImportItems("tasks", this.o.source.id).filter((r) => r.instance === instance);
    return this.o.aboutMe().imports().filter((r) => r.app === this.o.source.id && r.instance === instance)
      .map((r) => ({ kind: "memories", app: r.app, instance: r.instance, key: r.key, digest: r.digest, targetId: r.lineId, batch: r.batch, sourceUpdatedAt: 0, createdAt: r.at }));
  }
  private exists(kind: Kind, targetId: string): boolean {
    return kind === "tasks" ? this.o.ruleExists(targetId) : !!this.o.aboutMe().line(targetId);
  }

  // ———————————————— 预览 ————————————————

  private read<T>(fn: () => Promise<T>): Promise<T> {
    return fn().catch((e) => {
      if (e instanceof SourceError) throw new ImportError("source", 409, e.code);
      throw new ImportError("source", 409, "parse");
    });
  }

  async preview(id: string, kind: Kind, again = false) {
    this.confirmed();
    const s = this.session(id);
    if (s.detection?.status !== "ready") throw new ImportError("stale");
    const opts = s.folder ? { folder: s.folder } : {};
    const pid = crypto.randomBytes(9).toString("base64url");
    const scope = this.o.scope();
    const instance = s.detection.instance ?? "";
    if (kind === "tasks") {
      const items = this.classifyTasks(await this.read(() => this.o.source.readTasks(opts)), instance);
      s.preview = { id: pid, kind, again, scope, items };
      const now = this.now();
      const pickable = items.filter((i) => (again ? i.state === "removed" : i.state === "new" || i.state === "update"));
      const count = (list: TaskItem[]) => ({ count: list.length, bytes: list.length && list.every((i) => i.task.bytes !== undefined) ? list.reduce((n, i) => n + i.task.bytes!, 0) : null });
      const ranges = Object.fromEntries(RANGES.map((r) => [r, count(pickable.filter((i) => inRange(i.at, r, now)))]));
      const skipped = items.filter((i) => i.state === "unsupported");
      return {
        preview: pid, kind, again, ranges,
        undated: pickable.filter((i) => !i.at).length,
        updates: pickable.filter((i) => i.state === "update").length,
        imported: items.filter((i) => i.state === "imported" || i.state === "removed").length,
        unsupported: skipped.filter((i) => i.reason !== "secret").map((i) => ({ title: oneLine(i.task.title), reason: i.reason })),
        secrets: skipped.filter((i) => i.reason === "secret").length,
      };
    }
    const docs = await this.read(() => this.o.source.readMemories(opts));
    const { candidates, secrets } = splitMemories(docs);
    const state = this.classifyMemories(candidates, instance);
    const items = candidates.filter((c) => (again ? state.get(c.key)!.state === "removed" : state.get(c.key)!.state !== "removed"));
    s.preview = { id: pid, kind, again, scope, items, state };
    this.rememberLeft(s);
    return {
      preview: pid, kind, again, secrets,
      room: this.o.aboutMe().room,
      items: items.map((c) => ({ key: c.key, text: c.text, location: c.location, size: c.text.length + 3, ...state.get(c.key)! })),
    };
  }

  /** 记下这次读完还剩几条没导入的：文件不变时，再检测就知道有没有新的 */
  private rememberLeft(s: Session): void {
    if (s.preview?.kind !== "memories" || s.preview.again || !s.detection) return;
    const instance = s.detection.instance ?? "";
    const left = [...this.classifyMemories(s.preview.items, instance).values()].filter((x) => x.state === "new" || x.state === "review").length;
    this.o.store.setKV(`${KV_MEMORY}${this.o.source.id}:${instance}`, JSON.stringify({ print: this.print(s.detection), left }));
  }

  private classifyTasks(tasks: SourceTask[], instance: string): TaskItem[] {
    const now = this.now();
    const ledger = this.ledger("tasks", instance);
    const seen = new Set<string>();
    const out: TaskItem[] = [];
    for (const task of tasks) {
      const digest = taskDigest(task);
      const key = task.key ?? `h:${sha(`${task.location}\n${digest}`)}`;
      if (seen.has(`${key}\n${digest}`)) continue;
      seen.add(`${key}\n${digest}`);
      const base = { task, key, digest, at: taskTime(task) };
      const bad = (reason: SkipReason) => out.push({ ...base, state: "unsupported", reason });
      const same = ledger.filter((r) => r.key === key && r.digest === digest);
      if (same.length) {
        // 时间表已经过期之类的，副本没了也不能重新导入
        const m = mapTrigger(task, now);
        const alive = same.some((r) => this.o.ruleExists(r.targetId));
        out.push({ ...base, state: alive || m.problem ? "imported" : "removed", ...(m.schedule ? { schedule: m.schedule } : {}) });
        continue;
      }
      if (hasSecret(`${task.title}\n${task.prompt}`)) bad("secret");
      else if (!oneLine(task.title)) bad("no_title");
      else if (!task.prompt.trim()) bad("no_prompt");
      else if (task.prompt.trim().length > PROMPT_MAX) bad("long_prompt");
      else {
        const m = mapTrigger(task, now);
        if (m.problem) bad(m.problem);
        else out.push({ ...base, state: ledger.some((r) => r.key === key) ? "update" : "new", schedule: m.schedule });
      }
    }
    return out;
  }

  private classifyMemories(candidates: MemoryCandidate[], instance: string): Map<string, MemoryState> {
    const me = this.o.aboutMe();
    const lines = me.lines().map((l) => l.text);
    const have = new Set(lines.map(squash));
    const gone = new Set(me.suppressedTexts().map(squash));
    const ledger = this.ledger("memories", instance);
    return new Map(candidates.map((c): [string, MemoryState] => {
      const id = squash(c.text);
      if (have.has(id)) return [c.key, { state: "exists" }];
      const rows = ledger.filter((r) => r.digest === c.digest);
      // 导入后改过字的副本还在：算已存在
      if (rows.some((r) => me.line(r.targetId))) return [c.key, { state: "exists", existing: me.line(rows.find((r) => me.line(r.targetId))!.targetId)!.text }];
      if (rows.length) return [c.key, { state: "removed" }];
      if (c.tooLong) return [c.key, { state: "tooLong" }];
      const near = closest(c.text, lines);
      if (near || gone.has(id)) return [c.key, { state: "review", ...(near ? { existing: near } : {}) }];
      return [c.key, { state: "new" }];
    }));
  }

  // ———————————————— 批次 ————————————————

  private saveBatch(b: Batch): void {
    this.o.store.setKV(KV + b.id, JSON.stringify(b));
  }

  /** 查一批：上次没跑完（应用退出）的按账本核对，写进去的算成功，其余算被打断、可以重试 */
  batch(id: string): Batch | undefined {
    const raw = this.o.store.getKV(KV + id);
    if (!raw) return undefined;
    let b: Batch;
    try {
      b = JSON.parse(raw);
    } catch {
      return undefined;
    }
    if (b.state === "running" && !this.running.has(id)) {
      const rows = this.ledger(b.kind, b.instance).filter((r) => r.batch === id);
      for (const it of b.items) {
        if (it.state !== "pending") continue;
        const row = rows.find((r) => r.key === it.key && r.digest === it.digest);
        if (row) Object.assign(it, { state: "added", targetId: row.targetId });
        else Object.assign(it, { state: "failed", reason: "interrupted" });
      }
      b.state = "done";
      this.saveBatch(b);
    }
    return b;
  }

  /** 最近的批次，新的在前 */
  batches(): Batch[] {
    return this.o.store.listKV(KV).map(([k]) => this.batch(k.slice(KV.length))).filter((b): b is Batch => !!b && b.app === this.o.source.id).sort((a, b) => b.at - a.at);
  }

  /** 给界面：数量和原因，不带来源内容 */
  batchView(b: Batch) {
    const of = (st: BatchItem["state"]) => b.items.filter((i) => i.state === st);
    const reasons = (st: BatchItem["state"]) => {
      const m = new Map<string, number>();
      for (const i of of(st)) if (i.reason) m.set(i.reason, (m.get(i.reason) ?? 0) + 1);
      return [...m].map(([reason, count]) => ({ reason, count }));
    };
    const total = b.items.filter((i) => i.state !== "duplicate" && i.state !== "unsupported").length;
    return {
      id: b.id, kind: b.kind, at: b.at, state: b.state, ...(b.botId ? { botId: b.botId, botName: b.botName } : {}), ...(b.stopped ? { stopped: b.stopped } : {}),
      total, done: total - of("pending").length,
      added: of("added").length, duplicate: of("duplicate").length, unsupported: of("unsupported").length, failed: of("failed").length, canceled: of("canceled").length,
      unsupportedReasons: reasons("unsupported"), failedReasons: reasons("failed"),
      targets: of("added").map((i) => i.targetId!).filter((t) => this.exists(b.kind, t)),
      retryable: b.state === "done" && b.scope === this.o.scope() && (!b.botId || !!this.o.bot(b.botId)) && of("failed").some((i) => RETRYABLE.has(i.reason as FailReason)),
    };
  }

  cancel(id: string): Batch | undefined {
    const run = this.running.get(id);
    if (run) run.cancel = true;
    return this.batch(id);
  }

  async finished(id: string): Promise<Batch | undefined> {
    await this.running.get(id)?.done;
    return this.batch(id);
  }

  private requestId(id: string): void {
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) throw new ImportError("invalid", 400);
  }

  /** 确认导入：马上返回，后台逐项写（离开页面不取消）。同一个请求号返回原来那一批 */
  commit(sid: string, o: { requestId: string; preview: string; botId?: string; range?: Range; keys?: string[] }): Batch {
    this.requestId(o.requestId);
    const prior = this.batch(o.requestId);
    if (prior) return prior;
    this.confirmed();
    if (this.running.size) throw new ImportError("busy");
    const s = this.session(sid);
    const p = s.preview;
    if (!p || p.id !== o.preview) throw new ImportError("stale");
    if (p.scope !== this.o.scope()) throw new ImportError("scope");
    const b: Batch = { id: o.requestId, kind: p.kind, app: this.o.source.id, instance: s.detection?.instance ?? "", ...(s.folder ? { folder: s.folder } : {}), scope: p.scope, at: this.now(), state: "running", ...(p.again ? { again: true } : {}), items: [] };
    if (p.kind === "tasks") {
      const bot = o.botId ? this.o.bot(o.botId) : undefined;
      if (!bot) throw new ImportError("bot");
      b.botId = o.botId;
      b.botName = bot.name;
      const range = RANGES.includes(o.range as Range) ? o.range! : "30";
      for (const i of p.items) {
        if (!inRange(i.at, range, b.at)) continue;
        const go = p.again ? i.state === "removed" : i.state === "new" || i.state === "update";
        if (p.again && !go) continue;
        // 含密钥的连名称也不留
        const base = { key: i.key, digest: i.digest, ...(i.reason === "secret" ? {} : { title: oneLine(i.task.title).slice(0, 80) }) };
        if (go) b.items.push({ ...base, state: "pending" });
        else if (i.state === "unsupported") b.items.push({ ...base, state: "unsupported", reason: i.reason });
        else b.items.push({ ...base, state: "duplicate" });
      }
    } else {
      const want = new Set(o.keys ?? []);
      for (const c of p.items) {
        const st = p.state.get(c.key)!.state;
        if (st === "exists") b.items.push({ key: c.key, digest: c.digest, state: "duplicate" });
        else if (want.has(c.key) && st !== "tooLong") b.items.push({ key: c.key, digest: c.digest, state: "pending" });
      }
    }
    if (!b.items.some((i) => i.state === "pending")) throw new ImportError("empty");
    return this.launch(b, s);
  }

  /** 重试失败项：只重新写失败的，内容版本还按原来那一批核对 */
  retry(id: string, requestId: string): Batch {
    this.requestId(requestId);
    const prior = this.batch(requestId);
    if (prior) return prior;
    this.confirmed();
    if (this.running.size) throw new ImportError("busy");
    const from = this.batch(id);
    if (!from || from.state !== "done") throw new ImportError("not_found", 404);
    if (from.scope !== this.o.scope()) throw new ImportError("scope");
    if (from.botId && !this.o.bot(from.botId)) throw new ImportError("bot");
    const items = from.items.filter((i) => i.state === "failed" && RETRYABLE.has(i.reason as FailReason)).map((i): BatchItem => ({ key: i.key, digest: i.digest, ...(i.title ? { title: i.title } : {}), state: "pending" }));
    if (!items.length) throw new ImportError("empty");
    const { stopped: _stopped, ...rest } = from;
    return this.launch({ ...rest, id: requestId, at: this.now(), state: "running", retryOf: id, items });
  }

  private launch(b: Batch, s?: Session): Batch {
    // 先登记成正在跑的：下面查旧批次时不会把它当成被打断的
    const run = { cancel: false, done: Promise.resolve() };
    this.running.set(b.id, run);
    this.saveBatch(b);
    for (const old of this.batches().slice(KEEP_BATCHES)) if (!this.running.has(old.id)) this.o.store.deleteKV(KV + old.id);
    run.done = this.run(b, run)
      .catch((e) => log.warn("import stopped", { code: (e as NodeJS.ErrnoException).code ?? (e as Error).name }))
      .finally(() => {
        this.running.delete(b.id);
        if (s) this.rememberLeft(s);
        const n = (st: BatchItem["state"]) => b.items.filter((i) => i.state === st).length;
        log.info("import finished", { kind: b.kind, added: n("added"), duplicate: n("duplicate"), unsupported: n("unsupported"), failed: n("failed"), canceled: n("canceled") });
      });
    return b;
  }

  private async run(b: Batch, run: { cancel: boolean }): Promise<void> {
    const now = this.now();
    try {
      for (const it of b.items) {
        if (it.state !== "pending") continue;
        await tick();
        const stop = run.cancel ? "canceled" : b.scope !== this.o.scope() ? "scope" : b.botId && !this.o.bot(b.botId) ? "bot" : undefined;
        if (stop) {
          b.stopped = stop;
          for (const x of b.items) if (x.state === "pending") x.state = "canceled";
          break;
        }
        try {
          Object.assign(it, b.kind === "tasks" ? await this.writeTask(b, it, now) : await this.writeMemory(b, it));
        } catch (e) {
          Object.assign(it, { state: "failed", reason: this.failReason(e) });
        }
        this.saveBatch(b);
      }
    } finally {
      b.state = "done";
      this.saveBatch(b);
    }
  }

  private failReason(e: unknown): FailReason {
    if (e instanceof SourceError) return e.code === "unsupported" ? "parse" : e.code;
    const err = e as NodeJS.ErrnoException;
    if (err?.code === "ENOSPC" || err?.code === "EDQUOT" || /database or disk is full/i.test(err?.message ?? "")) return "disk";
    if (err?.code === "EBUSY" || /database is locked/i.test(err?.message ?? "")) return "busy";
    log.warn("writing an imported item failed", { code: err?.code ?? (e as Error)?.name });
    return "write";
  }

  /** 一个任务：来源没变、还没导入过才写；规则（关着）和账本同一个事务 */
  private async writeTask(b: Batch, it: BatchItem, at: number): Promise<Partial<BatchItem>> {
    const tasks = await this.o.source.readTasks(b.folder ? { folder: b.folder } : {});
    const now = this.classifyTasks(tasks, b.instance).find((x) => x.key === it.key && x.digest === it.digest);
    if (!now) return { state: "failed", reason: "changed" };
    if (now.state === "imported" || (now.state === "removed" && !b.again)) return { state: "duplicate" };
    if (now.state === "unsupported" || !now.schedule) return { state: "unsupported", reason: now.reason ?? mapTrigger(now.task, at).problem ?? "incomplete" };
    const t = now.task;
    const prompt = t.prompt.trim();
    const bot = b.botId!;
    if (this.o.tasksFull(bot)) return { state: "failed", reason: "bot_full" };
    const targetId = this.o.store.transaction(() => {
      const r = this.o.createTask({
        botId: bot, title: oneLine(t.title), instruction: prompt, schedule: now.schedule!,
        origin: { app: b.app, appName: this.o.source.name, batch: b.id, instruction: prompt, paths: t.paths ?? [], skills: t.skills ?? [], connectors: t.connectors ?? [] },
      });
      if (!r.rule) throw new Error("the task was not created");
      this.o.store.addImportItem({ kind: "tasks", app: b.app, instance: b.instance, key: it.key, digest: it.digest, targetId: r.rule.id, batch: b.id, sourceUpdatedAt: now.at, createdAt: this.now() });
      return r.rule.id;
    });
    return { state: "added", targetId };
  }

  private async writeMemory(b: Batch, it: BatchItem): Promise<Partial<BatchItem>> {
    const { candidates } = splitMemories(await this.o.source.readMemories(b.folder ? { folder: b.folder } : {}));
    const c = candidates.find((x) => x.key === it.key && x.digest === it.digest);
    if (!c) return { state: "failed", reason: "changed" };
    const st = this.classifyMemories([c], b.instance).get(c.key)!.state;
    if (st === "exists" || (st === "removed" && !b.again)) return { state: "duplicate" };
    const r = this.o.aboutMe().importLine(c.text, { app: b.app, instance: b.instance, key: it.key, digest: it.digest, batch: b.id }, this.o.source.name);
    if (r.kind === "added") return { state: "added", targetId: r.line.id };
    if (r.kind === "duplicate") return { state: "duplicate" };
    return r.kind === "full" ? { state: "failed", reason: "full" } : { state: "unsupported", reason: "secret" };
  }
}

/** 资料范围的指纹：这台电脑、数据目录、登录身份 */
export function dataScope(dataDir: string, account: string): string {
  let real = dataDir;
  try {
    real = fs.realpathSync(dataDir);
  } catch {
    /* 还没建 */
  }
  return sha(`${os.hostname()}\n${real}\n${account}`);
}
