/**
 * Báo "vẫn đang thao tác" (components/idle-logout.tsx gọi định kỳ khi có chuột/phím).
 * Việc kiểm tra đăng nhập và gia hạn cookie còn hoạt động do middleware làm; route chỉ trả 204.
 */
export const dynamic = "force-dynamic";

export function POST() {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
