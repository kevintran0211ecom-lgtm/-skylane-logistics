import ExcelJS from "exceljs";
import { authorize } from "@/lib/auth/session";
import { businessProfitReport } from "@/lib/pricing/business-profit-service";

export const runtime = "nodejs";

const viDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** Tải Excel Lợi nhuận kinh doanh của 1 tháng: sheet Theo Sale (Sale: Tổng hợp) + Chi tiết đơn */
export async function GET(req: Request) {
  let user;
  try {
    user = await authorize("reports.businessProfit");
  } catch {
    return new Response("Không có quyền", { status: 403 });
  }
  const m = new URL(req.url).searchParams.get("m") ?? "";
  if (!/^\d{4}-\d{2}$/.test(m)) return new Response("Tháng không hợp lệ", { status: 400 });
  const mine = !!user.saleScope;
  const { rows, total, detail } = await businessProfitReport(m, user.saleScope);

  const wb = new ExcelJS.Workbook();
  wb.creator = "SkyLane Logistics";
  const style = (ws: ExcelJS.Worksheet) => {
    ws.getRow(1).font = { bold: true };
    ws.columns.forEach((c) => (c.width = Math.max(12, String(c.header ?? "").length + 4)));
  };
  const ws = wb.addWorksheet(mine ? "Tổng hợp" : "Theo Sale");
  ws.columns = ["Sale", "Số đơn", "Cân tính phí (kg)", "Đã thu", "Chưa thu (hiện tại)", "Lợi nhuận kinh doanh", "Đơn lỗ"].map((header) => ({ header }));
  for (const r of rows) ws.addRow([r.saleName, r.orders, r.billedWeight, r.sell, r.unpaid, r.profit, r.lossOrders]);
  if (!mine) ws.addRow(["Tổng", total.orders, total.billedWeight, total.sell, total.unpaid, total.profit, total.lossOrders]).font = { bold: true };
  ws.getColumn(3).numFmt = "#,##0.00";
  [4, 5, 6].forEach((i) => (ws.getColumn(i).numFmt = "#,##0"));
  style(ws);

  const wd = wb.addWorksheet("Chi tiết đơn");
  wd.columns = ["Ngày thanh toán đủ", "Mã vận đơn", "Mã KH", "Sale", "Cân tính phí (kg)", "Giá bán", "Giá vốn", "Lợi nhuận kinh doanh"].map((header) => ({ header }));
  for (const x of detail) wd.addRow([x.paidAt ? viDate(x.paidAt) : "", x.billCode, x.customerCode, x.saleName, x.billed ?? 0, x.sell, x.capital, x.sell - (x.capital ?? 0)]);
  wd.getColumn(5).numFmt = "#,##0.00";
  [6, 7, 8].forEach((i) => (wd.getColumn(i).numFmt = "#,##0"));
  style(wd);

  const buf = await wb.xlsx.writeBuffer();
  const name = `Loi-nhuan-kinh-doanh-${m.slice(5)}-${m.slice(0, 4)}.xlsx`;
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
