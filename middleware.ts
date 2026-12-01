import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions, isPortalPath, PORTAL_AUTH_COOKIE, PORTAL_REQUEST_HEADER, type AuthScope } from "@/lib/supabase/scope";

const PUBLIC = ["/login", "/auth", "/portal/dang-nhap"];
/** Tên miền riêng cho cổng khách hàng (VD oms.skylane.vn) — vào "/" là tới cổng khách */
const PORTAL_HOST = process.env.PORTAL_HOST?.toLowerCase();

/**
 * Làm mới phiên Supabase & chặn mọi trang khi chưa đăng nhập.
 * 2 phiên độc lập (lib/supabase/scope.ts): nội bộ (cookie mặc định) và cổng khách hàng (cookie riêng).
 */
export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const portal = isPortalPath(path);

  const pending: { name: string; value: string; options: Parameters<NextResponse["cookies"]["set"]>[2] }[] = [];
  const hasCookie = (prefix: string) => request.cookies.getAll().some((c) => c.name === prefix || c.name.startsWith(`${prefix}.`));

  async function userOf(scope: AuthScope) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookieOptions: authCookieOptions(scope),
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            pending.push({ name, value, options });
          });
        },
      },
    });
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user;
  }

  // Phiên nội bộ: cookie mặc định sb-<project>-auth-token
  const staffCookie = request.cookies.getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name));
  // Trang nội bộ chỉ cần phiên nội bộ; trang cổng khách cần phiên khách hoặc phiên nội bộ (Xem như khách)
  const staffUser = staffCookie ? await userOf("staff") : null;
  const portalUser = portal && hasCookie(PORTAL_AUTH_COOKIE) ? await userOf("portal") : null;

  const finish = (res: NextResponse) => {
    pending.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
    return res;
  };

  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  if (PORTAL_HOST && host === PORTAL_HOST && (path === "/" || path === "/login")) {
    const url = request.nextUrl.clone();
    url.pathname = "/portal";
    url.search = "";
    return finish(NextResponse.redirect(url));
  }

  const signedIn = portal ? !!(portalUser || staffUser) : !!staffUser;
  if (!signedIn && !PUBLIC.some((p) => path === p || path.startsWith(`${p}/`))) {
    if (path.startsWith("/api/")) return finish(NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 }));
    const url = request.nextUrl.clone();
    if (portal) {
      url.pathname = "/portal/dang-nhap";
      url.search = "";
      return finish(NextResponse.redirect(url));
    }
    url.pathname = "/login";
    url.search = path !== "/" ? `?next=${encodeURIComponent(path + request.nextUrl.search)}` : "";
    return finish(NextResponse.redirect(url));
  }
  // Tạo header SAU khi làm mới phiên (request.cookies đã cập nhật) để trang đọc được token mới.
  // Header x-skl-portal do middleware đặt — xóa giá trị trình duyệt tự gửi để không giả mạo được.
  const headers = new Headers(request.headers);
  headers.delete(PORTAL_REQUEST_HEADER);
  if (portal) headers.set(PORTAL_REQUEST_HEADER, "1");
  return finish(NextResponse.next({ request: { headers } }));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.png|templates/).*)"],
};
