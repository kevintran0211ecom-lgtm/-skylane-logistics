"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { dbErrorMessage } from "@/lib/db/errors";
import type { ActionState } from "@/lib/action-state";
import { guard } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { readWorkbook } from "@/lib/pricing/read-xlsx";
import { routes } from "@/drizzle/schema";
import { listEditableOrders } from "./queries";
import { excelEditBillCodes, planExcelEdit, type Cell, type ExcelEditPreview } from "./excel-edit";
import { applyOrderEdit, OrderEditError } from "./edit-service";
import { repriceMessage, repriceOrders } from "./reprice";

const MAX_BYTES = 10 * 1024 * 1024;

/** Đọc file → kế hoạch sửa (đã kiểm tra quyền, tuyến, phiên bản dữ liệu hiện tại) */
async function planFromForm(fd: FormData, user: { role: Role; saleScope: string | null }): Promise<ExcelEditPreview> {
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) throw new OrderEditError("Chọn file Excel (.xlsx).");
  if (!/\.xlsx$/i.test(file.name)) throw new OrderEditError("Chỉ hỗ trợ file .xlsx.");
  if (file.size > MAX_BYTES) throw new OrderEditError("File vượt quá 10 MB.");
  let sheets;
  try {
    sheets = await readWorkbook(await file.arrayBuffer(), { dates: true });
  } catch (e) {
    throw new OrderEditError(e instanceof Error ? e.message : "Không đọc được file.");
  }
  const grid = (sheets.find((s) => !/hướng dẫn|huong dan|guide/i.test(s.name))?.rows ?? []) as Cell[][];
  const codes = excelEditBillCodes(grid); // tra đơn 1 lần
  const [found, routeRows] = await Promise.all([
    listEditableOrders({ billCodes: codes, saleUserId: user.saleScope }),
    db.select({ code: routes.routeCode }).from(routes),
  ]);
  const byBill = new Map<string, typeof found>();
  for (const o of found) {
    const k = o.billCode.trim().toUpperCase();
    byBill.set(k, [...(byBill.get(k) ?? []), o]);
  }
  return planExcelEdit(grid, {
    role: user.role,
    canEditLocked: can(user.role, "orders.editLocked"),
    find: (c, b) => (byBill.get(b) ?? []).filter((o) => !c || o.customerCode === c),
    routeCodes: new Set(routeRows.map((r) => r.code.trim().toUpperCase())),
  });
}

export async function previewExcelEditAction(_p: ActionState<ExcelEditPreview>, fd: FormData): Promise<ActionState<ExcelEditPreview>> {
  const g = await guard("orders.view");
  if (!g.ok) return g;
  try {
    const preview = await planFromForm(fd, g.user);
    if (preview.error) return { ok: false, error: preview.error };
    return { ok: true, data: preview };
  } catch (e) {
    return { ok: false, error: e instanceof OrderEditError ? e.message : dbErrorMessage(e, "Không đọc được file.") };
  }
}

/** Đọc lại file ở server (không tin dữ liệu xem trước từ trình duyệt), áp các dòng hợp lệ trong 1 transaction */
export async function applyExcelEditAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const g = await guard("orders.view");
  if (!g.ok) return g;
  try {
    const preview = await planFromForm(fd, g.user);
    if (preview.error) return { ok: false, error: preview.error };
    const plans = preview.rows.flatMap((r) => (r.plan ? [{ row: r.row, bill: r.billCode, plan: r.plan }] : []));
    if (plans.length === 0) return { ok: false, error: "Không có thay đổi hợp lệ để áp dụng." };
    const skipped: string[] = [];
    const report = await db.transaction(async (tx) => {
      const repriceIds: number[] = [];
      for (const x of plans) {
        try {
          // savepoint: 1 dòng lỗi (vd. vừa bị người khác sửa) không làm hỏng các dòng khác
          await tx.transaction((sp) => applyOrderEdit(sp, x.plan, g.user));
          if (x.plan.affectsPricing) repriceIds.push(x.plan.id);
        } catch (e) {
          if (!(e instanceof OrderEditError)) throw e;
          skipped.push(`Dòng ${x.row} (${x.bill}): ${e.message}`);
        }
      }
      return repriceIds.length ? repriceOrders(tx, repriceIds) : { repriced: 0, locked: 0, failed: [] };
    });
    revalidatePath("/don-hang");
    const done = plans.length - skipped.length;
    const extra = repriceMessage(report);
    const parts = [`Đã cập nhật ${done.toLocaleString("vi-VN")} vận đơn từ Excel`];
    if (extra) parts.push(extra);
    if (preview.errors) parts.push(`bỏ qua ${preview.errors} dòng lỗi`);
    if (skipped.length) parts.push(`không áp được ${skipped.length} dòng: ${skipped.slice(0, 5).join("; ")}${skipped.length > 5 ? "…" : ""}`);
    return { ok: true, message: parts.join("; ") + "." };
  } catch (e) {
    return { ok: false, error: e instanceof OrderEditError ? e.message : dbErrorMessage(e, "Không áp dụng được file sửa.") };
  }
}
