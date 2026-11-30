/**
 * Khởi tạo Admin đầu tiên — module thuần, có unit test.
 *
 * Trước đây: người đăng nhập đầu tiên khi app_users trống tự thành ADMIN → nếu Supabase Auth
 * còn mở đăng ký, người lạ có thể chiếm quyền Admin trước chủ dự án.
 * Nay: chỉ email nằm trong biến môi trường BOOTSTRAP_ADMIN_EMAILS (cách nhau dấu phẩy) mới được
 * tự cấp ADMIN, và chỉ khi hệ thống CHƯA có Admin nào đang hoạt động. Sau khi đã có Admin,
 * biến này không còn tác dụng (có thể xóa khỏi Vercel).
 */
export function parseAdminEmails(value: string | null | undefined): string[] {
  return [...new Set((value ?? "").split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@")))];
}

export function canBootstrapAdmin(email: string | null | undefined, allowList: string | null | undefined, hasActiveAdmin: boolean): boolean {
  if (hasActiveAdmin || !email) return false;
  return parseAdminEmails(allowList).includes(email.trim().toLowerCase());
}
