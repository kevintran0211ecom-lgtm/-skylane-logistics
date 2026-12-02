"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/auth/session";
import { dbErrorMessage } from "@/lib/db/errors";
import type { ActionState } from "@/lib/action-state";
import { parseMarkupPct } from "./capital";
import { applyMarkup, deleteMarkup } from "./capital-service";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const done = (route: string, changed: number, what: string): ActionState => {
  revalidatePath("/gia-von");
  revalidatePath("/don-hang");
  return { ok: true, message: `${what} tuyến ${route}. ${changed ? `Đã tính lại giá vốn ${changed} đơn chưa khóa giá.` : "Không có đơn chưa khóa nào đổi giá vốn."}` };
};

/** Áp % nâng cho tuyến giá gốc trong khoảng [from, to] (to trống = không thời hạn) — thêm mốc mới hoặc sửa % mốc cũ */
export async function applyMarkupAction(input: { routeCode: string; from: string; to: string; pct: string }): Promise<ActionState> {
  const g = await guard("pricing.manage");
  if (!g.ok) return g;
  const route = input.routeCode.trim().toUpperCase();
  const pct = parseMarkupPct(input.pct);
  if (!route) return { ok: false, error: "Chọn tuyến." };
  if (pct === null) return { ok: false, error: "% nâng không hợp lệ (−100 < % ≤ 1000, tối đa 2 số lẻ)." };
  if (!ISO.test(input.from)) return { ok: false, error: "Chọn ngày bắt đầu." };
  if (input.to && !ISO.test(input.to)) return { ok: false, error: "Ngày kết thúc không hợp lệ." };
  try {
    const r = await applyMarkup(route, input.from, input.to || null, pct);
    if (!r.ok) return { ok: false, error: r.error };
    return done(route, r.changed, `Đã áp +${pct}% cho`);
  } catch (e) {
    return { ok: false, error: dbErrorMessage(e) };
  }
}

export async function deleteMarkupAction(id: number): Promise<ActionState> {
  const g = await guard("pricing.manage");
  if (!g.ok) return g;
  try {
    const r = await deleteMarkup(id);
    if (!r.ok) return { ok: false, error: r.error };
    return done(r.routeCode, r.changed, "Đã xóa mốc % của");
  } catch (e) {
    return { ok: false, error: dbErrorMessage(e) };
  }
}
