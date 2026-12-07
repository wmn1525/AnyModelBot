/**
 * 技能详情弹框和机器人技能列表（真实浏览器，PRD 2026-11-25 R1–R3）：
 * 弹框加宽、不超过窗口四分之三、只滚正文；元数据五项、位置独占一行、复制完整路径；描述最多三行可展开；说明去掉 YAML、坏头信息回退纯文本、
 * 不执行脚本不外连；读失败能局部重试；列表一行描述按词截断、没有示例口令；开关没保存上恢复原值。没有浏览器的最小 CI 镜像上跳过。
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { App } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { mockOpenAI, signIn } from "./helpers.js";

const require = createRequire(import.meta.url);
let chromium: any;
try { ({ chromium } = require("playwright")); }
catch { try { ({ chromium } = require(require.resolve("playwright-core", { paths: [path.join(import.meta.dirname, "../site")] }))); } catch { /* Browser QA is optional on minimal CI images. */ } }
const chrome = process.env.AMB_TEST_CHROME || chromium?.executablePath();
const browserAvailable = !!chromium && chrome && fs.existsSync(chrome);
const shots = process.env.AMB_TEST_SHOTS;

const LONG = "Turn meeting notes into a structured recap with decisions, owners and due dates. Keep decisions and do not add facts that were missing from the source. ".repeat(5).trim();
const BODY = [
  "# 先确定纪要格式", "", "先阅读原始记录，再决定输出短纪要还是完整大纲。", "", "## 建议结构", "", "- 背景与讨论范围", "- 已做决定与负责人", "",
  "---", "", "分隔线下面的正文", "", "```bash", "echo code-kept", "```", "", "![远程图](https://img.example.invalid/pixel.png)", "",
  "<script>window.__pwned = 1</script>", "", "[外链](https://example.invalid/page)", "", ...Array.from({ length: 60 }, (_, i) => `第 ${i + 1} 段说明。\n`),
].join("\n");
const header = (name: string, description: string, extra = "") => `---\nname: ${name}\ndescription: ${description}\n${extra}---\n`;

let app: App, llm: Awaited<ReturnType<typeof mockOpenAI>>, root: string, base: string, browser: any;
const ids: Record<string, string> = {};

beforeAll(async () => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "amb-skill-detail-")));
  llm = await mockOpenAI({ models: ["gpt-4o-mock"], reply: () => "好的" });
  app = new App(loadConfig({ dataDir: path.join(root, "data"), env: { AMB_MAGPIE_BASE_URL: llm.url + "/v1", AMB_MAGPIE_API_KEY: "test-key", AMB_UI_PORT: "0", AMB_WEIXIN_API_BASE: "http://127.0.0.1:9", AMB_DEFAULT_MODEL: "gpt-4o-mock" } }), { printQrToTerminal: false });
  await app.start();
  (app as any).desktop = { pickFolder: async () => undefined, autostart: () => ({ supported: false, on: false }) };
  base = app.web!.url.replace(/\/$/, "");
  const add = (name: string, title: string, text: string, o: { description: string; example?: string; location?: string }) => {
    const e = app.userSkills.library.add({ files: [{ path: "SKILL.md", data: Buffer.from(text) }], name, title, description: o.description, ...(o.example ? { example: o.example } : {}), source: { type: "local", root: "U04", location: o.location ?? `~/.local/share/agent-tools/office-toolkit/plugins/nested/folder/with/a/rather/long/path/that/does/not/fit/skills/${name}`, installedAt: Date.UTC(2026, 10, 25, 2, 20) }, completed: [], depsUnverified: false, imported: true, importId: `i-${name}`, itemKey: name } as any);
    app.userSkills.useLibrary(e.id, "default", true);
    ids[name] = e.id;
  };
  add("meeting-notes", "整理会议纪要", header("meeting-notes", LONG) + BODY, { description: LONG, example: "用整理会议纪要帮我整理昨天的例会" });
  add("broken-head", "坏头信息", "---\nname: broken-head\ndescription: a: b: [\n---\n# 正文还在\n", { description: "short" });
  add("short-one", "短技能", header("short-one", "短") + "一句话。\n", { description: "短" });
  add("empty-doc", "空说明", header("empty-doc", "x"), { description: "" });
  if (browserAvailable) browser = await chromium.launch({ executablePath: chrome, args: ["--no-sandbox"] });
}, 60_000);
afterAll(async () => {
  await browser?.close();
  await app?.stop();
  await llm?.close();
  fs.rmSync(root, { recursive: true, force: true });
});

async function open(viewport = { width: 1280, height: 860 }) {
  const context = await browser.newContext({ viewport, locale: "zh-CN", permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.setDefaultNavigationTimeout(45_000);
  await signIn(page, base);
  await page.addInitScript(() => { try { localStorage.setItem("amb-lang", "zh-CN"); } catch { /* 私密窗口 */ } });
  return { context, page };
}
const row = (page: any, name: string) => page.locator(".skill-list .skill-item", { hasText: name });

describe.skipIf(!browserAvailable)("技能详情弹框", () => {
  it("加宽、不超过四分之三、只滚正文；元数据、路径复制、描述展开、说明预览；关闭后回到原来的焦点", async () => {
    const { context, page } = await open();
    const outside: string[] = [];
    page.on("request", (r: any) => { if (r.url().includes("example.invalid")) outside.push(r.url()); });
    try {
      await page.goto(`${base}/#/bot/default/settings/skills`);
      const view = row(page, "整理会议纪要").getByRole("button", { name: "查看 整理会议纪要" });
      await view.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "整理会议纪要" });
      await dialog.getByRole("heading", { name: "先确定纪要格式" }).waitFor();
      await page.waitForTimeout(300);
      if (shots) await page.screenshot({ path: path.join(shots, "detail.png") });
      const box = (await dialog.boundingBox())!;
      expect(box.width).toBeGreaterThan(700);
      expect(box.height).toBeLessThanOrEqual(860 * 0.75 + 1);
      expect(Math.abs(box.x - (1280 - box.x - box.width))).toBeLessThan(2);
      // 只有正文一个纵向滚动区
      expect(await dialog.evaluate((el: HTMLElement) => [el, ...el.querySelectorAll<HTMLElement>("*")].filter((x) => /auto|scroll/.test(getComputedStyle(x).overflowY) && x.scrollHeight > x.clientHeight + 1).map((x) => x.className))).toEqual(["sheet-body"]);
      expect(await dialog.locator(".sheet-body").evaluate((el: HTMLElement) => el.scrollWidth <= el.clientWidth)).toBe(true);
      // 元数据五项，位置不和时间同排
      for (const label of ["来源", "使用它的机器人", "文件", "导入时间", "位置"]) expect(await dialog.locator("dt", { hasText: label }).first().isVisible()).toBe(true);
      const at = (label: string) => dialog.locator(".sd-field", { has: page.locator("dt", { hasText: label }) }).first().boundingBox();
      expect((await at("位置"))!.y).toBeGreaterThan((await at("导入时间"))!.y + 20);
      // 复制完整路径（~ 展开成这台电脑上的完整路径），界面上中间省略
      await dialog.getByRole("button", { name: "复制", exact: true }).first().click();
      await dialog.getByText("已复制").waitFor();
      const full = path.join(os.homedir(), ".local/share/agent-tools/office-toolkit/plugins/nested/folder/with/a/rather/long/path/that/does/not/fit/skills/meeting-notes");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(full);
      expect(await dialog.locator(".cut-tail").first().textContent()).toBe("/skills/meeting-notes");
      await dialog.locator(".sd-path .cut-line").focus();
      // 描述最多三行，能展开和收起
      const desc = dialog.locator(".sd-desc");
      const lineHeight = await desc.evaluate((el: HTMLElement) => parseFloat(getComputedStyle(el).lineHeight));
      expect((await desc.boundingBox())!.height).toBeLessThanOrEqual(lineHeight * 3 + 2);
      await dialog.getByRole("button", { name: "展开" }).click();
      expect((await desc.boundingBox())!.height).toBeGreaterThan(lineHeight * 3 + 2);
      await dialog.getByRole("button", { name: "收起" }).click();
      expect(await dialog.getByRole("heading", { name: "描述" }).isVisible()).toBe(true);
      // 示例口令在详情里
      await dialog.getByText("用整理会议纪要帮我整理昨天的例会").waitFor();
      // 说明：没有 YAML，正文的分隔线和代码还在，脚本不执行，图片不外连
      const doc = dialog.locator(".sd-doc");
      expect(await doc.textContent()).not.toContain("name: meeting-notes");
      expect(await doc.textContent()).toContain("分隔线下面的正文");
      expect(await doc.textContent()).toContain("echo code-kept");
      expect(await doc.locator("hr").count()).toBe(1);
      expect(await doc.locator("img").count()).toBe(0);
      expect(await page.evaluate(() => (window as any).__pwned)).toBeUndefined();
      expect(outside).toEqual([]);
      // 滚到底，标题和关闭还在；Tab 不落到背景
      await dialog.locator(".sheet-body").evaluate((el: HTMLElement) => el.scrollTo(0, el.scrollHeight));
      const close = dialog.getByRole("button", { name: "关闭" });
      expect(await close.isVisible()).toBe(true);
      for (let i = 0; i < 14; i++) {
        await page.keyboard.press("Tab");
        expect(await page.evaluate(() => !!document.activeElement?.closest(".sheet, .pop"))).toBe(true);
      }
      await close.focus();
      await page.waitForFunction(() => !document.querySelector(".pop"));
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "detached" });
      await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "查看 整理会议纪要");
    } finally {
      await context.close();
    }
  }, 90_000);

  it("短内容不撑满；坏头信息显示文本并说明；没有说明、没有描述各自说明", async () => {
    const { context, page } = await open();
    try {
      await page.goto(`${base}/#/bot/default/settings/skills`);
      await row(page, "短技能").getByRole("button", { name: "查看 短技能" }).click();
      const short = page.getByRole("dialog", { name: "短技能" });
      await short.getByText("一句话。").waitFor();
      expect((await short.boundingBox())!.height).toBeLessThan(860 * 0.7);
      expect(await short.getByText("试试这样说").count()).toBe(0);
      expect(await short.getByRole("button", { name: "展开" }).count()).toBe(0);
      await short.getByRole("button", { name: "关闭" }).click();
      await row(page, "坏头信息").getByRole("button", { name: "查看 坏头信息" }).click();
      const broken = page.getByRole("dialog", { name: "坏头信息" });
      await broken.getByText("说明格式异常，已显示文本").waitFor();
      expect(await broken.locator(".sd-plain").textContent()).toContain("# 正文还在");
      await broken.getByRole("button", { name: "关闭" }).click();
      await row(page, "空说明").getByRole("button", { name: "查看 空说明" }).click();
      const empty = page.getByRole("dialog", { name: "空说明" });
      await empty.getByText("没有技能说明").waitFor();
      await empty.getByText("暂无描述").waitFor();
      // 点遮罩关闭
      await page.mouse.click(8, 400);
      await empty.waitFor({ state: "detached" });
    } finally {
      await context.close();
    }
  }, 90_000);

  it("窄窗、矮窗能看完和关闭；读取失败在原处重试；晚到的结果不串到别的技能", async () => {
    const { context, page } = await open({ width: 420, height: 420 });
    try {
      let fail = true;
      await page.route(`**/skill-library/items/${encodeURIComponent(ids["meeting-notes"])}`, async (r: any) => {
        if (fail) return r.fulfill({ status: 500, contentType: "application/json", body: "{}" });
        await new Promise((done) => setTimeout(done, 600));
        return r.continue();
      });
      await page.goto(`${base}/#/bot/default/settings/skills`);
      await row(page, "整理会议纪要").getByRole("button", { name: "查看 整理会议纪要" }).click();
      const dialog = page.getByRole("dialog", { name: "整理会议纪要" });
      await dialog.getByText("无法读取").first().waitFor();
      // 列表里已有的字段（描述）还在
      expect(await dialog.locator(".sd-desc").textContent()).toContain("Turn meeting notes");
      fail = false;
      await dialog.getByRole("button", { name: "重试" }).first().click();
      await dialog.getByRole("heading", { name: "先确定纪要格式" }).waitFor();
      const box = (await dialog.boundingBox())!;
      expect(box.x).toBeGreaterThan(0);
      expect(box.x + box.width).toBeLessThan(420);
      expect(box.height).toBeLessThanOrEqual(420 * 0.75 + 1);
      expect(await dialog.locator(".sheet-body").evaluate((el: HTMLElement) => el.scrollWidth <= el.clientWidth)).toBe(true);
      const close = dialog.getByRole("button", { name: "关闭" });
      expect(await close.isVisible()).toBe(true);
      if (shots) await page.screenshot({ path: path.join(shots, "detail-narrow.png") });
      await close.click();
      // 打开 A（慢）→ 关 → 打开 B：A 的结果不进 B
      await row(page, "整理会议纪要").getByRole("button", { name: "查看 整理会议纪要" }).click();
      await page.keyboard.press("Escape");
      await row(page, "短技能").getByRole("button", { name: "查看 短技能" }).click();
      await page.waitForTimeout(1000);
      const b = page.getByRole("dialog", { name: "短技能" });
      expect(await b.locator(".sd-doc").textContent()).toContain("一句话。");
    } finally {
      await context.close();
    }
  }, 90_000);
});

describe.skipIf(!browserAvailable)("机器人技能列表", () => {
  it("一行描述按词截断、没有示例口令；选中文字不打开详情；没保存上恢复原值并说一句", async () => {
    const { context, page } = await open({ width: 900, height: 860 });
    const runtime = app.agent.skillRuntime;
    // 没有进程在跑：下一条消息启动就会带上，算已生效
    (app.agent as any).skillRuntime = () => undefined;
    try {
      await page.goto(`${base}/#/bot/default/settings/skills`);
      const r = row(page, "整理会议纪要");
      await r.getByText("本机导入").waitFor();
      await r.getByText("已生效").waitFor();
      await page.waitForTimeout(200);
      if (shots) await page.screenshot({ path: path.join(shots, "list.png") });
      expect(await page.locator(".skill-list").textContent()).not.toContain("试试这样说");
      const shown = (await r.locator(".skill-desc > span").first().textContent())!;
      expect(shown.endsWith("…")).toBe(true);
      expect(LONG.startsWith(shown.slice(0, -1))).toBe(true);
      expect(LONG[shown.length - 1]).toMatch(/\s/);
      expect(await r.locator(".skill-desc").getAttribute("title")).toBe(LONG);
      // 点描述看全文，不打开详情
      await r.locator(".skill-desc").click();
      await page.locator(".full-text-pop").waitFor();
      expect(await page.locator(".skill-detail").count()).toBe(0);
      await page.keyboard.press("Escape");
      // 无描述不留空行
      expect(await row(page, "空说明").locator(".skill-desc").count()).toBe(0);
      // 保存失败
      let fail = true;
      await page.route("**/skill-library/items/**/bots/default", (x: any) => (fail ? x.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : x.continue()));
      const sw = r.getByRole("switch", { name: "启用 整理会议纪要" });
      await sw.click();
      await r.getByText("未能保存，请重试").waitFor();
      expect(await sw.getAttribute("aria-checked")).toBe("true");
      fail = false;
      await sw.click();
      await page.waitForFunction(() => document.querySelector('[data-skill="meeting-notes"] [role=switch]')?.getAttribute("aria-checked") === "false");
      expect(await r.getByText("未能保存，请重试").count()).toBe(0);
      expect(await r.getByText("已生效").count()).toBe(0);
      // 有任务在跑：关掉的也写「当前任务结束后生效」
      const digest = app.userSkills.library.get(ids["meeting-notes"])!.digest;
      (app.agent as any).skillRuntime = () => ({ running: true, starting: false, busy: true, applied: new Map([["meeting-notes", digest]]) });
      await page.reload();
      await r.getByText("当前任务结束后生效").waitFor();
      await row(page, "短技能").getByText("当前任务结束后生效").waitFor();
      expect(await row(page, "短技能").getByText("已生效").count()).toBe(0);
    } finally {
      (app.agent as any).skillRuntime = runtime;
      await context.close();
    }
  }, 90_000);
});
