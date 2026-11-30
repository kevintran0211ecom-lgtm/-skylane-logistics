import "server-only";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { db, type Tx } from "@/lib/db";
import { customerAccounts, customers, orderDrafts, orders, priceGroups, pricingVersions, routes, statements } from "@/drizzle/schema";
import { formatMoney } from "@/lib/utils";

/**
 * HỦY / KHÔI PHỤC danh mục có kiểm tra (giống bản chạy thử):
 *  - Hủy = ngừng dùng (khách / tuyến / nhóm: is_active = false; bảng giá: status ARCHIVED). Không xóa dữ liệu.
 *  - Chặn hủy khi còn dữ liệu ĐANG dùng (đơn chưa khóa giá, đơn chờ xác nhận, khách trong nhóm…),
 *    liệt kê từng mục để người dùng xử lý trước.
 *  - Liệt kê ảnh hưởng trước khi xác nhận; lưu thời điểm, người hủy, lý do.
 */
export type CancelKind = "customer" | "route" | "group" | "version";
export const CANCEL_LABEL: Record<CancelKind, string> = { customer: "khách hàng", route: "tuyến vận chuyển", group: "nhóm giá", version: "bảng giá" };

export interface CancelBlocker {
  label: string;
  hint: string;
  items: string[];
}
export interface CancelCheck {
  name: string;
  active: boolean;
  blockers: CancelBlocker[];
  impacts: string[];
}

export class CancelError extends Error {}

const MAX_ITEMS = 100;
const orderLine = (o: { billCode: string; customerCode: string; routeCode: string; assignedRouteCode: string; status: string }) =>
  `${o.billCode} · ${o.customerCode} · ${o.routeCode}${o.assignedRouteCode !== o.routeCode ? ` → ${o.assignedRouteCode}` : ""} · ${o.status}`;
const draftLine = (d: { billCode: string; customerCode: string; route: string | null }) => `${d.billCode} · ${d.customerCode} · ${d.route ?? ""}`;

async function openOrders(q: Tx | typeof db, where: ReturnType<typeof and>) {
  return q
    .select({ billCode: orders.billCode, customerCode: orders.customerCode, routeCode: orders.routeCode, assignedRouteCode: orders.assignedRouteCode, status: orders.status })
    .from(orders)
    .where(and(eq(orders.priceLocked, false), where))
    .orderBy(orders.billCode)
    .limit(MAX_ITEMS + 1);
}
async function pendingDrafts(q: Tx | typeof db, where: ReturnType<typeof and>) {
  return q
    .select({ billCode: orderDrafts.billCode, customerCode: orderDrafts.customerCode, route: sql<string | null>`${orderDrafts.data}->>'routeCode'` })
    .from(orderDrafts)
    .where(and(eq(orderDrafts.status, "CHO_XAC_NHAN"), where))
    .orderBy(orderDrafts.billCode)
    .limit(MAX_ITEMS + 1);
}
const more = (n: number) => (n > MAX_ITEMS ? `${MAX_ITEMS}+` : String(n));
const count = async (q: Tx | typeof db, table: typeof orders | typeof statements | typeof pricingVersions, where: ReturnType<typeof and>) =>
  (await q.select({ n: sql<number>`count(*)::int` }).from(table).where(where))[0].n;

/** Kiểm tra trước khi hủy: mục chặn + ảnh hưởng */
export async function checkCancel(kind: CancelKind, id: string, q: Tx | typeof db = db): Promise<CancelCheck> {
  const blockers: CancelBlocker[] = [];
  const impacts: string[] = [];

  if (kind === "customer") {
    const [c] = await q.select().from(customers).where(eq(customers.customerCode, id));
    if (!c) throw new CancelError("Không tìm thấy khách hàng.");
    const os = await openOrders(q, eq(orders.customerCode, id));
    if (os.length) blockers.push({ label: `${more(os.length)} vận đơn chưa khóa giá (chưa lên bảng kê)`, hint: "Lên bảng kê hoặc chuyển các đơn này sang khách khác trước.", items: os.slice(0, MAX_ITEMS).map(orderLine) });
    const ds = await pendingDrafts(q, eq(orderDrafts.customerCode, id));
    if (ds.length) blockers.push({ label: `${more(ds.length)} đơn đang chờ xác nhận ở Đơn hàng dự báo`, hint: "Xác nhận hoặc loại các đơn này trước.", items: ds.slice(0, MAX_ITEMS).map(draftLine) });
    const [nOrders, nSt] = await Promise.all([count(q, orders, eq(orders.customerCode, id)), count(q, statements, eq(statements.customerCode, id))]);
    impacts.push(`${nOrders} vận đơn, ${nSt} bảng kê cũ vẫn giữ nguyên và hiện đúng tên khách.`);
    const accs = await q.select({ email: customerAccounts.email }).from(customerAccounts).where(and(eq(customerAccounts.customerCode, id), eq(customerAccounts.isActive, true)));
    if (accs.length) impacts.push(`Tài khoản cổng khách (${accs.map((a) => a.email).join(", ")}) không đăng nhập được nữa. Khôi phục khách sẽ mở lại.`);
    const [debt] = await q
      .select({ n: sql<number>`count(*)::int`, bal: sql<string>`coalesce(sum(${statements.balanceAmount}), 0)::text` })
      .from(statements)
      .where(and(eq(statements.customerCode, id), eq(statements.status, "ACTIVE"), sql`${statements.balanceAmount} > 0`));
    if (debt.n) impacts.push(`Khách còn nợ ${debt.n} bảng kê (${formatMoney(debt.bal)} đ) — vẫn nhận tiền bình thường ở Đối soát.`);
    if (c.syncEnabled) impacts.push("Link Google Sheet nhập đơn không còn được đồng bộ.");
    impacts.push("Khách không còn xuất hiện khi tạo đơn, nhập Excel, tạo bảng kê, tải bảng giá riêng.");
    return { name: `${c.customerCode} — ${c.name}`, active: c.isActive, blockers, impacts };
  }

  if (kind === "route") {
    const [r] = await q.select().from(routes).where(eq(routes.routeCode, id));
    if (!r) throw new CancelError("Không tìm thấy tuyến.");
    const os = await openOrders(q, or(eq(orders.routeCode, id), eq(orders.assignedRouteCode, id)));
    if (os.length) blockers.push({ label: `${more(os.length)} vận đơn chưa khóa giá đang dùng tuyến này (tuyến vận chuyển hoặc chỉ định)`, hint: "Đổi tuyến hoặc lên bảng kê các đơn này trước.", items: os.slice(0, MAX_ITEMS).map(orderLine) });
    const ds = await pendingDrafts(q, sql`(${orderDrafts.data}->>'routeCode' = ${id} or ${orderDrafts.data}->>'assignedRouteCode' = ${id})`);
    if (ds.length) blockers.push({ label: `${more(ds.length)} đơn đang chờ xác nhận dùng tuyến này`, hint: "Xác nhận hoặc loại các đơn này trước.", items: ds.slice(0, MAX_ITEMS).map(draftLine) });
    const [nOrders, nVer] = await Promise.all([
      count(q, orders, or(eq(orders.routeCode, id), eq(orders.assignedRouteCode, id))),
      count(q, pricingVersions, and(eq(pricingVersions.routeCode, id), eq(pricingVersions.status, "ACTIVE"))),
    ]);
    impacts.push(`${nOrders} vận đơn cũ giữ nguyên giá đã khóa.`);
    if (nVer) impacts.push(`${nVer} bảng giá của tuyến vẫn giữ trong Kho bảng giá (không dùng được cho đơn mới).`);
    impacts.push("Tuyến bị ẩn khỏi ô chọn tuyến khi tạo/sửa đơn, file mẫu nhập đơn, tra cứu giá; import Excel có tuyến này sẽ bị báo lỗi.");
    return { name: `${r.routeCode} — ${r.name}`, active: r.isActive, blockers, impacts };
  }

  if (kind === "group") {
    const [g] = await q.select().from(priceGroups).where(eq(priceGroups.code, id));
    if (!g) throw new CancelError("Không tìm thấy nhóm giá.");
    const mem = await q.select({ code: customers.customerCode, name: customers.name }).from(customers).where(eq(customers.priceGroupCode, id)).orderBy(customers.customerCode);
    if (mem.length)
      blockers.push({
        label: `${mem.length} khách hàng đang thuộc nhóm này`,
        hint: "Chuyển các khách này sang nhóm khác hoặc Bảng giá chung trước (sửa ở trang Khách hàng) — giá các đơn chưa khóa của họ sẽ được tính lại khi chuyển.",
        items: mem.slice(0, MAX_ITEMS).map((c) => `${c.code} — ${c.name}`),
      });
    const nVer = await count(q, pricingVersions, and(eq(pricingVersions.priceGroupCode, id), eq(pricingVersions.status, "ACTIVE")));
    if (nVer) impacts.push(`${nVer} bảng giá riêng của nhóm vẫn giữ trong Kho bảng giá.`);
    impacts.push("Nhóm bị ẩn khỏi ô chọn nhóm giá của khách hàng và khi tải bảng giá theo nhóm.");
    return { name: `${g.code} — ${g.name}`, active: g.isActive, blockers, impacts };
  }

  const vid = Number(id);
  const [v] = Number.isInteger(vid) ? await q.select().from(pricingVersions).where(eq(pricingVersions.id, vid)) : [];
  if (!v) throw new CancelError("Không tìm thấy bảng giá.");
  const os = await openOrders(q, v.priceKind === "SELL" ? eq(orders.sellVersionId, vid) : eq(orders.costVersionId, vid));
  if (os.length)
    blockers.push({
      label: `${more(os.length)} vận đơn chưa khóa giá đang tính ${v.priceKind === "SELL" ? "giá bán" : "giá gốc"} theo bảng giá này`,
      hint: "Hủy bảng giá sẽ làm đổi giá các đơn này. Tải bảng giá thay thế (hiệu lực phủ các ngày gửi đó) hoặc lên bảng kê các đơn trước.",
      items: os.slice(0, MAX_ITEMS).map(orderLine),
    });
  impacts.push("Đơn đã khóa giá theo bảng giá này giữ nguyên số tiền. Bảng giá vẫn lưu trong Kho (trạng thái “Lưu trữ”), khôi phục được nếu không trùng hiệu lực.");
  return { name: `${v.name} (${v.routeCode})`, active: v.status === "ACTIVE", blockers, impacts };
}

/** Hủy: kiểm tra lại trong transaction (dữ liệu có thể vừa đổi), rồi ngừng dùng + lưu lý do */
export async function applyCancel(kind: CancelKind, id: string, reason: string | null, userId: string) {
  return db.transaction(async (tx) => {
    const c = await checkCancel(kind, id, tx);
    if (!c.active) throw new CancelError(`${CANCEL_LABEL[kind][0].toUpperCase()}${CANCEL_LABEL[kind].slice(1)} này đã hủy rồi.`);
    if (c.blockers.length) throw new CancelError("Dữ liệu vừa thay đổi — vẫn còn mục chặn, chưa hủy. Mở lại để xem chi tiết.");
    const stamp = { inactiveAt: sql`now()`, inactiveBy: userId, inactiveReason: reason };
    if (kind === "customer") await tx.update(customers).set({ isActive: false, ...stamp }).where(eq(customers.customerCode, id));
    else if (kind === "route") await tx.update(routes).set({ isActive: false, ...stamp }).where(eq(routes.routeCode, id));
    else if (kind === "group") await tx.update(priceGroups).set({ isActive: false, ...stamp }).where(eq(priceGroups.code, id));
    else await tx.update(pricingVersions).set({ status: "ARCHIVED", ...stamp }).where(eq(pricingVersions.id, Number(id)));
    return c.name;
  });
}

/** Khôi phục: dùng lại bình thường, xóa thông tin hủy (bảng giá: trùng hiệu lực → báo lỗi) */
export async function applyRestore(kind: CancelKind, id: string) {
  const clear = { inactiveAt: null, inactiveBy: null, inactiveReason: null };
  return db.transaction(async (tx) => {
    let n = 0;
    if (kind === "customer") n = (await tx.update(customers).set({ isActive: true, ...clear }).where(eq(customers.customerCode, id)).returning({ k: customers.customerCode })).length;
    else if (kind === "route") n = (await tx.update(routes).set({ isActive: true, ...clear }).where(eq(routes.routeCode, id)).returning({ k: routes.routeCode })).length;
    else if (kind === "group") n = (await tx.update(priceGroups).set({ isActive: true, ...clear }).where(eq(priceGroups.code, id)).returning({ k: priceGroups.code })).length;
    else n = (await tx.update(pricingVersions).set({ status: "ACTIVE", ...clear }).where(inArray(pricingVersions.id, [Number(id)])).returning({ k: pricingVersions.id })).length;
    if (!n) throw new CancelError("Không tìm thấy dữ liệu cần khôi phục.");
  });
}
