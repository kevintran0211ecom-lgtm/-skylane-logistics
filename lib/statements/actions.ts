"use server";

import { revalidatePath } from "next/cache";
import { dbErrorMessage } from "@/lib/db/errors";
import type { ActionState } from "@/lib/action-state";
import { isIsoDate } from "@/lib/pricing/versioning";
import { cancelStatement, createStatement, createStatementsByCustomer, StatementError } from "./service";
import { guard } from "@/lib/auth/session";
import { repriceMessage } from "@/lib/orders/reprice";

const fail = (e: unknown, fallback: string) =>
  ({ ok: false, error: e instanceof StatementError ? e.message : dbErrorMessage(e, fallback) }) as const;

export async function createStatementAction(
  _p: ActionState<{ id: number; statementNo: string }>,
  fd: FormData,
): Promise<ActionState<{ id: number; statementNo: string }>> {
  const g = await guard("statements.manage");
  if (!g.ok) return g;
  const customerCode = String(fd.get("customerCode") ?? "").trim().toUpperCase();
  const ids = String(fd.get("orderIds") ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  const date = (k: string) => {
    const v = String(fd.get(k) ?? "").trim();
    return v && isIsoDate(v) ? v : null;
  };
  const input = { orderIds: ids, periodFrom: date("from"), periodTo: date("to"), note: String(fd.get("note") ?? "").trim() || null };
  try {
    // Có mã khách → 1 bảng kê; để trống (Tất cả khách hàng) → mỗi khách 1 bảng kê
    const list = customerCode ? [await createStatement({ ...input, customerCode })] : await createStatementsByCustomer(input);
    revalidatePath("/bang-ke");
    revalidatePath("/don-hang");
    const r = list[0];
    if (list.length === 1) {
      return { ok: true, message: `Đã tạo bảng kê ${r.name} (${r.orderCount} đơn) và khóa giá các đơn.`, data: { id: r.id, statementNo: r.statementNo } };
    }
    return {
      ok: true,
      message: `Đã tạo ${list.length} bảng kê: ${list.map((x) => x.statementNo).join(", ")} — mỗi khách 1 bảng kê; các đơn đã khóa giá.`,
      data: { id: 0, statementNo: "" },
    };
  } catch (e) {
    return fail(e, "Không tạo được bảng kê.");
  }
}

export async function cancelStatementAction(id: number, _p: ActionState, fd: FormData): Promise<ActionState> {
  const g = await guard("statements.manage");
  if (!g.ok) return g;
  try {
    const r = await cancelStatement(id, String(fd.get("reason") ?? "").trim() || null);
    revalidatePath("/bang-ke");
    revalidatePath(`/bang-ke/${id}`);
    revalidatePath("/don-hang");
    const extra = repriceMessage(r.reprice);
    return {
      ok: true,
      message: `Đã hủy ${r.statementNo}; ${r.restored}/${r.total} đơn về "Chưa thanh toán" và được mở khóa giá${extra ? ` (${extra})` : ""}.`,
    };
  } catch (e) {
    return fail(e, "Không hủy được bảng kê.");
  }
}
