"use server";
/** Nội bộ (mục Khách hàng): tài khoản cổng khách — mỗi khách tối đa 1 tài khoản, email = tên đăng nhập */
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appUsers, customerAccounts, customers } from "@/drizzle/schema";
import { authAdmin } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/db/errors";
import type { ActionState } from "@/lib/action-state";
import { guard } from "@/lib/auth/session";
import { DEFAULT_PASSWORD, isEmail, normEmail } from "./rules";

const errMsg = (e: unknown) => (e instanceof Error && !("code" in e) ? e.message : dbErrorMessage(e));

/** Email đã dùng cho nhân viên hoặc khách khác → câu báo lỗi; còn trống → null */
async function emailTaken(email: string, exceptAccountId?: string): Promise<string | null> {
  const [[staff], [dup]] = await Promise.all([
    db.select({ id: appUsers.id }).from(appUsers).where(eq(appUsers.email, email)),
    db.select({ id: customerAccounts.id, code: customerAccounts.customerCode }).from(customerAccounts).where(eq(customerAccounts.email, email)),
  ]);
  if (staff) return "Email này đang là tài khoản nhân viên SkyLane — dùng email khác cho khách.";
  if (dup && dup.id !== exceptAccountId) return `Email này đã là tài khoản của khách ${dup.code}.`;
  return null;
}

/** Tạo tài khoản: tên đăng nhập = email khách cung cấp, mật khẩu mặc định 123456 (bắt đổi ở lần đăng nhập đầu) */
export async function createCustomerAccount(_p: ActionState, fd: FormData): Promise<ActionState> {
  const g = await guard("portal.accounts");
  if (!g.ok) return g;
  const customerCode = String(fd.get("customerCode") ?? "").trim().toUpperCase();
  const email = normEmail(String(fd.get("email") ?? ""));
  if (!isEmail(email)) return { ok: false, error: "Email không hợp lệ.", fieldErrors: { email: "Email không hợp lệ" } };
  const [[c], [has]] = await Promise.all([
    db.select({ code: customers.customerCode }).from(customers).where(eq(customers.customerCode, customerCode)),
    db.select({ email: customerAccounts.email }).from(customerAccounts).where(eq(customerAccounts.customerCode, customerCode)),
  ]);
  if (!c) return { ok: false, error: `Không có khách hàng ${customerCode}.` };
  if (has) return { ok: false, error: `Khách ${customerCode} đã có tài khoản ${has.email} — mỗi khách chỉ 1 tài khoản; dùng “Đổi email” nếu cần.` };
  const taken = await emailTaken(email);
  if (taken) return { ok: false, error: taken, fieldErrors: { email: taken } };
  try {
    const created = await authAdmin("users", {
      method: "POST",
      body: { email, password: DEFAULT_PASSWORD, email_confirm: true, user_metadata: { customer_code: customerCode, portal: true } },
    });
    try {
      await db.transaction((tx) => tx.insert(customerAccounts).values({ id: created.id!, customerCode, email, createdBy: g.user.id }));
    } catch (e) {
      await authAdmin(`users/${created.id}`, { method: "DELETE" }).catch(() => undefined);
      throw e;
    }
  } catch (e) {
    const m = errMsg(e);
    return { ok: false, error: /already been registered|already exists/i.test(m) ? "Email này đã có tài khoản đăng nhập Supabase — liên hệ Admin để xử lý." : m };
  }
  revalidatePath("/khach-hang");
  return { ok: true, message: `Đã tạo tài khoản ${email} — mật khẩu mặc định ${DEFAULT_PASSWORD}, khách sẽ phải đổi ở lần đăng nhập đầu.` };
}

/** Đặt lại mật khẩu về 123456 (bắt đổi lại), khóa / mở khóa, hoặc đổi email đăng nhập */
export async function updateCustomerAccount(_p: ActionState, fd: FormData): Promise<ActionState> {
  const g = await guard("portal.accounts");
  if (!g.ok) return g;
  const id = String(fd.get("id") ?? "");
  const op = String(fd.get("op") ?? "");
  const [acc] = await db.select({ email: customerAccounts.email }).from(customerAccounts).where(eq(customerAccounts.id, id));
  if (!acc) return { ok: false, error: "Không tìm thấy tài khoản." };
  const newEmail = normEmail(String(fd.get("email") ?? ""));
  if (op === "email") {
    if (!isEmail(newEmail)) return { ok: false, error: "Email không hợp lệ.", fieldErrors: { email: "Email không hợp lệ" } };
    if (newEmail === acc.email) return { ok: false, error: "Email mới trùng email hiện tại." };
    const taken = await emailTaken(newEmail, id);
    if (taken) return { ok: false, error: taken, fieldErrors: { email: taken } };
  }
  try {
    if (op === "reset") {
      await authAdmin(`users/${id}`, { method: "PUT", body: { password: DEFAULT_PASSWORD } });
      await db.transaction((tx) => tx.update(customerAccounts).set({ mustChangePassword: true }).where(eq(customerAccounts.id, id)));
    } else if (op === "lock" || op === "unlock") {
      await authAdmin(`users/${id}`, { method: "PUT", body: { ban_duration: op === "lock" ? "876000h" : "none" } });
      await db.transaction((tx) => tx.update(customerAccounts).set({ isActive: op === "unlock" }).where(eq(customerAccounts.id, id)));
    } else if (op === "email") {
      await authAdmin(`users/${id}`, { method: "PUT", body: { email: newEmail, email_confirm: true } });
      await db.transaction((tx) => tx.update(customerAccounts).set({ email: newEmail }).where(eq(customerAccounts.id, id)));
    } else return { ok: false, error: "Thao tác không hợp lệ." };
  } catch (e) {
    return { ok: false, error: errMsg(e) };
  }
  revalidatePath("/khach-hang");
  return {
    ok: true,
    message:
      op === "reset"
        ? `Đã đặt lại mật khẩu ${acc.email} về ${DEFAULT_PASSWORD}.`
        : op === "email"
          ? `Đã đổi email đăng nhập ${acc.email} → ${newEmail}.`
          : op === "lock"
            ? `Đã khóa tài khoản ${acc.email}.`
            : `Đã mở khóa tài khoản ${acc.email}.`,
  };
}
