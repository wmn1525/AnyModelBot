/**
 * WorkBuddy 的适配器。2026-12-01 调研的结论：位置和格式还不能确认，所以 confirmed 是 false，界面显示「导入方式确认中，暂不可导入」。
 *
 * - 官方文档（workbuddy.ai/docs 的自动化、系统设置、更新日志）只说记忆和工作日志存在本机，没有给路径、文件名和格式。
 * - 第三方迁移工具都从 SQLite 的 automations 表读定时任务，但位置互相对不上：~/.workbuddy/workbuddy.db，
 *   以及 macOS 的 ~/Library/Application Support/WorkBuddy/automations/automations.db。前者还存着会话。
 * - 这张表没有时区列，两个工具都写死 Asia/Shanghai。没有时区的任务按规则要跳过，不能猜。
 * - 记忆有三处说法（~/.workbuddy/MEMORY.md、项目里的 .workbuddy/memory/、云端画像的本地镜像），有人把密钥写在里面；哪一处是用户本人的记忆没有官方说明。
 *
 * 接通时：在实机上核实位置、表结构、时区从哪来、怎么只读业务列，再实现下面三个方法并把 confirmed 改成 true。
 */
import { SourceError, type ImportSource } from "./types.js";

export const workbuddy: ImportSource = {
  id: "workbuddy",
  name: "WorkBuddy",
  confirmed: false,
  detect: async () => ({ status: "unsupported" }),
  readTasks: async () => {
    throw new SourceError("unsupported");
  },
  readMemories: async () => {
    throw new SourceError("unsupported");
  },
};
