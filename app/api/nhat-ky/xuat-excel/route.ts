import ExcelJS from "exceljs";
import { authorize } from "@/lib/auth/session";
import { exportAuditLogs } from "@/lib/audit/queries";
import { changesText, tableLabel } from "@/lib/audit/labels";

export const runtime = "nodejs";

const vnTime = (s: string) =>
  new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Saigon", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Tải Nhật ký thao tác (.xlsx) theo bộ lọc trên URL — tối đa 20.000 dòng mới nhất. Chỉ Admin. */
export async function GET(req: Request) {
  try {
    await authorize("logs.view");
  } catch {
    return new Response("Không có quyền", { status: 403 });
  }
  const p = new URL(req.url).searchParams;
  const get = (k: string) => p.get(k) || undefined;
  const rows = await exportAuditLogs({ q: get("q"), from: get("from"), to: get("to"), actor: get("actor"), table: get("table"), cmd: get("cmd") });

  const wb = new ExcelJS.Workbook();
  wb.creator = "SkyLane Logistics";
  const ws = wb.addWorksheet("Nhật ký", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.addRow(["#", "Thời gian", "Mã định danh", "Bảng dữ liệu", "Lệnh", "Nội dung thay đổi", "Người thao tác", "Vai trò", "ID"]).font = { bold: true };
  rows.forEach((r, i) =>
    ws.addRow([i + 1, vnTime(r.createdAt), r.entityKey ?? "", tableLabel(r.entityType), r.action, changesText(r.action, r.changes), r.actorName ?? "Hệ thống", r.actorRole ?? "", r.entityId]),
  );
  [6, 20, 18, 20, 12, 90, 26, 14, 10].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.getColumn(6).alignment = { wrapText: true, vertical: "top" };

  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Saigon" }).format(new Date());
  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Nhat-ky-thao-tac-${day}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
