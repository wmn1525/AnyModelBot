/**
 * 从别的应用导入的规则（数据导入，PRD 2026-11-25 R6）开启前还缺什么：有效的未来时间、原话里的本机路径、来源写明的技能和应用。
 * 路径按现在的原话认（改了原话就按新的算）；技能和应用在原话改掉、不再提到之后就不算。
 */
import os from "node:os";
import path from "node:path";
import type { RuleRow } from "../store/db.js";
import { nextRun } from "./schedule.js";

export interface ImportMissing {
  kind: "time" | "path" | "skill" | "app";
  value: string;
}

export interface ImportNeeds {
  pathExists: (p: string) => boolean;
  skillOn: (botId: string, name: string) => boolean;
  appOn: (id: string) => boolean;
}

/** 原话里写死的本机绝对路径（网址里的不算） */
const PATH = /(?:^|[\s"'“”‘’「『（(：:，,=])((?:[A-Za-z]:\\|\/(?:Users|home|Volumes|mnt|opt|var|tmp|root|srv|data)\/|~\/)[^\s"'“”‘’」』）),，。；;]+)/g;

export function localPaths(text: string): string[] {
  return [...new Set([...text.matchAll(PATH)].map((m) => m[1].replace(/[.,:!?！？、]+$/, "")))];
}

export function importMissing(rule: Pick<RuleRow, "botId" | "instruction" | "trigger" | "origin">, needs: ImportNeeds, now: number): ImportMissing[] {
  const o = rule.origin;
  if (!o) return [];
  const out: ImportMissing[] = [];
  if (rule.trigger.kind === "schedule" && nextRun(rule.trigger.schedule, now) === undefined) out.push({ kind: "time", value: "" });
  const edited = rule.instruction !== o.instruction;
  const still = (name: string) => !edited || rule.instruction.toLowerCase().includes(name.toLowerCase());
  const paths = new Set([...localPaths(rule.instruction), ...o.paths.filter(still)]);
  for (const p of paths) if (!needs.pathExists(p.startsWith("~/") ? path.join(os.homedir(), p.slice(2)) : p)) out.push({ kind: "path", value: p });
  for (const s of o.skills) if (still(s) && !needs.skillOn(rule.botId, s)) out.push({ kind: "skill", value: s });
  for (const c of o.connectors) if (still(c) && !needs.appOn(c)) out.push({ kind: "app", value: c });
  return out;
}
