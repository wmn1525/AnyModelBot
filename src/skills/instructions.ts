/**
 * 技能详情里的「技能说明」（PRD 2026-11-25 R2）：去掉开头格式正确、能解析的 YAML 头信息，只留正文给界面按 Markdown 显示。
 * - 没有头信息：全文就是正文；正文里的 ---、代码块原样不动。
 * - 头信息开了头却没结尾、YAML 解析不了、不是键值：format 是 text，正文是完整原文（界面按纯文本显示并说明）。
 */
import { parseDocument } from "yaml";

export interface SkillDoc {
  body: string;
  format: "markdown" | "text";
}

const OPEN = /^---[ \t]*\r?\n/;
const CLOSE = /^---[ \t]*$/m;

export function skillDoc(raw: string): SkillDoc {
  const text = raw.replace(/^﻿/, "");
  const open = OPEN.exec(text);
  if (!open) return { body: text, format: "markdown" };
  const rest = text.slice(open[0].length);
  const close = CLOSE.exec(rest);
  if (!close || !validHeader(rest.slice(0, close.index))) return { body: text, format: "text" };
  return { body: rest.slice(close.index + close[0].length).replace(/^\r?\n/, ""), format: "markdown" };
}

function validHeader(yaml: string): boolean {
  try {
    const doc = parseDocument(yaml, { prettyErrors: false });
    if (doc.errors.length) return false;
    const data: unknown = doc.toJS({ maxAliasCount: 0 });
    return data === null || (typeof data === "object" && !Array.isArray(data));
  } catch {
    return false;
  }
}

/** 读说明正文；读不到时只有 docError，其余字段照样给界面 */
export function readSkillDoc(read: () => string): { instructions: string; doc: SkillDoc } | { docError: true } {
  let text: string;
  try {
    text = read();
  } catch {
    return { docError: true };
  }
  return { instructions: text, doc: skillDoc(text) };
}
