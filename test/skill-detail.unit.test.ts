// 技能详情（PRD 2026-11-25 R2、R3）：说明的头信息、一行描述从哪里截、路径怎么分、关掉的技能什么时候算还在用、现成的示例口令。
import { describe, expect, it } from "vitest";
import { readSkillDoc, skillDoc } from "../src/skills/instructions.js";
import { skillClosing, skillExample } from "../src/skills/display.js";
import { detailFields, fullLocation } from "../src/web/skills.js";
// @ts-expect-error 界面代码是不经构建的 JS
import { cutWords, splitPath } from "../ui/lib/cut-words.js";

describe("技能说明的头信息", () => {
  it("只去掉开头格式正确、能解析的；正文里的 --- 和代码不动", () => {
    expect(skillDoc("---\nname: a\ndescription: b\n---\n# 标题\n\n---\n\n```yaml\n---\nx: 1\n---\n```\n")).toEqual({ body: "# 标题\n\n---\n\n```yaml\n---\nx: 1\n---\n```\n", format: "markdown" });
    expect(skillDoc("\uFEFF---\r\nname: a\r\n---\r\n正文\r\n")).toEqual({ body: "正文\r\n", format: "markdown" });
    expect(skillDoc("没有头信息\n\n---\n后面\n")).toEqual({ body: "没有头信息\n\n---\n后面\n", format: "markdown" });
    expect(skillDoc("---\n---\n正文")).toEqual({ body: "正文", format: "markdown" });
  });

  it("没结尾、解析不了、不是键值：原文一字不少，按文本显示", () => {
    for (const raw of ["---\nname: a\n# 没有结尾\n", "---\nname: a: b: [\n---\n正文\n", "---\n只是一句话\n---\n正文\n", "---\na: &x 1\nb: *x\n---\n正文\n"]) expect(skillDoc(raw)).toEqual({ body: raw, format: "text" });
  });

  it("读不到时只说读不到", () => {
    expect(readSkillDoc(() => { throw new Error("ENOENT"); })).toEqual({ docError: true });
    expect(readSkillDoc(() => "---\nname: a\n---\n正文")).toMatchObject({ doc: { body: "正文" } });
  });
});

describe("一行放不下", () => {
  const measure = (s: string) => [...s].length;
  it("英文按完整的词，中文按字；一个词就放不下只剩省略号；放得下原样", () => {
    expect(cutWords("Turn meeting notes into a structured recap", 30, measure)).toBe("Turn meeting notes into a…");
    expect(cutWords("把会议记录整理成结构化纪要", 6, measure)).toBe("把会议记录…");
    expect(cutWords("Supercalifragilistic", 8, measure)).toBe("…");
    expect(cutWords("短", 8, measure)).toBe("短");
    expect(cutWords("会议 notes 整理", 6, measure)).toBe("会议…");
  });
  it("路径：末两段留在后一截，拼起来是原值", () => {
    for (const p of ["/Users/you/.local/share/skills/meeting-notes", "C:\\Users\\you\\skills\\meeting-notes", "https://github.com/a/b/tree/main/skills/x"]) {
      const [head, tail] = splitPath(p);
      expect(head + tail).toBe(p);
      expect(tail).toMatch(/^[\\/][^\\/]+[\\/][^\\/]+$/);
    }
    expect(splitPath("/a")).toEqual(["/a", ""]);
  });
});

describe("生效状态和详情字段", () => {
  const skill = { name: "a", digest: "d", enabled: false };
  const applied = new Map([["a", "d"]]);
  it("关掉了但正在跑的任务还用着：到任务结束才停用", () => {
    expect(skillClosing(skill, { running: true, starting: false, busy: true, applied })).toBe(true);
    expect(skillClosing(skill, { running: true, starting: false, busy: false, applied })).toBe(false);
    expect(skillClosing(skill, { running: true, starting: false, busy: true, applied: new Map() })).toBe(false);
    expect(skillClosing({ ...skill, enabled: true }, { running: true, starting: false, busy: true, applied })).toBe(false);
    expect(skillClosing(skill, undefined)).toBe(false);
  });
  it("没有现成口令不凑；缺的字段不给 0；完整路径只给这台电脑", () => {
    expect(skillExample({})).toBe("");
    expect(skillExample({ example: "用它整理" })).toBe("用它整理");
    const ctx = { botName: (id: string) => (id === "x" ? "阿白" : ""), local: true };
    expect(detailFields({ source: { type: "zip", installedAt: 0 }, bots: [], files: 0, bytes: 0 }, ctx)).toEqual({ example: "", usedBy: [] });
    expect(detailFields({ bots: [{ id: "x", on: true }, { id: "gone", on: true }] }, ctx).usedBy).toEqual([{ id: "x", on: true, name: "阿白" }]);
    expect(fullLocation("~/.claude/skills/a", false)).toBe("~/.claude/skills/a");
    expect(fullLocation("~/.claude/skills/a", true)).toMatch(/^[^~].*[\\/]\.claude[\\/]skills[\\/]a$/);
  });
});
