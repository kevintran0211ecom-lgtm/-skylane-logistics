import ExcelJS from "exceljs";
import { portalGuard } from "@/lib/portal/session";
import { listOrdersForExport } from "@/lib/orders/queries";
import { exportFileName, fillOrdersSheet, resolveColumns, type ExportOrder } from "@/lib/orders/export-columns";
import { PORTAL_EXPORT_COLUMNS } from "@/lib/portal/rules";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/orders/status";
import { getRouteAliases } from "@/lib/catalog/route-alias-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_ROWS = 20_000;
const isDate = (s: string | null) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Cổng khách: tải vận đơn của chính khách (.xlsx) theo bộ lọc đang xem — chỉ cột khách được thấy */
export async function GET(req: Request) {
  const g = await portalGuard(false);
  if (!g.ok) return new Response(g.error, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const tab = sp.get("tab");
  const status = (ORDER_STATUSES as readonly string[]).includes(tab ?? "") ? (tab as OrderStatus) : undefined;
  const A = await getRouteAliases(); // khách lọc & thấy tên tuyến cho khách, không thấy mã tuyến thật
  const routeIn = (sp.get("route") ?? "").trim();
  const rows = await listOrdersForExport(
    {
      customerCode: g.s.customerCode,
      q: sp.get("q") ?? "",
      status,
      dateField: "sent",
      from: isDate(sp.get("from")) ? sp.get("from")! : undefined,
      to: isDate(sp.get("to")) ? sp.get("to")! : undefined,
      route: routeIn ? (A.resolve(routeIn) ?? routeIn.toUpperCase()) : undefined,
      iso2: (sp.get("iso2") ?? "").trim().toUpperCase().slice(0, 2) || undefined,
      dir: "desc",
    },
    null,
    MAX_ROWS,
  );
  const wb = new ExcelJS.Workbook();
  wb.creator = "SkyLane Logistics";
  const shown = (rows as ExportOrder[]).map((o) => ({ ...o, routeCode: A.label(o.routeCode) }));
  fillOrdersSheet(wb, shown, resolveColumns(PORTAL_EXPORT_COLUMNS, true));
  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${exportFileName().replace("Van-don-SkyLane", `Van-don-${g.s.customerCode}`)}"`,
      "Cache-Control": "no-store",
    },
  });
}
