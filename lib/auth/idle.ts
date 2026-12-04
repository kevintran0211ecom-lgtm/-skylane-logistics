/**
 * TỰ ĐĂNG XUẤT KHI KHÔNG HOẠT ĐỘNG (components/idle-logout.tsx).
 * Không thao tác (chuột, phím, cuộn, chạm) trên MỌI tab của trình duyệt quá IDLE_MINUTES phút → đăng xuất,
 * phải đăng nhập lại. Cảnh báo trước IDLE_WARN_SECONDS giây. Đóng trình duyệt rồi mở lại sau thời hạn cũng phải đăng nhập lại.
 */
export const IDLE_MINUTES = 30;
export const IDLE_WARN_SECONDS = 60;
/** khóa localStorage chung giữa các tab — nội bộ & cổng khách tách riêng */
export const IDLE_KEY = { staff: "skl-idle-staff", portal: "skl-idle-portal" } as const;
export type IdleScope = keyof typeof IDLE_KEY;

/** Đã quá hạn không hoạt động? (last = mốc hoạt động cuối, ms) */
export const isIdleExpired = (last: number | null, now: number, minutes = IDLE_MINUTES) => last !== null && now - last >= minutes * 60_000;
/** Còn bao nhiêu giây trước khi bị đăng xuất */
export const idleSecondsLeft = (last: number, now: number, minutes = IDLE_MINUTES) => Math.max(0, Math.ceil((last + minutes * 60_000 - now) / 1000));

// -----------------------------------------------------------------------------
// KIỂM TRA PHÍA SERVER (middleware) — không phụ thuộc JavaScript trên trình duyệt.
// Mỗi request đã đăng nhập làm mới cookie "còn hoạt động" (httpOnly, hết hạn sau IDLE_MINUTES).
// Mở lại trình duyệt / bấm dấu trang / dán link sau thời hạn → cookie đã hết → server đăng xuất ngay,
// không hiển thị dữ liệu nào.
// -----------------------------------------------------------------------------
export const KEEPALIVE_EVERY_MS = 5 * 60_000;
/** Hạn phía server = hạn trên trình duyệt + 1 chu kỳ báo hoạt động (trình duyệt báo tối đa 5 phút/lần) */
export const IDLE_SECONDS = IDLE_MINUTES * 60 + KEEPALIVE_EVERY_MS / 1000;
export const ALIVE_COOKIE = { staff: "skl-alive-staff", portal: "skl-alive-portal" } as const;
/** Trang đang mở mà người dùng vẫn thao tác (không chuyển trang) → báo server định kỳ để không bị tính là không hoạt động */
export const KEEPALIVE_PATH = { staff: "/api/keepalive", portal: "/api/portal/keepalive" } as const;

/** Giá trị cookie (mốc ms do server ghi) còn trong hạn? Thiếu / sai / quá hạn → false */
export function isAliveFresh(value: string | undefined | null, now: number, seconds = IDLE_SECONDS): boolean {
  const t = Number(value);
  if (!value || !Number.isFinite(t) || t <= 0) return false;
  return t <= now + 60_000 && now - t < seconds * 1000;
}

export function aliveCookieOptions(maxAge = IDLE_SECONDS) {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge };
}
