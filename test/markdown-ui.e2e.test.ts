/**
 * 对话里的公式、图表、提示块、脚注、代码着色（真实浏览器）：KaTeX 和 Mermaid 用到时才加载并真的排出来；写错的显示原文；
 * 选中公式复制得到 LaTeX；图表换主题重画、看源码、不让画的写法不发请求；用户消息里的公式和代码。没有浏览器的最小 CI 镜像上跳过。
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

const REPLY = String.raw`# 求和公式 $S_n$

行内 $E=mc^2$，化学式 $\ce{2H2 + O2 -> 2H2O}$，价格 $5 到 $10。写错的 $\frac{a$ 与 $\nosuchcmd{x}$。

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

\begin{align}
a &= b + c \\
  &= d
\end{align}

1. 代码：
   ${"```"}python
   def f(x):
       return x ** 2
   ${"```"}
2. 再看 ***粗斜*** 与 ==标记==

${"```"}mermaid
flowchart LR
  A[开始] --> B{通过?}
  B -->|是| C[完成]
  B -->|否| A
${"```"}

${"```"}mermaid
flowchart LR
  A[[[ 写错了
${"```"}

${"```"}diff
- 旧
+ 新
${"```"}

> [!WARNING]
> 这一步**不可撤销**

<details><summary>推导</summary>

第一步 $a_1$

</details>

| 名称 | 公式 |
|---|---|
| 绝对值 | $|x|$ |
| 水 | H<sub>2</sub>O<br>第二行 |

见脚注[^1]。

[^1]: 来源说明
`;
let app: App, llm: Awaited<ReturnType<typeof mockOpenAI>>, root: string, base: string, browser: any;

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "amb-md-e2e-"));
  llm = await mockOpenAI({ models: ["gpt-4o-mock"], reply: () => "好的" });
  app = new App(loadConfig({ dataDir: root, env: { AMB_MAGPIE_BASE_URL: llm.url + "/v1", AMB_MAGPIE_API_KEY: "test-key", AMB_UI_PORT: "0", AMB_AGENT: "off", AMB_WEIXIN_API_BASE: "http://127.0.0.1:9", AMB_DEFAULT_MODEL: "gpt-4o-mock" } }), { printQrToTerminal: false });
  await app.start();
  base = app.web!.url.replace(/\/$/, "");
  if (browserAvailable) browser = await chromium.launch({ executablePath: chrome, args: ["--no-sandbox"] });
});
afterAll(async () => { await browser?.close(); await app?.stop(); await llm?.close(); fs.rmSync(root, { recursive: true, force: true }); });

/** 在真实页面里直接用界面的 Markdown 组件画一段，不依赖对话接口 */
async function open(text: string, user = "") {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors: string[] = [];
  const requests: string[] = [];
  page.on("pageerror", (e: Error) => errors.push(e.message));
  page.on("request", (r: any) => requests.push(r.url()));
  await signIn(page, base);
  await page.goto(base + "/");
  await page.waitForSelector("#app > *");
  // 写成脚本标签：evaluate 里的 import() 会被 vitest 改写
  await page.addScriptTag({ type: "module", content: `
    import { h, render } from "preact";
    import { Markdown, Linkified } from "/amb/static/components/markdown.js";
    const host = document.createElement("div");
    host.id = "md-test";
    host.style.cssText = "position:fixed;inset:0;z-index:9999;width:768px;overflow:auto;background:var(--surface-solid)";
    document.body.append(host);
    window.mdRender = (text, user) => render(h("div", { class: "chat-col" }, user ? h("div", { class: "msg-row user" }, h("div", { class: "msg" }, h(Linkified, { text: user }))) : null,
      h("div", { class: "msg-row assistant" }, h("div", { class: "msg" }, h(Markdown, { text })))), host);
  ` });
  await page.waitForFunction(() => !!(window as any).mdRender);
  await page.evaluate(([text, user]: string[]) => (window as any).mdRender(text, user), [text, user]);
  return { page, errors, requests };
}

describe.skipIf(!browserAvailable)("对话里的富文本（浏览器）", () => {
  it("公式、图表、代码着色、提示块都真的排出来；写错的显示原文", async () => {
    const { page, errors, requests } = await open(REPLY);
    await page.waitForSelector(".md .katex", { timeout: 10_000 });
    await page.waitForSelector(".md-diagram img", { timeout: 20_000 });
    expect(await page.locator("h1 .katex").count()).toBe(1);
    expect(await page.locator(".md-math .katex-display").count()).toBe(2);
    expect(await page.locator(".md td .katex").count()).toBe(1);
    expect(await page.locator(".md-formula.raw").allTextContents()).toEqual(["\\frac{a", "\\nosuchcmd{x}"]);
    expect(await page.locator(".md p").first().innerText()).toContain("价格 $5 到 $10");
    // 样式和字体来自本地
    expect(requests.some((u) => u.endsWith("/vendor/katex/katex.css"))).toBe(true);
    expect(requests.every((u) => u.startsWith(base) || u.startsWith("data:") || u.startsWith("blob:"))).toBe(true);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector(".katex .mathnormal")!).fontFamily)).toContain("KaTeX_Math");
    // 图：一张画出来，一张写错显示源码
    expect(await page.locator(".md-diagram img").count()).toBe(1);
    const size = await page.evaluate(() => { const i = document.querySelector<HTMLImageElement>(".md-diagram img")!; return [i.complete, i.naturalWidth]; });
    expect(size[0]).toBe(true);
    expect(size[1]).toBeGreaterThan(50);
    await page.waitForSelector(".md-diagram .lang-note");
    expect(await page.locator("body > svg, body > div[id^=d]").count()).toBe(0);
    // 代码着色
    await page.waitForSelector(".md li .codeblock .hljs-keyword");
    await page.waitForSelector(".codeblock .hljs-addition");
    expect(await page.locator(".md-alert.warning strong").innerText()).toBe("不可撤销");
    expect(await page.locator(".md-details .katex").isVisible()).toBe(false);
    await page.locator(".md-details summary").click();
    expect(await page.locator(".md-details .katex").isVisible()).toBe(true);
    expect(await page.locator(".md-fn button").innerText()).toBe("1");
    await page.locator(".md-fn button").click();
    expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.fn)).toBe("1");
    // 没有横向撑破
    expect(await page.evaluate(() => { const e = document.getElementById("md-test")!; return e.scrollWidth - e.clientWidth; })).toBeLessThanOrEqual(0);
    if (process.env.AMB_SHOTS) {
      await page.setViewportSize({ width: 800, height: 2300 });
      await page.screenshot({ path: path.join(process.env.AMB_SHOTS, "md-light.png"), fullPage: true });
    }
    // 换主题：图重画
    const before = await page.locator(".md-diagram img").getAttribute("src");
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await page.waitForFunction((src: string) => document.querySelector(".md-diagram img")?.getAttribute("src") !== src, before);
    if (process.env.AMB_SHOTS) await page.screenshot({ path: path.join(process.env.AMB_SHOTS, "md-dark.png"), fullPage: true });
    // 看源码、再回来
    await page.locator(".md-diagram .bar button").nth(1).click();
    expect(await page.locator(".md-diagram").first().innerText()).toContain("flowchart LR");
    await page.locator(".md-diagram").first().locator(".bar button").first().click();
    await page.waitForSelector(".md-diagram img");
    expect(errors).toEqual([]);
    await page.close();
  }, 60_000);

  it("选中复制得到 LaTeX", async () => {
    const { page } = await open("设 $x_1^2$ 为\n\n$$\na+b\n$$\n\n完");
    await page.waitForSelector(".md-math .katex");
    const text = await page.evaluate(() => {
      const r = document.createRange();
      r.selectNodeContents(document.querySelector(".md")!);
      const s = getSelection()!;
      s.removeAllRanges();
      s.addRange(r);
      const data = new DataTransfer();
      document.querySelector(".md")!.dispatchEvent(new ClipboardEvent("copy", { clipboardData: data, bubbles: true, cancelable: true }));
      return data.getData("text/plain");
    });
    expect(text).toContain("设 $x_1^2$ 为");
    expect(text).toContain("$$a+b$$");
    expect(text).not.toContain("x12");
    await page.close();
  }, 30_000);

  it("流式：公式和图写到一半显示原文，写完才排；已经排好的不重排", async () => {
    const { page, errors } = await open("先 $x^2$ 看");
    await page.waitForSelector(".md .katex");
    const step = (text: string) => page.evaluate((text: string) => (window as any).mdRender(text, ""), text);
    await page.evaluate(() => { (document.querySelector(".md .katex") as any).kept = true; });
    await step("先 $x^2$ 看\n\n$$\n\\frac{a}{b");
    expect(await page.locator(".md-math .md-formula.raw").innerText()).toBe("\\frac{a}{b");
    await step("先 $x^2$ 看\n\n$$\n\\frac{a}{b}\n$$\n\n```mermaid\ngraph TD\n  A-->");
    expect(await page.locator(".md-math .katex-display").count()).toBe(1);
    expect(await page.locator(".md-diagram img").count()).toBe(0);
    await step("先 $x^2$ 看\n\n$$\n\\frac{a}{b}\n$$\n\n```mermaid\ngraph TD\n  A-->B\n```\n");
    await page.waitForSelector(".md-diagram img", { timeout: 20_000 });
    expect(await page.evaluate(() => !!(document.querySelector(".md .katex") as any).kept)).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  }, 60_000);

  it("不可信内容：不执行、不发请求", async () => {
    const { page, errors, requests } = await open([
      "$\\href{javascript:window.__x=1}{点}$ $\\includegraphics{https://evil.example/a.png}$ $\\htmlStyle{background:url(https://evil.example/b)}{x}$",
      "<img src=x onerror=\"window.__x=1\"><svg onload=\"window.__x=1\"></svg><script>window.__x=1</script>",
      "```mermaid\nflowchart LR\n  A@{ img: \"https://evil.example/c.png\", label: \"x\" }\n```",
      "```mermaid\nflowchart LR\n  A[\"<img src='https://evil.example/d.png' onerror='window.__x=1'>\"] --> B\n```",
      "```mermaid\nflowchart LR\n  A --> B\n  click A \"javascript:window.__x=1\"\n```",
      "```mermaid\nflowchart LR\n  A[\"正常\"] --> B\n  click B call alert(1)\n```",
    ].join("\n\n"));
    await page.waitForSelector(".md-diagram img", { timeout: 20_000 });
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as any).__x)).toBeUndefined();
    expect(requests.filter((u) => u.includes("evil.example"))).toEqual([]);
    expect(await page.locator(".md-diagram img").count()).toBe(1);
    expect(await page.locator(".md script, .md svg[onload], .md [onerror]").count()).toBe(0);
    expect(errors).toEqual([]);
    await page.close();
  }, 60_000);

  it("用户消息：公式和代码排出来，其余记号原样", async () => {
    const { page } = await open("好", "# 解 $x^2=1$\n```js\nconst a = 1;\n```\n**别动**");
    await page.waitForSelector(".msg-row.user .katex");
    await page.waitForSelector(".msg-row.user .codeblock .hljs-keyword");
    const text = await page.locator(".msg-row.user .msg").innerText();
    expect(text).toContain("# 解");
    expect(text).toContain("**别动**");
    if (process.env.AMB_SHOTS) await page.screenshot({ path: path.join(process.env.AMB_SHOTS, "md-user.png") });
    await page.close();
  }, 30_000);
});
