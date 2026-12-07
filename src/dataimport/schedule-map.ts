/**
 * 来源的触发方式 → 这边的时间表。只认含义完全一样的写法；表达不了、缺东西的给出原因，由调用方跳过并写明，
 * 不改成别的频率、不换时区。
 */
import type { Schedule } from "../domain/schedule.js";
import { MIN_EVERY_MIN, nextRun, parseCron, validZone } from "../tasks/schedule.js";
import type { SourceTrigger, TaskMeta } from "./types.js";

/** missing_zone 没写时区 · bad_zone 时区认不出 · expired 一次性的已经过了 · validity 有有效期 · calendar 日历语义表达不了 · incomplete 信息不全 */
export type MapProblem = "missing_zone" | "bad_zone" | "expired" | "validity" | "calendar" | "incomplete";
export type Mapped = { schedule: Schedule; problem?: undefined } | { schedule?: undefined; problem: MapProblem };

const DAYS: Record<string, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
const KNOWN = new Set(["FREQ", "INTERVAL", "BYDAY", "BYHOUR", "BYMINUTE", "BYSECOND", "BYMONTHDAY", "BYMONTH", "WKST"]);
const pad = (n: number) => String(n).padStart(2, "0");
const no = (problem: MapProblem): Mapped => ({ problem });

export function mapTrigger(meta: Pick<TaskMeta, "trigger" | "tz" | "validFrom" | "validUntil">, now: number): Mapped {
  if (!meta.tz) return no("missing_zone");
  if (!validZone(meta.tz)) return no("bad_zone");
  if (meta.validFrom || meta.validUntil) return no("validity");
  const t = meta.trigger;
  if (t.kind === "once") {
    if (!Number.isFinite(t.at) || t.at <= 0) return no("incomplete");
    return t.at <= now ? no("expired") : { schedule: { kind: "once", at: Math.floor(t.at / 60_000) * 60_000, tz: meta.tz } };
  }
  if (t.kind === "cron") {
    const cron = t.cron.trim().replace(/\s+/g, " ");
    return runs(parseCron(cron) ? { kind: "cron", cron, tz: meta.tz } : undefined, now);
  }
  if (t.kind === "rrule") return mapRrule(t, meta.tz, now);
  return no("incomplete");
}

/** 永远不会再跑的（比如 2 月 30 日）也算表达不了 */
const runs = (s: Schedule | undefined, now: number): Mapped => (s && nextRun(s, now) !== undefined ? { schedule: s } : no("calendar"));

function ints(v: string | undefined, lo: number, hi: number): number[] | undefined {
  if (v === undefined) return [];
  const list = v.split(",").map((x) => (/^\d{1,2}$/.test(x.trim()) ? Number(x) : NaN));
  return list.every((n) => n >= lo && n <= hi) ? [...new Set(list)].sort((a, b) => a - b) : undefined;
}

function mapRrule(t: Extract<SourceTrigger, { kind: "rrule" }>, tz: string, now: number): Mapped {
  const parts = new Map<string, string>();
  for (const piece of t.rrule.replace(/^RRULE:/i, "").split(";").filter((x) => x.trim())) {
    const at = piece.indexOf("=");
    const name = piece.slice(0, at).trim().toUpperCase();
    // 次数、截止、第几个之类的限定这边没有，不能当没写
    if (at <= 0 || !KNOWN.has(name) || parts.has(name)) return no("calendar");
    parts.set(name, piece.slice(at + 1).trim().toUpperCase());
  }
  const freq = parts.get("FREQ");
  if (!freq) return no("incomplete");
  if (!["MINUTELY", "HOURLY", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq)) return no("calendar");
  const interval = parts.get("INTERVAL") ?? "1";
  if (!/^\d{1,4}$/.test(interval) || Number(interval) < 1) return no("calendar");
  const every = Number(interval);
  if (!["0", "00", undefined].includes(parts.get("BYSECOND"))) return no("calendar");
  const hours = ints(parts.get("BYHOUR"), 0, 23);
  const minutes = ints(parts.get("BYMINUTE"), 0, 59);
  if (!hours || !minutes) return no("calendar");
  let days: number[] | undefined;
  if (parts.has("BYDAY")) {
    // 「第二个周一」（2MO）这边没有
    days = parts.get("BYDAY")!.split(",").map((x) => DAYS[x.trim()]);
    if (days.some((d) => d === undefined)) return no("calendar");
    days = [...new Set(days)].sort((a, b) => a - b);
  }
  const monthDays = parts.get("BYMONTHDAY");
  const month = parts.get("BYMONTH");

  if (freq === "MINUTELY" || freq === "HOURLY") {
    if (days || monthDays || month) return no("calendar");
    const step = every * (freq === "HOURLY" ? 60 : 1);
    if (step < MIN_EVERY_MIN || step > 7 * 1440) return no("calendar");
    if (freq === "HOURLY" && every === 1 && (minutes.length || hours.length)) {
      if (!minutes.length) return no("incomplete");
      return runs({ kind: "cron", cron: `${minutes.join(",")} ${hours.length ? hours.join(",") : "*"} * * *`, tz }, now);
    }
    // 从哪一刻起一格一格数：没有起点就不知道是哪些时刻
    if (hours.length || minutes.length) return no("calendar");
    return t.start ? { schedule: { kind: "every", minutes: step, from: t.start, tz } } : no("incomplete");
  }
  // 每隔几天、几周、几个月：这边只有每天、每周、每月
  if (every !== 1) return no("calendar");
  if (!hours.length || !minutes.length) return no("incomplete");
  const single = hours.length === 1 && minutes.length === 1;
  const time = `${pad(hours[0])}:${pad(minutes[0])}`;
  const clock = `${minutes.join(",")} ${hours.join(",")}`;
  if (freq === "DAILY" || freq === "WEEKLY") {
    if (monthDays || month) return no("calendar");
    if (freq === "WEEKLY" && !days) return no("incomplete");
    if (!single) return runs({ kind: "cron", cron: `${clock} * * ${days ? days.join(",") : "*"}`, tz }, now);
    if (freq === "WEEKLY") return { schedule: { kind: "weekly", time, days: days!, tz } };
    return { schedule: { kind: "daily", time, ...(days && days.length < 7 ? { days } : {}), tz } };
  }
  if (freq === "MONTHLY" || freq === "YEARLY") {
    if (days || !single || (freq === "MONTHLY" && month)) return no("calendar");
    if (!monthDays || (freq === "YEARLY" && !month)) return no("incomplete");
    if (freq === "MONTHLY" && monthDays === "-1") return { schedule: { kind: "monthly", time, day: "last", tz } };
    const day = ints(monthDays, 1, 31);
    if (day?.length !== 1) return no("calendar");
    // 29–31 日：来源在没有这一天的月份跳过，这边会落到月末，含义不同
    if (freq === "MONTHLY") return day[0] > 28 ? no("calendar") : { schedule: { kind: "monthly", time, day: day[0], tz } };
    const mo = ints(month, 1, 12);
    if (mo?.length !== 1 || day[0] > new Date(Date.UTC(2023, mo[0], 0)).getUTCDate()) return no("calendar");
    return { schedule: { kind: "yearly", time, month: mo[0], day: day[0], tz } };
  }
  return no("calendar");
}
