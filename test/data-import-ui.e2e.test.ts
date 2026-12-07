/**
 * 设置 › 数据导入（接口和真实浏览器，PRD 2026-11-25 R4–R8）：
 * 默认的 WorkBuddy 适配器还没核实：只写「导入方式确认中」，没有数量和导入按钮，接口也拒绝；网页端说明要在装了 WorkBuddy 的电脑上操作；
 * 其他应用一律「即将支持」；技能只有一个跳转。注入假来源看接通后的流程：任务范围和目标、导入后关闭、依赖没齐不能开、
 * 回执丢失按请求号核对不重复、记忆逐条勾选、结果和重新检测。没有浏览器的最小 CI 镜像上只跑接口那几项。
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { App } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import type { ImportSource, MemoryDoc, SourceTask } from "../src/dataimport/types.js";
import { mockOpenAI, signIn } from "./helpers.js";

const require = createRequire(import.meta.url);
let chromium: any;
try { ({ chromium } = require("playwright")); }
catch { try { ({ chromium } = require(require.resolve("playwright-core", { paths: [path.join(import.meta.dirname, "../site")] }))); } catch { /* Browser QA is optional on minimal CI images. */ } }
const chrome = process.env.AMB_TEST_CHROME || chromium?.executablePath();
const browserAvailable = !!chromium && chrome && fs.existsSync(chrome);
const shots = process.env.AMB_TEST_SHOTS;

const now = Date.now();
const DAY = 86_400_000;
const task = (key: string, o: Partial<SourceTask> = {}): SourceTask => ({ key, title: `晨报 ${key}`, prompt: `整理 ${key}`, trigger: { kind: "rrule", rrule: "FREQ=DAILY;BYHOUR=9;BYMINUTE=0" }, tz: "Asia/Shanghai", updatedAt: now - DAY, location: "db", ...o });
const data: { status: string; tasks: SourceTask[]; memories: MemoryDoc[]; slow: number } = {
  status: "ready", slow: 0,
  tasks: [task("一"), task("二", { updatedAt: now - 20 * DAY, prompt: "看 /Users/nobody-here/report.md" }), task("三", { tz: undefined })],
  memories: [{ location: "MEMORY.md", text: "- 我偏好简洁的中文回答\n- 我喜欢有条理的待办清单\n- 我偏好上午安排会议\n- API_KEY=example-secret\n" }],
};
const wait = () => new Promise((r) => setTimeout(r, data.slow));
const source: ImportSource = {
  id: "workbuddy", name: "WorkBuddy", confirmed: true,
  detect: async () => (data.status === "ready" ? { status: "ready", instance: "i1", tasks: data.tasks, memories: data.memories.map((m) => ({ location: m.location, bytes: m.text.length, mtime: m.text.length })) } : { status: data.status as any }),
  readTasks: async () => (await wait(), data.tasks),
  readMemories: async () => (await wait(), data.memories),
};
const desktop = { pickFolder: async () => undefined, autostart: () => ({ supported: false, on: false }) };

async function makeApp(importSource?: ImportSource) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "amb-di-")));
  const llm = await mockOpenAI({ models: ["gpt-4o-mock"], reply: () => "好的" });
  const app = new App(loadConfig({ dataDir: path.join(root, "data"), env: { AMB_MAGPIE_BASE_URL: llm.url + "/v1", AMB_MAGPIE_API_KEY: "test-key", AMB_UI_PORT: "0", AMB_WEIXIN_API_BASE: "http://127.0.0.1:9", AMB_DEFAULT_MODEL: "gpt-4o-mock" } }), { printQrToTerminal: false, ...(importSource ? { importSource } : {}) });
  await app.start();
  const base = app.web!.url.replace(/\/$/, "");
  const call = async (p: string, method = "GET", body?: unknown) => {
    const res = await fetch(`${base}/amb/api${p}`, { method, headers: body !== undefined ? { "content-type": "application/json" } : {}, body: body !== undefined ? JSON.stringify(body) : undefined });
    return { status: res.status, body: (await res.json()) as any };
  };
  return { app, base, call, stop: async () => { await app.stop(); await llm.close(); fs.rmSync(root, { recursive: true, force: true }); } };
}

let plain: Awaited<ReturnType<typeof makeApp>>, wired: Awaited<ReturnType<typeof makeApp>>, browser: any;
beforeAll(async () => {
  plain = await makeApp();
  wired = await makeApp(source);
  wired.app.store.createBot({ id: "other", name: "另一个机器人" });
  (wired.app as any).desktop = desktop;
  if (browserAvailable) browser = await chromium.launch({ executablePath: chrome, args: ["--no-sandbox"] });
}, 90_000);
afterAll(async () => {
  await browser?.close();
  await plain?.stop();
  await wired?.stop();
});

async function open(base: string, viewport = { width: 1280, height: 800 }) {
  const context = await browser.newContext({ viewport, locale: "zh-CN" });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.setDefaultNavigationTimeout(45_000);
  await signIn(page, base);
  await page.addInitScript(() => { try { localStorage.setItem("amb-lang", "zh-CN"); } catch { /* 私密窗口 */ } });
  return { context, page };
}

describe("接口", () => {
  it("不是桌面版：说明原因，不检测；没核实过的来源：拒绝检测", async () => {
    expect((await plain.call("/data-import")).body).toMatchObject({ available: false, reason: "web", source: { confirmed: false }, batches: {} });
    expect(await plain.call("/data-import/scans", "POST", {})).toMatchObject({ status: 409, body: { code: "desktop_only" } });
    (plain.app as any).desktop = desktop;
    expect((await plain.call("/data-import")).body).toMatchObject({ available: true, source: { id: "workbuddy", name: "WorkBuddy", confirmed: false } });
    expect(await plain.call("/data-import/scans", "POST", {})).toMatchObject({ status: 409, body: { code: "unconfirmed" } });
    (plain.app as any).desktop = undefined;
  });
});

describe.skipIf(!browserAvailable)("界面：WorkBuddy 还没核实", () => {
  it("没有数量和导入按钮；其他应用即将支持；技能只有一个跳转，回来在原处；网页端说明在哪操作", async () => {
    const { context, page } = await open(plain.base, { width: 1280, height: 420 });
    try {
      await page.goto(`${plain.base}/#/settings/dataImport`);
      await page.getByText("请在安装了 WorkBuddy 的电脑上操作").waitFor();
      (plain.app as any).desktop = desktop;
      await page.reload();
      await page.locator('[data-source="workbuddy"]').getByText("导入方式确认中，暂不可导入").waitFor();
      expect(await page.getByRole("button", { name: /导入数据/ }).count()).toBe(0);
      expect(await page.locator(".data-import").textContent()).not.toMatch(/\d+ [个条]/);
      for (const id of ["qwen", "claude", "codex", "doubao"]) {
        const row = page.locator(`[data-source="${id}"]`);
        expect(await row.getByText("即将支持").count()).toBe(1);
        expect(await row.getByRole("button").count()).toBe(0);
      }
      expect(await page.getByRole("button", { name: "前往我的技能库" }).count()).toBe(1);
      await page.getByRole("button", { name: "重新检测" }).click();
      await page.getByText("导入方式确认中，暂不可导入").waitFor();
      if (shots) {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.screenshot({ path: path.join(shots, "import-unconfirmed.png") });
        await page.setViewportSize({ width: 1280, height: 420 });
      }
      const top = await page.locator('[data-screen="settings"]').evaluate((el: HTMLElement) => { el.scrollTo(0, 90); return el.scrollTop; });
      expect(top).toBeGreaterThan(0);
      await page.getByRole("button", { name: "前往我的技能库" }).click();
      await page.getByRole("heading", { name: "我的技能库" }).waitFor();
      await page.goBack();
      await page.getByText("导入方式确认中，暂不可导入").waitFor();
      await page.waitForFunction((y: number) => Math.abs((document.querySelector('[data-screen="settings"]') as HTMLElement).scrollTop - y) < 2, top);
    } finally {
      await context.close();
    }
  }, 90_000);
});

describe.skipIf(!browserAvailable)("界面：接通后的流程", () => {
  it("四种空态文案不同，都能重新检测", async () => {
    const { context, page } = await open(wired.base);
    try {
      data.status = "missing";
      await page.goto(`${wired.base}/#/settings/dataImport`);
      const card = page.locator('[data-source="workbuddy"]');
      await card.getByText("未发现 WorkBuddy").waitFor();
      await card.getByRole("button", { name: "选择文件夹" }).waitFor();
      for (const [status, text] of [["empty", "未检测到可导入的数据"], ["denied", "无法访问，请检查本机权限"], ["unsupported", "此版本暂不支持"]]) {
        data.status = status;
        await page.getByRole("button", { name: "重新检测" }).first().click();
        await card.getByText(text).waitFor();
        expect(await page.getByRole("button", { name: /导入数据/ }).count()).toBe(0);
      }
    } finally {
      data.status = "ready";
      await context.close();
    }
  }, 90_000);

  it("任务：选目标和范围才能开始，四个选项都看得见；导入后关着；依赖没齐不能开；记忆默认不选、已存在不可选", async () => {
    wired.app.agent.aboutMe.userAdd("我喜欢有条理的待办清单");
    wired.app.agent.aboutMe.userAdd("我偏好下午安排会议");
    const { context, page } = await open(wired.base);
    const errors: string[] = [];
    page.on("pageerror", (e: Error) => errors.push(e.message));
    try {
      await page.goto(`${wired.base}/#/settings/dataImport`);
      const card = page.locator('[data-source="workbuddy"]');
      await card.getByText("2 个定时任务可导入 · 有记忆，读取后显示条数").waitFor();
      if (shots) await page.screenshot({ path: path.join(shots, "import-home.png") });
      await card.getByRole("button", { name: /WorkBuddy/ }).click();
      const tasks = card.locator('[data-kind="tasks"]');
      const memories = card.locator('[data-kind="memories"]');
      await tasks.getByText("另有 1 项暂不支持").waitFor();
      await tasks.getByRole("button", { name: "导入数据：任务（定时任务）" }).click();
      const dialog = page.getByRole("dialog", { name: "选择要导入的任务范围" });
      await dialog.getByText("2 个任务 · 大小未知").first().waitFor();
      expect(await dialog.getByRole("radio", { name: /最近 30 天/ }).isChecked()).toBe(true);
      const body = (await dialog.boundingBox())!;
      for (const r of ["全部", "最近 30 天", "最近 14 天", "最近 7 天"]) {
        const b = (await dialog.locator(".di-range", { hasText: r }).boundingBox())!;
        expect(b.y).toBeGreaterThan(body.y);
        expect(b.y + b.height).toBeLessThan(body.y + body.height);
      }
      const start = dialog.getByRole("button", { name: "开始导入" });
      expect(await start.isDisabled()).toBe(true);
      if (shots) await page.screenshot({ path: path.join(shots, "import-scope.png") });
      await dialog.getByRole("button", { name: "目标机器人" }).click();
      await page.getByRole("menuitem", { name: "我的助手" }).click();
      await dialog.getByText("导入后全部关闭，不补跑历史触发。").waitFor();
      // 回执丢失：服务端已经收到，界面按请求号核对，不重复提交
      await page.route("**/data-import/scans/*/import", async (r: any) => {
        await r.fetch();
        await r.abort();
      });
      await start.dblclick();
      await tasks.getByText(/新增 2 · 重复跳过 0 · 不支持跳过 1 · 失败 0/).waitFor();
      await page.unroute("**/data-import/scans/*/import");
      const rules = wired.app.store.listRules({ botId: "default" });
      expect(rules.map((r) => [r.title, r.mode]).sort()).toEqual([["晨报 一", "off"], ["晨报 二", "off"]].sort());
      expect(wired.app.store.listRules({ botId: "other" })).toEqual([]);
      await tasks.getByText("暂无新数据").waitFor();
      expect(await tasks.getByRole("button", { name: /导入数据/ }).count()).toBe(0);

      // 记忆
      await memories.getByRole("button", { name: "导入数据：记忆" }).click();
      const mem = page.getByRole("dialog", { name: "选择要保存的记忆" });
      await mem.getByText("我偏好简洁的中文回答").waitFor();
      expect(await mem.getByRole("checkbox").evaluateAll((els: HTMLInputElement[]) => els.map((e) => [e.checked, e.disabled]))).toEqual([[false, false], [false, true], [false, false]]);
      await mem.getByText("已存在").waitFor();
      await mem.getByText("请核对").waitFor();
      await mem.getByText("现有内容：我偏好下午安排会议").waitFor();
      await mem.getByText("已在本机排除 1 项含密钥或证件号的内容").waitFor();
      await mem.getByText("保存后可能用于后续机器人对话").waitFor();
      expect(await mem.textContent()).not.toContain("example-secret");
      expect(await mem.getByRole("button", { name: "导入所选" }).isDisabled()).toBe(true);
      if (shots) await page.screenshot({ path: path.join(shots, "import-memories.png") });
      await mem.getByRole("button", { name: "取消" }).click();
      expect(wired.app.agent.aboutMe.lines()).toHaveLength(2);
      await memories.getByRole("button", { name: "导入数据：记忆" }).click();
      await mem.getByRole("checkbox", { name: /我偏好简洁的中文回答/ }).check();
      await mem.getByRole("button", { name: "导入所选" }).click();
      await memories.getByText(/新增 1 · 重复跳过 1 · 失败 0/).waitFor();
      await memories.getByText("1 条候选记忆可核对").waitFor();
      expect(wired.app.agent.aboutMe.lines().map((l) => l.text).sort()).toEqual(["我偏好下午安排会议", "我偏好简洁的中文回答", "我喜欢有条理的待办清单"].sort());
      if (shots) await page.screenshot({ path: path.join(shots, "import-done.png") });

      // 查看关于我
      await memories.getByRole("button", { name: "查看关于我" }).click();
      await page.getByText(/从 WorkBuddy 导入/).waitFor();
      // 查看任务：这个机器人的定时任务里，缺路径的不能开
      await page.goto(`${wired.base}/#/settings/dataImport`);
      await tasks.getByRole("button", { name: "查看任务" }).click();
      await page.locator('[data-screen="scheduled"]').getByText("从 WorkBuddy 导入").first().waitFor();
      if (shots) await page.screenshot({ path: path.join(shots, "import-rule.png") });
      const second = rules.find((r) => r.title === "晨报 二")!;
      const blocked = await wired.call(`/rules/${second.id}`, "PUT", { mode: "act" });
      expect(blocked.status).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(blocked.body)).toContain("请先补齐依赖再开启");
      expect(wired.app.store.getRule(second.id)!.mode).toBe("off");

      // 来源新增一项：重新检测后恢复入口；来源本身没被改
      data.tasks = [...data.tasks, task("四")];
      await page.goto(`${wired.base}/#/settings/dataImport`);
      await tasks.getByText("1 个配置可导入").waitFor();
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }, 120_000);

  it("取消导入：停下后面的，已写的保留；离开页面不取消，回来还能查", async () => {
    data.slow = 900;
    data.tasks = [...data.tasks, ...Array.from({ length: 10 }, (_, i) => task(`批${i}`))];
    const { context, page } = await open(wired.base);
    try {
      await page.goto(`${wired.base}/#/settings/dataImport`);
      const tasks = page.locator('[data-kind="tasks"]');
      await tasks.getByRole("button", { name: /导入数据/ }).click();
      const dialog = page.getByRole("dialog", { name: "选择要导入的任务范围" });
      await dialog.getByRole("button", { name: "目标机器人" }).click();
      await page.getByRole("menuitem", { name: "另一个机器人" }).click();
      await dialog.getByRole("button", { name: "开始导入" }).click();
      await tasks.getByText(/正在导入 · 已完成/).waitFor();
      await page.evaluate(() => { location.hash = "/settings/general"; });
      await page.getByRole("heading", { name: "常规" }).waitFor();
      await page.evaluate(() => { location.hash = "/settings/dataImport"; });
      await tasks.getByText(/正在导入 · 已完成/).waitFor();
      await tasks.getByRole("button", { name: "取消导入" }).click();
      await tasks.getByText("已停止后续导入，成功项已保留").waitFor();
      const n = wired.app.store.listRules({ botId: "other" }).length;
      expect(n).toBeLessThan(11);
      await tasks.getByText(new RegExp(`新增 ${n} ·.*取消未处理 ${11 - n}`)).waitFor();
    } finally {
      data.slow = 0;
      await context.close();
    }
  }, 120_000);
});
