"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/auth/session";
import { dbErrorMessage } from "@/lib/db/errors";
import type { ActionState } from "@/lib/action-state";
import { applyCancel, applyRestore, CANCEL_LABEL, CancelError, checkCancel, type CancelCheck, type CancelKind } from "./cancel";

const KINDS: CancelKind[] = ["customer", "route", "group", "version"];
const PERM = { customer: "catalog.manage", route: "catalog.manage", group: "catalog.manage", version: "pricing.manage" } as const;
const PATHS: Record<CancelKind, string[]> = {
  customer: ["/khach-hang", "/don-hang", "/bang-ke/tao"],
  route: ["/tuyen", "/don-hang", "/bang-gia"],
  group: ["/nhom-gia", "/khach-hang"],
  version: ["/bang-gia"],
};
const fail = (e: unknown, fallback: string) => ({ ok: false as const, error: e instanceof CancelError ? e.message : dbErrorMessage(e, fallback) });

export async function getCancelCheckAction(kind: CancelKind, id: string): Promise<{ ok: true; data: CancelCheck } | { ok: false; error: string }> {
  if (!KINDS.includes(kind)) return { ok: false, error: "Loại dữ liệu không hợp lệ." };
  const g = await guard(PERM[kind]);
  if (!g.ok) return g;
  try {
    return { ok: true, data: await checkCancel(kind, id) };
  } catch (e) {
    return fail(e, "Không kiểm tra được.");
  }
}

export async function cancelAction(kind: CancelKind, id: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  if (!KINDS.includes(kind)) return { ok: false, error: "Loại dữ liệu không hợp lệ." };
  const g = await guard(PERM[kind]);
  if (!g.ok) return g;
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 500) || null;
  try {
    const name = await applyCancel(kind, id, reason, g.user.id);
    PATHS[kind].forEach((p) => revalidatePath(p));
    if (kind === "version") revalidatePath(`/bang-gia/${id}`);
    return { ok: true, message: `Đã hủy ${CANCEL_LABEL[kind]} ${name}. Có thể Khôi phục bất cứ lúc nào.` };
  } catch (e) {
    return fail(e, "Không hủy được.");
  }
}

export async function restoreAction(kind: CancelKind, id: string): Promise<ActionState> {
  if (!KINDS.includes(kind)) return { ok: false, error: "Loại dữ liệu không hợp lệ." };
  const g = await guard(PERM[kind]);
  if (!g.ok) return g;
  try {
    await applyRestore(kind, id);
    PATHS[kind].forEach((p) => revalidatePath(p));
    if (kind === "version") revalidatePath(`/bang-gia/${id}`);
    return { ok: true, message: `Đã khôi phục ${CANCEL_LABEL[kind]}.` };
  } catch (e) {
    return fail(e, "Không khôi phục được.");
  }
}
