import { describe, expect, it } from "vitest";
import { authCookieOptions, isPortalPath, PORTAL_AUTH_COOKIE } from "./scope";

describe("phiên đăng nhập tách 2 cổng", () => {
  it("nhận đúng đường dẫn cổng khách hàng", () => {
    for (const p of ["/portal", "/portal/dang-nhap", "/portal/van-don", "/api/portal/van-don"]) expect(isPortalPath(p)).toBe(true);
    for (const p of ["/", "/login", "/don-hang", "/portals", "/api/don-hang", "/api/portalx"]) expect(isPortalPath(p)).toBe(false);
  });
  it("cổng khách dùng cookie riêng, nội bộ dùng cookie mặc định", () => {
    expect(authCookieOptions("portal")).toEqual({ name: PORTAL_AUTH_COOKIE });
    expect(authCookieOptions("staff")).toBeUndefined();
    expect(PORTAL_AUTH_COOKIE).not.toMatch(/^sb-.+-auth-token$/);
  });
});
