import ExcelJS from "exceljs";
import { authorize } from "@/lib/auth/session";
import { parseOrderFilter } from "@/lib/orders/filters";
import { listEditableOrders } from "@/lib/orders/queries";
import { excelEditTemplateRows, fillExcelEditWorkbook } from "@/lib/orders/excel-edit";

export const runtime = "nodejs";
const MAX_ROWS = 5000;

/**
 * File mẫu Sửa hàng loạt bằng Excel — điền sẵn giá trị hiện tại, chỉ gồm cột vai trò được sửa.
 * POST: ids=1,2,3 (đơn đã chọn) hoặc bộ lọc màn Vận đơn (q, status, df, from, to, sort, dir); empty=1 → file trống.
 */
export async function POST(req: Request) {
  let user;
  try {
    user = await authorize("orders.view");
  } catch {
    return new Response("Không có quyền", { status: 403 });
  }
  const fd = await req.formData();
  const get = (k: string) => (typeof fd.get(k) === "string" ? String(fd.get(k)) : undefined);
  const ids = get("ids") ? get("ids")!.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, MAX_ROWS) : null;
  const filter = parseOrderFilter({ q: get("q"), status: get("status"), df: get("df"), from: get("from"), to: get("to"), sort: get("sort"), dir: get("dir"), cust: get("cust"), asg: get("asg"), iso2: get("iso2"), sale: get("sale") });
  const rows = get("empty") ? [] : await listEditableOrders({ ...(ids ? { sort: filter.sort, dir: filter.dir, ids } : filter), saleUserId: user.saleScope }, MAX_ROWS);
  const grid = excelEditTemplateRows(rows, user.role);
  if (grid[0].length <= 2) return new Response("Vai trò của bạn không được sửa vận đơn.", { status: 403 });
  const wb = new ExcelJS.Workbook();
  wb.creator = "SkyLane Logistics";
  fillExcelEditWorkbook(wb, grid);
  const buf = await wb.xlsx.writeBuffer();
  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Saigon" }).format(new Date());
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Sua-van-don-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
      "X-Row-Count": String(rows.length),
    },
  });
}
