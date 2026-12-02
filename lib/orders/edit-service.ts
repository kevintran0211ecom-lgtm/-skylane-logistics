import "server-only";
import { eq } from "drizzle-orm";
import type { Tx } from "@/lib/db";
import { orderPackages, orders } from "@/drizzle/schema";
import { can, type Role } from "@/lib/auth/permissions";
import type { OrderEditPlan } from "./edit";

export class OrderEditError extends Error {}

/**
 * Áp 1 kế hoạch sửa vận đơn trong transaction (khóa dòng, kiểm tra phiên bản, khóa giá, đổi khách).
 * Dùng chung: cửa sổ Sửa 1 vận đơn và Sửa hàng loạt bằng Excel. Gọi repriceOrders sau đó nếu plan.affectsPricing.
 */
export async function applyOrderEdit(tx: Tx, p: OrderEditPlan, user: { id: string; role: Role }): Promise<void> {
  const [o] = await tx
    .select({
      rowVersion: orders.rowVersion,
      priceLocked: orders.priceLocked,
      debtStatus: orders.debtStatus,
      customerCode: orders.customerCode,
      routeCode: orders.routeCode,
      manualOverrides: orders.manualOverrides,
    })
    .from(orders)
    .where(eq(orders.id, p.id))
    .for("update");
  if (!o) throw new OrderEditError("Không tìm thấy vận đơn.");
  if (o.rowVersion !== p.rowVersion) throw new OrderEditError("Đơn vừa được người khác cập nhật — đóng cửa sổ và mở lại để xem dữ liệu mới.");
  if (o.priceLocked && !can(user.role, "orders.editLocked")) throw new OrderEditError("Đơn đã khóa giá — chỉ Admin hoặc Kế toán được sửa.");
  if (p.set.customerCode && p.set.customerCode !== o.customerCode && o.debtStatus !== "Chưa thanh toán")
    throw new OrderEditError("Đơn đã lên bảng kê — không đổi được khách hàng. Hủy bảng kê trước nếu cần.");

  const set: Record<string, unknown> = { ...p.set, updatedBy: user.id };
  if ("assignedRouteCode" in p.set && p.set.assignedRouteCode === null) set.assignedRouteCode = p.set.routeCode ?? o.routeCode;
  // Giá bán / giá gốc: số = ghi đè thủ công; trống = bỏ ghi đè (tự tính lại theo bảng giá)
  const ov = new Set(o.manualOverrides);
  for (const [field, key] of [["sellAmount", "sell_amount"], ["costAmount", "cost_amount"]] as const) {
    const v = p[field];
    if (v === undefined) continue;
    if (v === null) ov.delete(key);
    else {
      ov.add(key);
      set[field] = v;
    }
  }
  if (p.sellAmount !== undefined || p.costAmount !== undefined) set.manualOverrides = [...ov].sort();
  // Giá vốn: số = sửa tay (giữ nguyên khi tính lại); trống = tự tính lại theo giá gốc + % tuyến (trigger DB, đơn chưa khóa)
  if (p.capitalAmount !== undefined) {
    set.capitalOverridden = p.capitalAmount !== null;
    if (p.capitalAmount !== null) set.capitalAmount = p.capitalAmount;
  }

  await tx.update(orders).set(set).where(eq(orders.id, p.id));
  if (p.packages) {
    await tx.delete(orderPackages).where(eq(orderPackages.orderId, p.id));
    if (p.packages.length) await tx.insert(orderPackages).values(p.packages.map((k, i) => ({ orderId: p.id, seq: i + 1, ...k })));
  }
}
