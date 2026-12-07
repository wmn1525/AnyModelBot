/**
 * 数据导入的引擎（PRD 2026-11-25 R4–R8），用一个假来源：
 * 触发方式映射、记忆拆分和密钥排除、检测和预览的数量、时间范围、逐项写入、幂等、取消、重试、退出后核对、
 * 来源变化、副本删除后重新导入、资料范围和目标变了、容量、磁盘写不进去；导入的规则依赖没齐不能开。
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AboutMe } from "../src/agent/about-me.js";
import { DEFAULT_SETTINGS } from "../src/agent/settings.js";
import { closest, splitMemories } from "../src/dataimport/memories.js";
import { mapTrigger } from "../src/dataimport/schedule-map.js";
import { DataImports, ImportError, dataScope, inRange, taskTime } from "../src/dataimport/service.js";
import { SourceError, type ImportSource, type MemoryDoc, type SourceTask } from "../src/dataimport/types.js";
import { workbuddy } from "../src/dataimport/workbuddy.js";
import { Store } from "../src/store/db.js";
import { localPaths } from "../src/tasks/imported.js";
import { MAX_RULES } from "../src/tasks/rules.js";
import { TaskService, type TaskHost } from "../src/tasks/service.js";

const TZ = "Asia/Shanghai";
const NOW = Date.parse("2026-12-01T10:00:00+08:00");
const DAY = 86_400_000;
const map = (trigger: any, extra: any = {}) => mapTrigger({ trigger, tz: TZ, ...extra }, NOW);
const rr = (rrule: string, start?: number) => map({ kind: "rrule", rrule, start });

describe("触发方式映射", () => {
  it("含义完全一样的才映射，保留来源时区", () => {
    expect(rr("FREQ=DAILY;BYHOUR=9;BYMINUTE=0").schedule).toEqual({ kind: "daily", time: "09:00", tz: TZ });
    expect(rr("RRULE:FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=9;BYMINUTE=30").schedule).toEqual({ kind: "weekly", time: "09:30", days: [1, 4], tz: TZ });
    expect(rr("FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR;BYHOUR=8;BYMINUTE=0").schedule).toEqual({ kind: "daily", time: "08:00", days: [1, 2, 3, 4, 5], tz: TZ });
    expect(rr("FREQ=DAILY;BYHOUR=9,18;BYMINUTE=0").schedule).toEqual({ kind: "cron", cron: "0 9,18 * * *", tz: TZ });
    expect(rr("FREQ=MONTHLY;BYMONTHDAY=15;BYHOUR=9;BYMINUTE=0").schedule).toEqual({ kind: "monthly", time: "09:00", day: 15, tz: TZ });
    expect(rr("FREQ=MONTHLY;BYMONTHDAY=-1;BYHOUR=9;BYMINUTE=0").schedule).toEqual({ kind: "monthly", time: "09:00", day: "last", tz: TZ });
    expect(rr("FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=8;BYHOUR=9;BYMINUTE=0").schedule).toEqual({ kind: "yearly", time: "09:00", month: 3, day: 8, tz: TZ });
    expect(rr("FREQ=HOURLY;BYMINUTE=15").schedule).toEqual({ kind: "cron", cron: "15 * * * *", tz: TZ });
    expect(rr("FREQ=HOURLY;INTERVAL=2", NOW).schedule).toEqual({ kind: "every", minutes: 120, from: NOW, tz: TZ });
    expect(map({ kind: "cron", cron: "0 8 * * 1-5" }, { tz: "America/New_York" }).schedule).toEqual({ kind: "cron", cron: "0 8 * * 1-5", tz: "America/New_York" });
    expect(map({ kind: "once", at: NOW + DAY }).schedule).toEqual({ kind: "once", at: NOW + DAY, tz: TZ });
  });
  it("缺时区、认不出的时区、过期、有效期、表达不了、不全：说原因，不换成别的", () => {
    expect(mapTrigger({ trigger: { kind: "cron", cron: "0 8 * * *" } }, NOW).problem).toBe("missing_zone");
    expect(map({ kind: "cron", cron: "0 8 * * *" }, { tz: "Mars/Base" }).problem).toBe("bad_zone");
    expect(map({ kind: "once", at: NOW }).problem).toBe("expired");
    expect(map({ kind: "once", at: NaN }).problem).toBe("incomplete");
    expect(map({ kind: "cron", cron: "0 8 * * *" }, { validUntil: NOW + DAY }).problem).toBe("validity");
    expect(map({ kind: "unknown" }).problem).toBe("incomplete");
    for (const r of ["FREQ=DAILY;INTERVAL=2;BYHOUR=9;BYMINUTE=0", "FREQ=MONTHLY;BYDAY=2MO;BYHOUR=9;BYMINUTE=0", "FREQ=MONTHLY;BYMONTHDAY=31;BYHOUR=9;BYMINUTE=0", "FREQ=DAILY;BYHOUR=9;BYMINUTE=0;COUNT=3", "FREQ=DAILY;BYHOUR=9;BYMINUTE=0;UNTIL=20270101T000000Z", "FREQ=MINUTELY;INTERVAL=5", "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29;BYHOUR=9;BYMINUTE=0", "FREQ=SECONDLY", "FREQ=DAILY;BYHOUR=25;BYMINUTE=0"]) expect([r, rr(r).problem]).toEqual([r, "calendar"]);
    for (const r of ["FREQ=DAILY", "FREQ=WEEKLY;BYHOUR=9;BYMINUTE=0", "FREQ=HOURLY;INTERVAL=2", "BYHOUR=9"]) expect([r, rr(r).problem]).toEqual([r, "incomplete"]);
    expect(map({ kind: "cron", cron: "0 8 30 2 *" }).problem).toBe("calendar");
  });
});

describe("记忆拆分", () => {
  const KEY = "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEAabcdef\nghijklmnop\n-----END RSA PRIVATE KEY-----";
  it("密钥和私钥段排除、只报数量；普通偏好留下", () => {
    const r = splitMemories([{ location: "m", text: `# 记忆\n\n- API_KEY=example-secret\n\n${KEY}\n\n- 我偏好简洁的中文回答\n` }]);
    expect(r.candidates.map((c) => c.text)).toEqual(["我偏好简洁的中文回答"]);
    expect(r.secrets).toBe(2);
    expect(JSON.stringify(r)).not.toContain("example-secret");
    expect(JSON.stringify(r)).not.toContain("MIIEow");
  });
  it("标题、代码、引用、表格、文件头不算；续行接上；同一句只一条；太长的按句子分，分不开的原样留着不截断", () => {
    const long = "这".repeat(301);
    const r = splitMemories([{ location: "m", text: `---\na: 1\n---\n## 标题\n> 引用\n| a | b |\n\`\`\`\ncode\n\`\`\`\n1. 我住在\n   上海\n- 我住在 上海。\n\n${"我喜欢喝茶。".repeat(60)}\n\n${long}\n` }]);
    expect(r.candidates.map((c) => c.text)).toEqual(["我住在 上海", "我喜欢喝茶。", long]);
    expect(r.candidates.map((c) => c.tooLong)).toEqual([false, false, true]);
  });
  it("像的只用来提醒核对", () => {
    expect(closest("我偏好上午安排会议", ["我偏好下午安排会议", "我喜欢猫"])).toBe("我偏好下午安排会议");
    expect(closest("我偏好简洁的中文回答", ["我喜欢有条理的待办清单"])).toBeUndefined();
  });
});

describe("时间范围", () => {
  it("更新时间优先，没有用创建时间，都没有只归入全部；N×24 小时，边界含等于", () => {
    expect(taskTime({ updatedAt: 5, createdAt: 3 })).toBe(5);
    expect(taskTime({ updatedAt: NaN, createdAt: 3 })).toBe(3);
    expect(taskTime({})).toBe(0);
    expect(inRange(NOW - 7 * DAY, "7", NOW)).toBe(true);
    expect(inRange(NOW - 7 * DAY - 1, "7", NOW)).toBe(false);
    expect(inRange(0, "30", NOW)).toBe(false);
    expect(inRange(0, "all", NOW)).toBe(true);
  });
});

describe("引擎", () => {
  let dir: string, store: Store, me: AboutMe, tasks: TaskService, di: DataImports, scope: string;
  let src: { tasks: SourceTask[]; memories: MemoryDoc[]; fail?: string; detect?: string; gate?: Promise<void>; reads: number };
  let skillsOn: string[];
  const source: ImportSource = {
    id: "workbuddy", name: "WorkBuddy", confirmed: true,
    detect: async () => (src.detect ? { status: src.detect as any } : { status: "ready", instance: "i1", tasks: src.tasks, memories: src.memories.map((m) => ({ location: m.location, bytes: m.text.length, mtime: m.text.length })) }),
    readTasks: async () => {
      src.reads++;
      await src.gate;
      if (src.fail) throw new SourceError(src.fail as any);
      return src.tasks;
    },
    readMemories: async () => {
      await src.gate;
      if (src.fail) throw new SourceError(src.fail as any);
      return src.memories;
    },
  };
  const task = (key: string, o: Partial<SourceTask> = {}): SourceTask => ({ key, title: `任务 ${key}`, prompt: `做 ${key}`, trigger: { kind: "rrule", rrule: "FREQ=DAILY;BYHOUR=9;BYMINUTE=0" }, tz: TZ, updatedAt: NOW - DAY, location: "db", ...o });
  const make = () => new DataImports({
    store, source, aboutMe: () => me, scope: () => scope, bot: (id) => store.getBot(id), now: () => NOW,
    createTask: (o) => tasks.createRule({ ...o, conversationId: `${o.botId}:web:console`, mode: "off", missedPolicy: "skip" }),
    tasksFull: (b) => store.listRules({ botId: b }).length >= MAX_RULES, ruleExists: (id) => store.getRule(id)?.undoneUntil === 0, picker: () => undefined,
  });
  const scan = async () => di.settled(di.start().id);
  const preview = async (kind: "tasks" | "memories", again = false): Promise<any> => {
    const s = await scan();
    return { sid: s.id, scan: s, ...(await di.preview(s.id, kind, again)) };
  };
  let seq = 0;
  const run = async (kind: "tasks" | "memories", o: any = {}) => {
    const p = await preview(kind, o.again);
    const b = di.commit(p.sid, { requestId: `request-${++seq}`, preview: p.preview, botId: "a", range: "all", ...(kind === "memories" ? { keys: p.items.filter((i: any) => o.pick?.(i) ?? true).map((i: any) => i.key) } : {}), ...o.commit });
    await di.finished(b.id);
    return di.batchView(di.batch(b.id)!);
  };

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "amb-import-"));
    store = new Store(path.join(dir, "t.db"));
    store.createBot({ id: "a", name: "我的助手" });
    store.createBot({ id: "b", name: "另一个" });
    me = new AboutMe(path.join(dir, "memory"), () => NOW);
    skillsOn = [];
    const host: TaskHost = { available: true, workspace: () => dir, settings: () => DEFAULT_SETTINGS, memoryPrefix: () => "", prompt: async () => "x", steer: async () => false, stop: async () => {}, cancel: async () => {}, quiet: async () => ({ quiet: true }) };
    tasks = new TaskService({ store, host, timeZone: TZ, skillOn: (_b: string, n: string) => skillsOn.includes(n), appState: () => "none", now: () => NOW } as any);
    scope = "here";
    src = { tasks: [], memories: [], reads: 0 };
    di = make();
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("没核实过的来源：不检测、不预览（WorkBuddy 现在就是这样）", () => {
    expect(workbuddy.confirmed).toBe(false);
    const off = new DataImports({ ...(di as any).o, source: workbuddy });
    expect(() => off.start()).toThrowError(expect.objectContaining({ code: "unconfirmed" }));
  });

  it("检测：只读元信息；空态互不冒充；一次只检测一遍；离开就停", async () => {
    src.tasks = [task("1"), task("2", { tz: undefined })];
    src.memories = [{ location: "m", text: "- 我喜欢猫" }];
    const s = await scan();
    expect(s).toMatchObject({ status: "ready", tasks: { fresh: 1, unsupported: 1, imported: 0 }, memories: { found: true } });
    // 没读记忆之前没有条数
    expect((s as any).memories.left).toBeUndefined();
    expect(src.reads).toBe(0);
    for (const d of ["missing", "empty", "denied", "unsupported"]) {
      src.detect = d;
      expect(await scan()).toMatchObject({ status: d });
    }
    src.detect = undefined;
    const a = di.start();
    expect(di.start().id).toBe(a.id);
    expect(di.cancelScan(a.id).state).toBe("canceled");
  });

  it("任务：范围内的数量、无日期、不支持和密钥另报；导入后全部关闭、时区和原话不变、另一个机器人没有", async () => {
    src.tasks = [
      task("1", { bytes: 100 }), task("2", { updatedAt: undefined, createdAt: NOW - 10 * DAY, bytes: 50 }), task("3", { updatedAt: NOW - 100 * DAY, bytes: 1 }), task("4", { updatedAt: undefined }),
      task("5", { tz: undefined }), task("6", { trigger: { kind: "once", at: NOW - 1 } }), task("7", { prompt: "用 API_KEY=example-secret 调接口" }), task("8", { prompt: "长".repeat(2001) }), task("9", { prompt: " " }), task("10", { title: "" }),
    ];
    const p = await preview("tasks");
    expect(p.ranges).toEqual({ all: { count: 4, bytes: null }, 30: { count: 2, bytes: 150 }, 14: { count: 2, bytes: 150 }, 7: { count: 1, bytes: 100 } });
    expect(p).toMatchObject({ undated: 1, imported: 0, secrets: 1 });
    expect(p.unsupported.map((u: any) => u.reason)).toEqual(["missing_zone", "expired", "long_prompt", "no_prompt", "no_title"]);
    expect(JSON.stringify(p)).not.toContain("example-secret");
    const b = await run("tasks", { commit: { range: "30" } });
    expect(b).toMatchObject({ added: 2, failed: 0, duplicate: 0, state: "done" });
    const rules = store.listRules({ botId: "a" });
    expect(rules.map((r) => [r.title, r.mode, r.nextRunAt, r.instruction, r.missedPolicy])).toEqual([["任务 1", "off", 0, "做 1", "skip"], ["任务 2", "off", 0, "做 2", "skip"]]);
    expect(rules[0].trigger).toEqual({ kind: "schedule", schedule: { kind: "daily", time: "09:00", tz: TZ } });
    expect(store.listRules({ botId: "b" })).toEqual([]);
    expect(JSON.stringify(store.listKV("data-import:"))).not.toContain("example-secret");
    expect(tasks.getRuleView(rules[0].id)!.origin).toEqual({ app: "workbuddy", name: "WorkBuddy", missing: [] });
  });

  it("范围里没有、没选目标、预览过期：不能开始，零写入", async () => {
    src.tasks = [task("1", { updatedAt: NOW - 20 * DAY })];
    const p = await preview("tasks");
    const go = (o: any) => () => di.commit(p.sid, { requestId: "request-x1", preview: p.preview, botId: "a", range: "7", ...o });
    expect(go({})).toThrowError(expect.objectContaining({ code: "empty" }));
    expect(go({ botId: "", range: "all" })).toThrowError(expect.objectContaining({ code: "bot" }));
    expect(go({ preview: "old", range: "all" })).toThrowError(expect.objectContaining({ code: "stale" }));
    scope = "elsewhere";
    expect(go({ range: "all" })).toThrowError(expect.objectContaining({ code: "scope" }));
    expect(store.listRules()).toEqual([]);
  });

  it("双击、回执丢失：同一个请求号只有一批；相同内容再导入跳过；同名不同内容保留两条", async () => {
    src.tasks = [task("1"), task("x", { title: "任务 1", prompt: "别的内容" })];
    const p = await preview("tasks");
    const go = () => di.commit(p.sid, { requestId: "request-same", preview: p.preview, botId: "a", range: "all" });
    go();
    go();
    await di.finished("request-same");
    go();
    expect(store.listRules().map((r) => r.title)).toEqual(["任务 1", "任务 1"]);
    // 正在导入时别的入口不能再开一批
    let open!: () => void;
    src.tasks.push(task("3"));
    const q = await preview("tasks");
    expect(q).toMatchObject({ imported: 2, ranges: { all: { count: 1 } } });
    src.gate = new Promise((r) => (open = r));
    di.commit(q.sid, { requestId: "request-g1", preview: q.preview, botId: "a", range: "all" });
    // 跑着的时候查：是正在导入，不是被打断
    await new Promise((r) => setTimeout(r, 20));
    expect(di.batchView(di.batch("request-g1")!)).toMatchObject({ state: "running", done: 0, total: 1, failed: 0 });
    expect(di.batches()[0]).toMatchObject({ id: "request-g1", state: "running" });
    expect(() => di.commit(q.sid, { requestId: "request-g2", preview: q.preview, botId: "a", range: "all" })).toThrowError(expect.objectContaining({ code: "busy" }));
    open();
    await di.finished("request-g1");
    expect(di.batchView(di.batch("request-g1")!)).toMatchObject({ added: 1, duplicate: 2 });
  });

  it("预览后来源变了：这一项不写、不悄悄加入新项；之后作为更新另存一份，原副本不动", async () => {
    src.tasks = [task("1"), task("2")];
    const p = await preview("tasks");
    src.tasks = [task("1", { prompt: "改过", updatedAt: NOW }), task("2"), task("3")];
    di.commit(p.sid, { requestId: "request-chg", preview: p.preview, botId: "a", range: "all" });
    await di.finished("request-chg");
    expect(di.batchView(di.batch("request-chg")!)).toMatchObject({ added: 1, failed: 1, failedReasons: [{ reason: "changed", count: 1 }], retryable: false });
    expect(store.listRules().map((r) => r.instruction)).toEqual(["做 2"]);
    await run("tasks");
    src.tasks = [task("1", { prompt: "再改", updatedAt: NOW + 1 }), task("2"), task("3")];
    expect((await scan() as any).tasks).toMatchObject({ fresh: 1, imported: 2 });
    expect(await preview("tasks")).toMatchObject({ updates: 1 });
    await run("tasks");
    expect(store.listRules().map((r) => r.instruction).sort()).toEqual(["做 2", "做 3", "再改", "改过"].sort());
    // 来源删了：副本还在
    src.tasks = [];
    await scan();
    expect(store.listRules()).toHaveLength(4);
  });

  it("取消：停下没写的，已写的保留", async () => {
    src.tasks = Array.from({ length: 5 }, (_, i) => task(String(i)));
    const p = await preview("tasks");
    const b = di.commit(p.sid, { requestId: "request-cancel", preview: p.preview, botId: "a", range: "all" });
    while (!store.listRules().length) await new Promise((r) => setImmediate(r));
    di.cancel(b.id);
    await di.finished(b.id);
    const v = di.batchView(di.batch(b.id)!);
    expect(v.stopped).toBe("canceled");
    expect(v.added).toBeGreaterThan(0);
    expect(v.added + v.canceled).toBe(5);
    expect(store.listRules()).toHaveLength(v.added);
  });

  it("中途换了资料范围、删了目标机器人：停下，不写到别处", async () => {
    src.tasks = Array.from({ length: 4 }, (_, i) => task(String(i)));
    const p = await preview("tasks");
    di.commit(p.sid, { requestId: "request-scope", preview: p.preview, botId: "a", range: "all" });
    while (!store.listRules().length) await new Promise((r) => setImmediate(r));
    scope = "elsewhere";
    await di.finished("request-scope");
    expect(di.batch("request-scope")!.stopped).toBe("scope");
    const wrote = store.listRules().length;
    expect(wrote).toBeLessThan(4);
    const q = await preview("tasks");
    const c = di.commit(q.sid, { requestId: "request-bot", preview: q.preview, botId: "b", range: "all" });
    store.deleteBot("b");
    await di.finished(c.id);
    expect(di.batch(c.id)).toMatchObject({ stopped: "bot" });
    expect(store.listRules().every((r) => r.botId === "a")).toBe(true);
  });

  it("失败能重试、不重复成功项；账本写不进去时规则也没有", async () => {
    src.tasks = [task("1"), task("2")];
    const add = store.addImportItem.bind(store);
    store.addImportItem = (r) => {
      if (r.key === "2") throw Object.assign(new Error("database or disk is full"), { code: "ERR_SQLITE_ERROR" });
      add(r);
    };
    const b = await run("tasks");
    expect(b).toMatchObject({ added: 1, failed: 1, failedReasons: [{ reason: "disk", count: 1 }], retryable: true });
    expect(store.listRules().map((r) => r.title)).toEqual(["任务 1"]);
    store.addImportItem = add;
    di.retry(b.id, "request-retry1");
    di.retry(b.id, "request-retry1");
    await di.finished("request-retry1");
    expect(di.batchView(di.batch("request-retry1")!)).toMatchObject({ added: 1, failed: 0, retryable: false });
    expect(store.listRules().map((r) => r.title)).toEqual(["任务 1", "任务 2"]);
  });

  it("来源文件被占用：失败原因写明，可以重试", async () => {
    src.tasks = [task("1")];
    const p = await preview("tasks");
    src.fail = "busy";
    di.commit(p.sid, { requestId: "request-busy", preview: p.preview, botId: "a", range: "all" });
    await di.finished("request-busy");
    expect(di.batchView(di.batch("request-busy")!)).toMatchObject({ failed: 1, failedReasons: [{ reason: "busy", count: 1 }], retryable: true });
    await expect(di.preview((await scan()).id, "tasks")).rejects.toMatchObject({ code: "source", reason: "busy" });
  });

  it("应用退出后：写进去的按账本算成功，其余算被打断；重试不重复", async () => {
    src.tasks = [task("1"), task("2")];
    const b = await run("tasks", {});
    const raw = di.batch(b.id)!;
    // 模拟：第二项写到一半退出（账本和规则都没有），第一项写完了但批次没来得及更新
    const second = raw.items[1];
    store.deleteRule(second.targetId!);
    store.db.prepare("DELETE FROM import_items WHERE item_key = '2'").run();
    store.setKV(`data-import:batch:${b.id}`, JSON.stringify({ ...raw, state: "running", items: raw.items.map(({ targetId: _t, ...i }) => ({ ...i, state: "pending" })) }));
    di = make();
    expect(di.batchView(di.batch(b.id)!)).toMatchObject({ state: "done", added: 1, failed: 1, failedReasons: [{ reason: "interrupted", count: 1 }], retryable: true });
    di.retry(b.id, "request-after");
    await di.finished("request-after");
    expect(store.listRules().map((r) => r.title).sort()).toEqual(["任务 1", "任务 2"]);
  });

  it("副本删了：普通重新检测和导入不补回，主动重新导入才有", async () => {
    src.tasks = [task("1"), task("2")];
    await run("tasks");
    store.deleteRule(store.listRules()[0].id);
    const s: any = await scan();
    expect(s.tasks).toMatchObject({ fresh: 0, imported: 2, removed: 1 });
    expect((await preview("tasks")).ranges.all.count).toBe(0);
    const again = await preview("tasks", true);
    expect(again.ranges.all.count).toBe(1);
    expect(await run("tasks", { again: true })).toMatchObject({ added: 1, duplicate: 0 });
    expect(store.listRules()).toHaveLength(2);
  });

  it("机器人的规则满了：逐项失败，不影响已成功的", async () => {
    for (let i = 0; i < MAX_RULES - 1; i++) tasks.createRule({ botId: "a", conversationId: "a:web:console", title: `r${i}`, instruction: "x", schedule: { kind: "daily", time: "08:00", tz: TZ } });
    src.tasks = [task("1"), task("2")];
    expect(await run("tasks")).toMatchObject({ added: 1, failed: 1, failedReasons: [{ reason: "bot_full", count: 1 }] });
  });

  it("依赖没齐不能开：缺路径、技能、应用；改好之后能开；过期的一次性不能开", async () => {
    src.tasks = [task("1", { prompt: `整理 ${dir}/nowhere/a.md 里的内容`, skills: ["weekly"], connectors: ["notion"] })];
    await run("tasks");
    const r = store.listRules()[0];
    expect(tasks.getRuleView(r.id)!.origin!.missing).toHaveLength(3);
    const blocked = tasks.updateRule(r.id, { mode: "act" });
    expect(blocked.error).toMatch(/请先补齐依赖再开启/);
    expect(store.getRule(r.id)!.mode).toBe("off");
    skillsOn = ["weekly"];
    expect(tasks.updateRule(r.id, { mode: "act" }).error).toMatch(/notion/);
    // 在任务详情里改掉路径和不再用的应用
    expect(tasks.updateRule(r.id, { instruction: "整理今天的内容" }).error).toBeUndefined();
    expect(tasks.updateRule(r.id, { mode: "act" }).error).toBeUndefined();
    expect(store.getRule(r.id)!.mode).toBe("act");
    expect(localPaths("看 https://x.dev/Users/a 和 /Users/me/a.md，还有 C:\\work\\b.txt。")).toEqual(["/Users/me/a.md", "C:\\work\\b.txt"]);
  });

  describe("记忆", () => {
    const doc = (text: string): MemoryDoc[] => [{ location: "MEMORY.md", text }];

    it("已存在不可选、像的默认请核对、只写勾选的；不改已有的；来源和批次记得住", async () => {
      me.userAdd("我喜欢有条理的待办清单");
      me.userAdd("我偏好下午安排会议");
      src.memories = doc("- 我偏好简洁的中文回答\n- 我喜欢有条理的待办清单\n- 我偏好上午安排会议\n- API_KEY=example-secret\n");
      const p = await preview("memories");
      expect(p.items.map((i: any) => [i.text, i.state, i.existing])).toEqual([["我偏好简洁的中文回答", "new", undefined], ["我喜欢有条理的待办清单", "exists", undefined], ["我偏好上午安排会议", "review", "我偏好下午安排会议"]]);
      expect(p.secrets).toBe(1);
      expect(me.lines()).toHaveLength(2);
      const b = await run("memories", { pick: (i: any) => i.state === "new" });
      expect(b).toMatchObject({ added: 1, duplicate: 1, failed: 0 });
      expect(me.lines().map((l) => l.text).sort()).toEqual(["我偏好下午安排会议", "我偏好简洁的中文回答", "我喜欢有条理的待办清单"].sort());
      const line = me.lines().find((l) => l.source === "import")!;
      expect(line).toMatchObject({ locked: true, importedFrom: "WorkBuddy" });
      expect(me.imports()[0]).toMatchObject({ app: "workbuddy", batch: b.id, lineId: line.id });
      expect(fs.readFileSync(path.join(dir, "memory", "about-me.json"), "utf8")).not.toContain("example-secret");
      // 还剩一条请核对的没导入
      expect((await scan() as any).memories).toMatchObject({ left: 1 });
      // 重启后还在
      me = new AboutMe(path.join(dir, "memory"), () => NOW);
      expect((await preview("memories")).items.map((i: any) => i.state)).toEqual(["exists", "exists", "review"]);
    });

    it("没勾选零写入；全导入后没有新数据；删掉的不自动补回，主动重新导入才有", async () => {
      src.memories = doc("- 我喜欢猫\n- 我住在上海\n");
      await expect(run("memories", { pick: () => false })).rejects.toBeInstanceOf(ImportError);
      expect(me.lines()).toEqual([]);
      await run("memories");
      expect((await scan() as any).memories).toMatchObject({ left: 0, removed: 0 });
      me.userDelete(me.lines().find((l) => l.text === "我喜欢猫")!.id);
      const p = await preview("memories");
      expect(p.items.map((i: any) => i.state)).toEqual(["exists"]);
      expect((await scan() as any).memories).toMatchObject({ left: 0, removed: 1 });
      const again = await preview("memories", true);
      expect(again.items.map((i: any) => i.text)).toEqual(["我喜欢猫"]);
      expect(await run("memories", { again: true })).toMatchObject({ added: 1 });
      // 文件变了：又可以导入了
      src.memories = doc("- 我喜欢猫\n- 我住在上海\n- 我用 Mac\n");
      expect((await scan() as any).memories.left).toBeUndefined();
    });

    it("放不下的整条不写、不截断；磁盘写不进去不留半句", async () => {
      for (let i = 0; i < 13; i++) me.userAdd(`${i}${"字".repeat(290)}`);
      src.memories = doc(`- ${"短".repeat(20)}\n- ${"长".repeat(250)}\n`);
      const p = await preview("memories");
      expect(p.room).toBeGreaterThan(20);
      const b = await run("memories");
      expect(b).toMatchObject({ added: 1, failed: 1, failedReasons: [{ reason: "full", count: 1 }], retryable: true });
      expect(me.lines().some((l) => l.text.startsWith("长"))).toBe(false);
      const free = me.lines().find((l) => l.text.startsWith("0"))!;
      me.userDelete(free.id);
      const n = me.lines().length;
      const write = vi.spyOn(fs, "writeFileSync").mockImplementation(() => { throw Object.assign(new Error("no space"), { code: "ENOSPC" }); });
      di.retry(b.id, "request-nospace");
      await di.finished("request-nospace").catch(() => {});
      write.mockRestore();
      expect(me.lines()).toHaveLength(n);
      expect(me.imports()).toHaveLength(1);
      expect(di.batchView(di.batch("request-nospace")!)).toMatchObject({ failed: 1, failedReasons: [{ reason: "disk", count: 1 }] });
    });
  });

  it("资料范围：换登录身份、换数据目录就变", () => {
    expect(dataScope(dir, "local")).toBe(dataScope(dir, "local"));
    expect(dataScope(dir, "local")).not.toBe(dataScope(dir, "someone"));
    expect(dataScope(dir, "local")).not.toBe(dataScope(os.tmpdir(), "local"));
  });
});
