/**
 * 对话里的公式、图表、提示块、脚注、内嵌 HTML（解析）：认得出、认不错（价格和环境变量不是公式）、流式中途不散架、不把可执行的东西带进属性。
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error 前端模块是无类型的原生 ES 模块
import { inlineText, parseInline, parseMarkdown, parseUserText } from "../ui/lib/markdown.js";
// @ts-expect-error 前端模块是无类型的原生 ES 模块
import { drawable } from "../ui/lib/diagram.js";
// @ts-expect-error 前端模块是无类型的原生 ES 模块
import { normalizeTex } from "../ui/lib/math.js";
// @ts-expect-error 前端模块是无类型的原生 ES 模块
import { headingLines } from "../ui/lib/preview-types.js";

const math = (tex: string, display = false) => ({ t: "math", tex, display });
const block = (tex: string, open = false) => ({ t: "math", tex, open });
/** 一句话里认出的公式 */
const found = (s: string) => {
  const out: string[] = [];
  const walk = (n: any): void => {
    if (Array.isArray(n)) n.forEach(walk);
    else if (n && typeof n === "object") {
      if (n.t === "math") out.push(n.tex);
      Object.values(n).forEach(walk);
    }
  };
  walk(parseInline(s));
  return out;
};

describe("公式：行内", () => {
  it("$…$、$$…$$、\\(…\\)、\\[…\\]、$`…`$", () => {
    expect(parseInline("能量$E=mc^2$守恒")).toEqual(["能量", math("E=mc^2"), "守恒"]);
    expect(parseInline("设 \\(x_1\\)，则 \\[x_1^2 = 2\\] 成立")).toEqual(["设 ", math("x_1"), "，则 ", math("x_1^2 = 2", true), " 成立"]);
    expect(parseInline("得 $$a+b$$ 为")).toEqual(["得 ", math("a+b", true), " 为"]);
    expect(parseInline("$`a_1`$")).toEqual([math("a_1")]);
    expect(found("第 $n$ 项、the $n$th、$x$、$y$ 和 $\\text{速度} = v$，$速度 = \\frac{s}{t}$")).toEqual(["n", "n", "x", "y", "\\text{速度} = v", "速度 = \\frac{s}{t}"]);
  });
  it("公式里的 * _ [ ] 不当成强调和链接，强调里可以有公式", () => {
    expect(found("$a*b*c$ 和 $[x](y)_1$ 与 $x_{1}_y$")).toEqual(["a*b*c", "[x](y)_1", "x_{1}_y"]);
    expect(parseInline("**设 $a*b$ 为正**")).toEqual([{ t: "b", c: ["设 ", math("a*b"), " 为正"] }]);
    expect(parseInline("*斜 $a*b$ 体*")).toEqual([{ t: "i", c: ["斜 ", math("a*b"), " 体"] }]);
  });
  it.each([
    "花了 $5，省了 $10", "$5 到 $10", "$5-$10", "$20/month 或 200$/year", "价格是$5或者10$", "It costs $5 million or 10$ total", "US$5 and HK$40",
    "$PATH:$HOME/bin", "$HOME 和 $USER", "echo $A$B", "\\$x\\$", "`$x$`", "$ x $", "只有一个 $ 符号", "$$", "$5，共$",
    "见 \\[1\\] 和 \\[2, 3\\]", "\\[文档\\](https://a.b)", "item\\(s\\)", "\\(可选\\)",
  ])("不是公式：%s", (s) => expect(found(s)).toEqual([]));
  it("行内代码、转义照旧", () => {
    expect(parseInline("`$x$` \\$5 a\\*b")).toEqual([{ t: "code", text: "$x$" }, " $5 a*b"]);
    expect(inlineText(parseInline("**粗** $x^2$ [链](https://a.b)"))).toBe("粗 x^2 链");
  });
});

describe("公式：块", () => {
  it("$$ 换行、\\[ \\]、\\begin{…}、```math；里面的 + - 不是列表", () => {
    expect(parseMarkdown("$$\n\\frac{a}{b}\n+ c\n- d\n$$")).toEqual([block("\\frac{a}{b}\n+ c\n- d")]);
    expect(parseMarkdown("\\[\nx = 1\n\\]\n后文")).toEqual([block("x = 1"), { t: "p", c: ["后文"] }]);
    expect(parseMarkdown("$$ x $$。")).toEqual([block("x。")]);
    expect(parseMarkdown("```math\nx^2\n```")).toEqual([block("x^2")]);
    expect(parseMarkdown("\\begin{align}\na &= b \\\\\nc &= d\n\\end{align}")).toEqual([block("\\begin{align}\na &= b \\\\\nc &= d\n\\end{align}")]);
    expect(parseMarkdown("$$\nx\n$$ 其中 x 是长度")).toEqual([block("x"), { t: "p", c: ["其中 x 是长度"] }]);
  });
  it("段落里开头、换行写完", () => {
    expect(parseMarkdown("公式为：$$\nx\n- y\n$$\n完")).toEqual([{ t: "p", c: ["公式为：", math("x\n- y", true), { t: "br" }, "完"] }]);
  });
  it("列表、引用、表格里", () => {
    const [ol] = parseMarkdown("1. 求导：\n   $$\n   2x\n   - 1\n   $$\n2. 完");
    expect(ol.items).toEqual([{ c: ["求导："], sub: [block("2x\n- 1")] }, { c: ["完"], sub: [] }]);
    expect(parseMarkdown("> $$x$$")).toEqual([{ t: "quote", c: [block("x")] }]);
    expect(parseMarkdown("| f | 值 |\n|---|---|\n| $|x|$ | `a|b` |\n| $5 | $10 |")[0].rows).toEqual([[[math("|x|")], [{ t: "code", text: "a|b" }]], [["$5"], ["$10"]]]);
  });
  it("流式：没写完的是 open；误写的 $$ 不吞掉后面的正文", () => {
    expect(parseMarkdown("$$\n\\frac{a}{b")).toEqual([block("\\frac{a}{b", true)]);
    expect(parseMarkdown("\\begin{align}\na &= b")).toEqual([block("\\begin{align}\na &= b", true)]);
    expect(parseMarkdown("$$ 是美元\n\n后文").map((b: any) => b.t)).toEqual(["p", "p"]);
    expect(parseMarkdown("$$\nx = 1\n\n后文没有结束").map((b: any) => b.t)).toEqual(["p", "p"]);
  });
  it("KaTeX 不认识的等价写法", () => {
    expect(normalizeTex("\\begin{eqnarray}a &=& b \\label{e1}\\end{eqnarray}")).toBe("\\begin{align*}a &= b \\end{align*}");
    expect(normalizeTex("\\begin{equation}a \\tag{3}\\end{equation}")).toBe("\\begin{equation*}a \\tag{3}\\end{equation*}");
    expect(normalizeTex("\\begin{multline*}a\\end{multline*}")).toBe("\\begin{gather*}a\\end{gather*}");
  });
});

describe("强调与换行", () => {
  it("粗斜体的各种嵌套", () => {
    const b = (...c: any[]) => ({ t: "b", c }), i = (...c: any[]) => ({ t: "i", c });
    expect(parseInline("***粗斜***后")).toEqual([b(i("粗斜")), "后"]);
    expect(parseInline("**粗 *斜***")).toEqual([b("粗 ", i("斜"))]);
    expect(parseInline("*斜 **粗***")).toEqual([i("斜 ", b("粗"))]);
    expect(parseInline("***粗** 斜*")).toEqual([i(b("粗"), " 斜")]);
    expect(parseInline("**注意：**后文 2*3*4")).toEqual([b("注意："), "后文 2*3*4"]);
  });
  it("==标记==、行尾反斜杠、实体", () => {
    expect(parseInline("==重点== a==b 和 c==d")).toEqual([{ t: "mark", c: ["重点"] }, " a==b 和 c==d"]);
    expect(parseInline("a\\\nb")).toEqual(["a", { t: "br" }, "b"]);
    expect(parseInline("&lt;b&gt; &amp; &#8364; &nope;")).toEqual(["<b> & € &nope;"]);
  });
});

describe("列表里的块", () => {
  it("代码块、表格、第二段、tab 缩进", () => {
    const [ol] = parseMarkdown("1. 第一步\n   ```js\n   a()\n\n   b()\n   ```\n2. 第二步");
    expect(ol.items).toEqual([{ c: ["第一步"], sub: [{ t: "code", lang: "js", text: "a()\n\nb()", open: false }] }, { c: ["第二步"], sub: [] }]);
    expect(parseMarkdown("- 甲\n\n  第二段\n- 乙")[0].items).toEqual([{ c: ["甲"], sub: [{ t: "p", c: ["第二段"] }] }, { c: ["乙"], sub: [] }]);
    expect(parseMarkdown("- a\n\t- b\n\t\t- c")[0].items[0].sub[0].items[0].sub[0].items[0].c).toEqual(["c"]);
    expect(parseMarkdown("1. a\n  - b\n    - c\n2. d")[0].items.map((x: any) => x.sub.length)).toEqual([1, 0]);
  });
  it("代码块里的 tab 原样留着", () => {
    expect(parseMarkdown("```makefile\nall:\n\techo 1\n```")[0].text).toBe("all:\n\techo 1");
  });
});

describe("提示块、脚注、引用链接", () => {
  it("GitHub 的五种和别名；不认识的当普通引用", () => {
    expect(parseMarkdown("> [!WARNING]\n> 小心")).toEqual([{ t: "alert", kind: "warning", title: [], c: [{ t: "p", c: ["小心"] }] }]);
    expect(parseMarkdown("> [!info] 标题\n> 内容")[0]).toMatchObject({ kind: "note", title: ["标题"] });
    expect(parseMarkdown("> [!constructor]\n> x")[0].t).toBe("quote");
  });
  it("脚注按引用顺序编号，没有定义的、没有引用的原样留着", () => {
    const ast = parseMarkdown("甲[^b]乙[^a]丙[^none]\n\n[^a]: 说明 A\n[^b]: 说明 B\n    第二行\n[^unused]: 没人引用");
    expect(ast[0].c).toEqual(["甲", { t: "fn", n: 1 }, "乙", { t: "fn", n: 2 }, "丙[^none]"]);
    expect(ast[ast.length - 1]).toMatchObject({ t: "notes", items: [{ n: 1, c: [{ t: "p", c: ["说明 B", { t: "br" }, "第二行"] }] }, { n: 2 }] });
    expect(JSON.stringify(ast)).toContain("没人引用");
  });
  it("引用式链接；编号留方括号；危险地址不成链接", () => {
    expect(parseMarkdown("[文档][d] 和 [1]\n\n[d]: https://a.b \"题\"\n[1]: https://c.d")).toEqual([{ t: "p", c: [{ t: "a", href: "https://a.b", c: ["文档"] }, " 和 ", { t: "a", href: "https://c.d", c: ["[1]"] }] }]);
    expect(JSON.stringify(parseMarkdown("[x][d]\n\n[d]: javascript:alert(1)"))).not.toContain("href");
    expect(parseMarkdown("[注]: 说明文字")).toEqual([{ t: "p", c: ["[注]: 说明文字"] }]);
  });
  it("裸的 www 和邮箱", () => {
    expect(parseInline("www.a.com、x@y.com 和 git@github.com:a/b、foo@1.2.3")).toEqual([
      { t: "a", href: "https://www.a.com", c: ["www.a.com"] }, "、", { t: "a", href: "mailto:x@y.com", c: ["x@y.com"] }, " 和 git@github.com:a/b、foo@1.2.3",
    ]);
  });
});

describe("内嵌 HTML", () => {
  it("行内：换行、上下标、按键、表格单元格里的列表", () => {
    expect(parseInline("1<br>2<br/>3")).toEqual(["1", { t: "br" }, "2", { t: "br" }, "3"]);
    expect(parseInline("H<sub>2</sub>O <kbd>Ctrl</kbd> <b>粗</b>")).toEqual(["H", { t: "el", tag: "sub", c: ["2"] }, "O ", { t: "el", tag: "kbd", c: ["Ctrl"] }, " ", { t: "b", c: ["粗"] }]);
    expect(parseMarkdown("| a |\n|---|\n| <ul><li>甲</li><li>乙</li></ul> |")[0].rows[0][0]).toEqual([{ t: "list", ordered: false, items: [["甲"], ["乙"]] }]);
  });
  it("折叠块里是 Markdown；正在输出的折叠块先显示着", () => {
    expect(parseMarkdown("<details open>\n<summary>更多 <b>内容</b></summary>\n\n- 甲\n\n```js\na()\n```\n</details>\n后文")).toEqual([
      { t: "details", open: true, summary: ["更多 ", { t: "b", c: ["内容"] }], c: [{ t: "ul", start: undefined, items: [{ c: ["甲"], sub: [] }] }, { t: "code", lang: "js", text: "a()", open: false }] },
      { t: "p", c: ["后文"] },
    ]);
    expect(parseMarkdown("<details><summary>更多</summary>\n\n写到一")[0]).toMatchObject({ t: "details", c: [{ t: "p", c: ["写到一"] }] });
  });
  it("对齐的块、标题、合并单元格的表格、注释", () => {
    expect(parseMarkdown("<p align=\"center\">\n    <img src=\"https://a.b/c.png\" alt=\"图\">\n</p>")).toEqual([{ t: "box", align: "center", c: [{ t: "p", c: [{ t: "img", alt: "图", src: "https://a.b/c.png", title: "" }] }] }]);
    expect(parseMarkdown("<h1 align=\"center\">题</h1>")).toEqual([{ t: "h", level: 1, c: ["题"], align: "center" }]);
    expect(parseMarkdown("<table><tr><th colspan=2>头</th></tr><tr><td>1</td><td>2</td></tr></table>")[0].rows.map((r: any) => r.map((c: any) => [c.th, c.cols, c.c]))).toEqual([[[true, 2, ["头"]]], [[false, 1, ["1"]], [false, 1, ["2"]]]]);
    expect(parseMarkdown("<!-- a\n\nb -->正文")).toEqual([{ t: "p", c: ["正文"] }]);
  });
  it("白名单外的标签、没有配对的标签、事件属性：只会是文字", () => {
    for (const s of ["<script>alert(1)</script>", "<iframe src=\"https://a.b\"></iframe>", "<style>*{}</style>", "<div> 标签用来布局", "List<b> x", "<svg onload=alert(1)>"])
      expect(inlineText(parseMarkdown(s).flatMap((b: any) => b.c)), s).toBe(s);
    const ast = JSON.stringify(parseMarkdown("<a href=\"javascript:alert(1)\" onclick=\"x()\">点</a> <b onmouseover=alert(1)>粗</b>\n\n<div onclick=\"x()\" style=\"position:fixed\">块</div>\n\n<a href=\"java&#115;cript:alert(1)\">点</a>"));
    expect(ast).not.toMatch(/href|onclick|onmouseover|style|javascript/);
    expect(parseInline("<a href=\"https://a.b/?x=1&amp;y=2\">链</a>")).toEqual([{ t: "a", href: "https://a.b/?x=1&y=2", c: ["链"] }]);
  });
});

describe("整篇文档（右侧预览）", () => {
  it("文件头、--- 标题、缩进代码只在文档里认", () => {
    const src = "---\ntitle: x\n---\n标题\n---\n\n    code()\n\n# 二";
    expect(parseMarkdown(src, { doc: true })).toEqual([
      { t: "code", lang: "yaml", text: "title: x", open: false }, { t: "h", level: 2, c: ["标题"] }, { t: "code", lang: "", text: "code()", open: false }, { t: "h", level: 1, c: ["二"] },
    ]);
    expect(parseMarkdown("上文\n---\n下文").map((b: any) => b.t)).toEqual(["p", "hr", "p"]);
    expect(headingLines(src)).toEqual([{ level: 2, text: "标题", line: 4 }, { level: 1, text: "二", line: 9 }]);
    expect(headingLines("大标题\n===\n\n<h2>小</h2>\n\n## 含 $x^2$\n\n- 列表\n  # 不算")).toEqual([{ level: 1, text: "大标题", line: 1 }, { level: 2, text: "小", line: 4 }, { level: 2, text: "含 x^2", line: 6 }]);
  });
});

describe("用户消息", () => {
  it("代码和公式照原意，其余记号原样", () => {
    expect(parseUserText("# 不是标题\n**不是粗体** 解 $x^2=1$ 和 `a*b`\n- 不是列表")).toEqual([{ t: "text", c: ["# 不是标题\n**不是粗体** 解 ", math("x^2=1"), " 和 ", { t: "code", text: "a*b" }, "\n- 不是列表"] }]);
    expect(parseUserText("看：\n```js\na()\n```\n$$\nx\n$$\n完 https://a.b")).toEqual([
      { t: "text", c: ["看："] }, { t: "code", lang: "js", text: "a()", open: false }, block("x"), { t: "text", c: ["完 ", { t: "a", href: "https://a.b", c: ["https://a.b"] }] },
    ]);
    expect(parseUserText("没关上的 ```js\na()\n花了 $5 和 $6")).toEqual([{ t: "text", c: ["没关上的 ```js\na()\n花了 $5 和 $6"] }]);
  });
});

describe("图表", () => {
  it("能带出请求、能执行的写法不画，只显示源码", () => {
    expect(drawable("graph TD\n  A[开始] --> B{判断}")).toBe(true);
    for (const s of ["", "graph TD\n A@{ img: \"https://x/y.png\" }", "graph TD\n classDef a fill:url(https://x)", "%%{init: {'themeCSS': '@import x'}}%%\ngraph TD", "graph TD\n A[<img src=x>]", "graph TD\n click A \"javascript:alert(1)\"", "x".repeat(40_000)])
      expect(drawable(s), s.slice(0, 40)).toBe(false);
  });
});

describe("健壮性", () => {
  it("任意片段、任意截断都能解析完，且不丢字", () => {
    const bits = ["$", "$$", "\\[", "\\]", "\\(", "\\)", "\\begin{align}", "\\end{align}", "***", "**", "*", "_", "~~", "==", "`", "```", "~~~", "\n", "\n\n", "- ", "1. ", "  ", "\t", "> ", "[!NOTE]", "[^1]", "[^1]: ", "[a](", ")", "[", "]", "<details>", "</details>", "<summary>", "<b>", "</b>", "<table>", "<tr>", "<td>", "<!--", "-->", "<ul><li>", "|", "|---|", "&lt;", "&", "#", "# ", "---", "===", "字", "x", "5", " ", "\\", "https://a.b", "a@b.co"];
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
    for (let k = 0; k < 3000; k++) {
      const s = Array.from({ length: 1 + rnd(30) }, () => bits[rnd(bits.length)]).join("");
      for (const opts of [false, { doc: true, files: true, lines: true }]) expect(() => parseMarkdown(s, opts), JSON.stringify(s)).not.toThrow();
      expect(() => parseUserText(s), JSON.stringify(s)).not.toThrow();
    }
  });
  it("很长的回复、很深的嵌套也快", () => {
    const at = performance.now();
    parseMarkdown("> ".repeat(500) + "x");
    parseMarkdown("- a\n".repeat(5000));
    parseMarkdown("$$\n".repeat(400));
    parseMarkdown("*a ".repeat(3000));
    parseMarkdown("[".repeat(3000));
    parseMarkdown("<div>".repeat(300) + "\n" + "<div>\n".repeat(300));
    expect(performance.now() - at).toBeLessThan(4000);
  });
});

describe("随应用分发的库", () => {
  it("KaTeX 和 Mermaid 的文件、许可齐全，样式只引用带着的字体", () => {
    const dir = path.join(import.meta.dirname, "../ui/vendor");
    for (const f of ["katex/katex.mjs", "katex/contrib/mhchem.mjs", "katex/LICENSE", "katex/VERSION", "mermaid/mermaid.esm.min.mjs", "mermaid/LICENSE", "mermaid/VERSION"]) expect(fs.existsSync(path.join(dir, f)), f).toBe(true);
    const css = fs.readFileSync(path.join(dir, "katex/katex.css"), "utf8");
    expect(css.startsWith("@layer components{")).toBe(true);
    const fonts = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
    expect(fonts.length).toBeGreaterThan(15);
    for (const f of fonts) expect(fs.existsSync(path.join(dir, "katex", f)), f).toBe(true);
    const entry = fs.readFileSync(path.join(dir, "mermaid/mermaid.esm.min.mjs"), "utf8");
    for (const m of entry.matchAll(/["'](\.\/chunks\/[^"']+)["']/g)) expect(fs.existsSync(path.join(dir, "mermaid", m[1])), m[1]).toBe(true);
  });
});
