/**
 * 数据导入（PRD 2026-11-25 R4–R8）的来源接口。一个来源怎么在本机找到、怎么读，都在它自己的适配器里；
 * 引擎（service.ts）只认这里的形状：只读、不碰凭据，读不了的用 SourceError 说明原因。
 */

/** 触发方式的原样；映射到这边的时间表在 schedule-map.ts */
export type SourceTrigger =
  /** RFC 5545 的 RRULE；start：DTSTART（毫秒），没有就没有 */
  | { kind: "rrule"; rrule: string; start?: number }
  | { kind: "cron"; cron: string }
  | { kind: "once"; at: number }
  | { kind: "unknown" };

/** 一个定时任务配置的元信息（检测时只读到这里，不含提示词） */
export interface TaskMeta {
  /** 来源里的稳定标识；没有时按内容和位置算 */
  key?: string;
  title: string;
  trigger: SourceTrigger;
  /** 来源写明的 IANA 时区；没写就没有，不猜 */
  tz?: string;
  /** 有效期：这边的时间表表达不了，有就不导入 */
  validFrom?: number;
  validUntil?: number;
  createdAt?: number;
  updatedAt?: number;
  bytes?: number;
  /** 来源位置（给人看） */
  location: string;
}

export interface SourceTask extends TaskMeta {
  prompt: string;
  /** 依赖：开启前要齐（缺了也能导入，但导入后是关着的） */
  paths?: string[];
  skills?: string[];
  connectors?: string[];
}

export interface MemoryMeta {
  location: string;
  bytes: number;
  mtime: number;
}

export interface MemoryDoc {
  location: string;
  text: string;
}

/** missing 没装或没找到 · empty 有但没有认得的数据 · denied 没权限 · unsupported 这个版本或格式还不能安全读 · ready 有可导入的 */
export interface Detection {
  status: "missing" | "empty" | "denied" | "unsupported" | "ready";
  /** 来源实例（同一台电脑上可能装了几份）：账本按它分开 */
  instance?: string;
  tasks?: TaskMeta[];
  memories?: MemoryMeta[];
}

export interface ReadOptions {
  /** 用户选的文件夹；没选就用适配器自己的位置 */
  folder?: string;
  signal?: AbortSignal;
}

export interface ImportSource {
  id: string;
  name: string;
  /** 本机位置和格式核实过、能只读业务数据并排除凭据。false 时不检测、不显示数量、没有导入按钮 */
  confirmed: boolean;
  detect(o: ReadOptions): Promise<Detection>;
  readTasks(o: ReadOptions): Promise<SourceTask[]>;
  readMemories(o: ReadOptions): Promise<MemoryDoc[]>;
}

export class SourceError extends Error {
  constructor(readonly code: "denied" | "gone" | "busy" | "parse" | "unsupported") {
    super(code);
  }
}
