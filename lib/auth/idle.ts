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
