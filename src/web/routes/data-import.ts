/**
 * 数据导入（设置 › 数据导入，PRD 2026-11-25 R4–R8）：
 *
 *   GET  /data-import                       这一端能不能导入、来源有没有核实过、每一类最近一批的结果
 *   POST /data-import/scans                 开始检测 WorkBuddy（只读元信息）
 *   GET  /data-import/scans/:sid            检测结果
 *   POST /data-import/scans/:sid/cancel     离开页面：停下没做完的检测
 *   POST /data-import/scans/:sid/pick       选择文件夹…（桌面版的系统选择器；不接受网页传来的路径）
 *   POST /data-import/scans/:sid/preview    { kind, again? }：读这一类的内容做本地预览（again：副本已删除的重新导入）
 *   POST /data-import/scans/:sid/import     { requestId, preview, bot?, range?, keys? }：确认导入，马上返回这一批
 *   GET  /data-import/batches/:id           查一批（没收到回应时按请求号查，不重复提交）
 *   POST /data-import/batches/:id/cancel    停下还没写的项
 *   POST /data-import/batches/:id/retry     { requestId }：重试失败项
 *
 * 只在这台电脑的桌面版里开放（和从本机导入技能一样）：网页、远端只说明原因，不读任何一边的文件。
 */
import os from "node:os";
import { ImportError, type Kind, type Range } from "../../dataimport/service.js";
import { localReason, readJson, send, type Route, type WebContext } from "../http.js";

export function dataImportRoutes(ctx: WebContext): Route {
  const { app } = ctx;
  const di = app.dataImports;
  const view = (id: string) => {
    const b = di.batch(id);
    if (!b) throw new ImportError("not_found", 404);
    return di.batchView(b);
  };
  return async (req, res, _url, seg, _p, m) => {
    if (seg[0] !== "data-import") return false;
    const reason = localReason(app, req);
    try {
      if (seg.length === 1 && m === "GET") {
        const all = reason ? [] : di.batches();
        const latest = Object.fromEntries((["tasks", "memories"] as Kind[]).flatMap((k) => {
          const b = all.find((x) => x.kind === k);
          return b ? [[k, di.batchView(b)]] : [];
        }));
        return send(res, 200, { available: !reason, ...(reason ? { reason } : {}), machine: os.hostname(), picker: !!app.desktop?.pickFolder, source: { id: di.source.id, name: di.source.name, confirmed: di.source.confirmed }, batches: latest });
      }
      if (reason) return send(res, 409, { error: "desktop_only", code: "desktop_only", reason });
      const id = decodeURIComponent(seg[2] ?? "");
      if (seg[1] === "scans") {
        if (seg.length === 2 && m === "POST") return send(res, 200, { scan: di.start() });
        if (seg.length === 3 && m === "GET") return send(res, 200, { scan: di.get(id) });
        if (seg.length === 4 && m === "POST") {
          if (seg[3] === "cancel") return send(res, 200, { scan: di.cancelScan(id) });
          if (seg[3] === "pick") return send(res, 200, await di.pick(id));
          const body = await readJson(req);
          if (seg[3] === "preview") return send(res, 200, await di.preview(id, body?.kind === "memories" ? "memories" : "tasks", body?.again === true));
          if (seg[3] === "import") {
            const b = di.commit(id, {
              requestId: String(body?.requestId ?? ""), preview: String(body?.preview ?? ""),
              ...(typeof body?.bot === "string" && body.bot ? { botId: body.bot } : {}),
              range: String(body?.range ?? "30") as Range,
              keys: Array.isArray(body?.keys) ? body.keys.filter((k: unknown) => typeof k === "string") : [],
            });
            return send(res, 200, { batch: di.batchView(b) });
          }
        }
      }
      if (seg[1] === "batches" && seg.length >= 3) {
        if (seg.length === 3 && m === "GET") return send(res, 200, { batch: view(id) });
        if (seg.length === 4 && seg[3] === "cancel" && m === "POST") {
          di.cancel(id);
          return send(res, 200, { batch: view(id) });
        }
        if (seg.length === 4 && seg[3] === "retry" && m === "POST") {
          const body = await readJson(req);
          return send(res, 200, { batch: di.batchView(di.retry(id, String(body?.requestId ?? ""))) });
        }
      }
      return send(res, 404, { error: "not_found", code: "not_found" });
    } catch (e) {
      if (!(e instanceof ImportError)) throw e;
      return send(res, e.status, { error: e.code, code: e.code, ...(e.reason ? { reason: e.reason } : {}) });
    }
  };
}
