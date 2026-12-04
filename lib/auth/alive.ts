import "server-only";
import { cookies } from "next/headers";
import { ALIVE_COOKIE, aliveCookieOptions, type IdleScope } from "./idle";

/** Gọi ngay sau khi đăng nhập thành công: bắt đầu tính thời gian không hoạt động phía server */
export async function markAlive(scope: IdleScope) {
  (await cookies()).set(ALIVE_COOKIE[scope], String(Date.now()), aliveCookieOptions());
}

/** Gọi khi đăng xuất */
export async function clearAlive(scope: IdleScope) {
  (await cookies()).set(ALIVE_COOKIE[scope], "", aliveCookieOptions(0));
}
