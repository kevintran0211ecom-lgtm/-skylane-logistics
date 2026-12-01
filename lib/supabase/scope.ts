/**
 * Hai phiên đăng nhập độc lập trên cùng tên miền / cùng hồ sơ trình duyệt:
 *  - "staff"  : hệ thống nội bộ — cookie mặc định của Supabase (sb-<project>-auth-token)
 *  - "portal" : cổng khách hàng — cookie riêng PORTAL_AUTH_COOKIE
 * Đăng nhập / đăng xuất bên này không ảnh hưởng phiên bên kia.
 * (File này không "server-only" vì middleware cũng dùng.)
 */
export type AuthScope = "staff" | "portal";

export const PORTAL_AUTH_COOKIE = "sb-skl-portal-auth";

/** Tham số cookieOptions cho createServerClient theo phạm vi phiên */
export function authCookieOptions(scope: AuthScope): { name: string } | undefined {
  return scope === "portal" ? { name: PORTAL_AUTH_COOKIE } : undefined;
}

/** Đường dẫn thuộc cổng khách hàng (trang + API) */
export function isPortalPath(path: string): boolean {
  return path === "/portal" || path.startsWith("/portal/") || path === "/api/portal" || path.startsWith("/api/portal/");
}

/** Header do middleware gắn cho request thuộc cổng khách hàng (Nhật ký dùng để xác định người thao tác) */
export const PORTAL_REQUEST_HEADER = "x-skl-portal";
