// dataImport（数据导入，PRD 2026-11-25 R4–R8）：zh 与 en 的键必须一一对应。
import type { Catalog } from "../types.js";

export const zh = {
  depsMissing: "请先补齐依赖再开启：{list}",
  missing_time: "没有以后的运行时间",
  missing_path: "这台电脑上没有 {value}",
  missing_skill: "技能 {value} 没有在这个机器人上打开",
  missing_app: "应用 {value} 没有连接",
  importing: "已有导入正在进行",
} satisfies Catalog;

export const en: Catalog<typeof zh> = {
  depsMissing: "Complete the missing dependencies before turning this on: {list}",
  missing_time: "no upcoming run time",
  missing_path: "{value} isn't on this computer",
  missing_skill: "skill {value} isn't on for this bot",
  missing_app: "app {value} isn't connected",
  importing: "An import is already running",
};
