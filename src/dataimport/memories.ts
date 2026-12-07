/**
 * 记忆文件 → 一条一条的候选（PRD 2026-11-25 R5、R8）。只在本机拆分，不调用模型、不补全、不改原话。
 * 标题、代码块、引用块、文件头不算候选；含密钥的整条（私钥是整块）排除，只报数量，不留文字。
 */
import crypto from "node:crypto";
import { ENTRY_MAX, looksSecret } from "../agent/memory.js";
import { isIdOrCard } from "../agent/about-me.js";
import { findSecrets } from "../skills/redact.js";
import type { MemoryDoc } from "./types.js";

export interface MemoryCandidate {
  key: string;
  digest: string;
  text: string;
  location: string;
  tooLong: boolean;
}

export const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 32);
/** 比是不是同一句：不分大小写，不管空白和标点 */
export const squash = (s: string) => s.replace(/İ/g, "I").toLowerCase().replace(/[\s，。,.!！?？；;：:、"'“”‘’「」]/g, "");

const PEM = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g;
/** 变量名像密钥的赋值（API_KEY=…、secret: …） */
const ASSIGN = /\b[A-Za-z0-9_.-]*(?:api[_-]?key|access[_-]?key|secret|token|passw(?:or)?d|passphrase|private[_-]?key|credential)[A-Za-z0-9_-]*\s*[=:：]\s*\S+/i;

/** 明确的密钥、令牌、密码；证件号和卡号「关于我」本来就不存，也算 */
export function hasSecret(text: string): boolean {
  return looksSecret(text) || isIdOrCard(text) || ASSIGN.test(text) || findSecrets(text).length > 0;
}

/** 太长的一段按句子分；一句就太长的原样留着（不能选，不截断） */
function pieces(text: string): string[] {
  if (text.length <= ENTRY_MAX) return [text];
  return [...new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(text)].map((x) => x.segment.trim()).filter(Boolean);
}

export function splitMemories(docs: MemoryDoc[]): { candidates: MemoryCandidate[]; secrets: number } {
  const candidates: MemoryCandidate[] = [];
  const seen = new Set<string>();
  let secrets = 0;
  for (const doc of docs) {
    let src = doc.text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
    src = src.replace(/^---\n[\s\S]*?\n---(?:\n|$)/, "").replace(/<!--[\s\S]*?-->/g, "");
    src = src.replace(PEM, () => (secrets++, "\n\n"));
    const blocks: string[] = [];
    let para: string[] = [];
    let fence = "";
    const flush = () => {
      if (para.length) blocks.push(para.join(" "));
      para = [];
    };
    for (const line of src.split("\n")) {
      const mark = /^\s*(```+|~~~+)/.exec(line)?.[1];
      if (fence) {
        if (mark?.startsWith(fence)) fence = "";
        // 代码块不是个人事实；里面有密钥的也算排除了一项
        else if (hasSecret(line)) secrets++;
        continue;
      }
      if (mark) {
        flush();
        fence = mark;
        continue;
      }
      if (!line.trim() || /^\s*#{1,6}\s/.test(line) || /^\s*(?:[-*_]\s*){3,}$/.test(line) || /^\s*[>|]/.test(line)) {
        flush();
        continue;
      }
      const item = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(line);
      if (item) {
        flush();
        para = [item[1].trim()];
      } else para.push(line.trim());
    }
    flush();
    for (const block of blocks) {
      if (hasSecret(block)) {
        secrets++;
        continue;
      }
      for (const raw of pieces(block.replace(/\s+/g, " ").trim())) {
        const id = squash(raw);
        if (!id || seen.has(id)) continue;
        seen.add(id);
        candidates.push({ key: sha(`${doc.location}\n${id}`), digest: sha(id), text: raw, location: doc.location, tooLong: raw.length > ENTRY_MAX });
      }
    }
  }
  return { candidates, secrets };
}

/** 两句话像不像在说同一件事（字的两两相邻，Dice 系数）：只用来提醒用户核对，不用来合并或覆盖 */
export function likeness(a: string, b: string): number {
  const grams = (s: string) => {
    const t = squash(s);
    const out = new Map<string, number>();
    for (let i = 0; i < t.length - 1; i++) out.set(t.slice(i, i + 2), (out.get(t.slice(i, i + 2)) ?? 0) + 1);
    return out;
  };
  const x = grams(a);
  const y = grams(b);
  let same = 0;
  let total = 0;
  for (const n of x.values()) total += n;
  for (const n of y.values()) total += n;
  for (const [g, n] of x) same += Math.min(n, y.get(g) ?? 0);
  return total ? (2 * same) / total : 0;
}

/** 最像的一句现有内容（像到要提醒的程度才给） */
export function closest(text: string, lines: string[]): string | undefined {
  let best: { line: string; score: number } | undefined;
  for (const line of lines) {
    const a = squash(text);
    const b = squash(line);
    const score = a && b && (a.includes(b) || b.includes(a)) ? 1 : likeness(text, line);
    if (score >= 0.35 && (!best || score > best.score)) best = { line, score };
  }
  return best?.line;
}
