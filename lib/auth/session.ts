import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db, registerActorResolver } from "@/lib/db";
import { appUsers, customerAccounts } from "@/drizzle/schema";
import { supabaseServer } from "@/lib/supabase/server";
import { PORTAL_REQUEST_HEADER } from "@/lib/supabase/scope";
import { can, isScopedToOwnCustomers, ROLE_LABEL, type Permission, type Role } from "./permissions";
import { canBootstrapAdmin } from "./bootstrap";

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  /** SALE: chỉ thấy khách hàng có sale_user_id = id này; vai trò khác: null (thấy tất cả) */
  saleScope: string | null;
}

export class ForbiddenError extends Error {
  constructor(message = "Bạn không có quyền thực hiện thao tác này.") {
    super(message);
  }
}

/**
 * Người dùng hiện tại = tài khoản Supabase Auth + hồ sơ app_users (vai trò).
 * Khởi tạo: chỉ email trong BOOTSTRAP_ADMIN_EMAILS được tự cấp ADMIN, khi chưa có Admin nào (lib/auth/bootstrap.ts).
 */
/** Tài khoản Supabase Auth của phiên NỘI BỘ trong request hiện tại (1 lần gọi / request) */
export const getAuthUser = cache(async () => {
  const supabase = await supabaseServer("staff");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/** Tài khoản Supabase Auth của phiên CỔNG KHÁCH HÀNG (cookie riêng) */
export const getPortalAuthUser = cache(async () => {
  const supabase = await supabaseServer("portal");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const user = await getAuthUser();
  if (!user?.email) return null;

  let [profile] = await db.select().from(appUsers).where(eq(appUsers.id, user.id));
  if (!profile) {
    // Tài khoản cổng khách hàng không bao giờ là nhân viên
    if (await isCustomerAccount(user.id)) return null;
    const allow = process.env.BOOTSTRAP_ADMIN_EMAILS;
    const [{ n }] = allow
      ? await db.select({ n: sql<number>`count(*)::int` }).from(appUsers).where(and(eq(appUsers.role, "ADMIN"), eq(appUsers.isActive, true)))
      : [{ n: 1 }];
    if (canBootstrapAdmin(user.email, allow, n > 0)) {
      [profile] = await db
        .insert(appUsers)
        .values({ id: user.id, email: user.email.toLowerCase(), fullName: user.email.split("@")[0], role: "ADMIN" })
        .onConflictDoNothing()
        .returning();
    }
  }
  if (!profile || !profile.isActive) return null;
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    role: profile.role,
    saleScope: isScopedToOwnCustomers(profile.role) ? profile.id : null,
  };
});

export async function isCustomerAccount(id: string): Promise<boolean> {
  const [a] = await db.select({ id: customerAccounts.id }).from(customerAccounts).where(eq(customerAccounts.id, id));
  return !!a;
}

/** Trang: bắt buộc đăng nhập + có quyền, không thì chuyển hướng */
export async function requirePage(permission?: Permission): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    // Khách hàng đăng nhập nhầm vào hệ thống nội bộ → về cổng khách hàng
    const authUser = await getAuthUser();
    if (authUser && (await isCustomerAccount(authUser.id))) redirect("/portal");
    redirect("/khong-co-quyen?reason=account");
  }
  if (permission && !can(user.role, permission)) redirect("/khong-co-quyen");
  return user;
}

/** Server action / API: ném ForbiddenError nếu thiếu quyền */
export async function authorize(permission: Permission): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new ForbiddenError("Phiên đăng nhập hết hạn hoặc tài khoản chưa được cấp quyền.");
  if (!can(user.role, permission)) throw new ForbiddenError();
  return user;
}

/** Dùng đầu server action: trả lỗi dạng ActionState thay vì ném */
export async function guard(permission: Permission): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
  try {
    return { ok: true, user: await authorize(permission) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Không có quyền." };
  }
}

// =============================================================================
// Người thao tác cho Nhật ký (trigger audit_row): nhân viên → tên + vai trò;
// tài khoản cổng khách hàng → email + "Khách hàng"; không đăng nhập → null ("Hệ thống").
// =============================================================================
export const getActor = cache(async (): Promise<{ id: string | null; name: string; role: string } | null> => {
  // Request từ cổng khách hàng: người thao tác là tài khoản khách (dù trình duyệt cũng đang đăng nhập nội bộ)
  const fromPortal = (await headers()).get(PORTAL_REQUEST_HEADER) === "1";
  if (fromPortal) {
    const user = await getPortalAuthUser();
    if (user) {
      const [acc] = await db
        .select({ email: customerAccounts.email, customerCode: customerAccounts.customerCode })
        .from(customerAccounts)
        .where(eq(customerAccounts.id, user.id));
      if (acc) return { id: null, name: `${acc.email} (${acc.customerCode})`, role: "Khách hàng" };
    }
  }
  const staff = await getSessionUser();
  if (staff) return { id: staff.id, name: staff.fullName || staff.email, role: ROLE_LABEL[staff.role] };
  return null;
});
registerActorResolver(getActor);
