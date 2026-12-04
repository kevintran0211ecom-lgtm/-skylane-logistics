import { describe, expect, it } from "vitest";
import { IDLE_MINUTES, IDLE_SECONDS, KEEPALIVE_EVERY_MS, idleSecondsLeft, isAliveFresh, isIdleExpired } from "./idle";

describe("Tự đăng xuất khi không hoạt động", () => {
  const t0 = 1_000_000;
  it("chưa có mốc hoạt động → không hết hạn", () => expect(isIdleExpired(null, t0)).toBe(false));
  it("hết hạn đúng ở phút thứ 30", () => {
    expect(isIdleExpired(t0, t0 + 30 * 60_000 - 1)).toBe(false);
    expect(isIdleExpired(t0, t0 + 30 * 60_000)).toBe(true);
  });
  it("số giây còn lại", () => {
    expect(idleSecondsLeft(t0, t0 + 29 * 60_000)).toBe(60);
    expect(idleSecondsLeft(t0, t0 + 31 * 60_000)).toBe(0);
  });
});

describe("hạn không hoạt động phía server (cookie còn hoạt động)", () => {
  const t0 = Date.UTC(2026, 11, 4, 5, 0, 0);
  it("thiếu / sai / quá hạn → hết hạn", () => {
    expect(isAliveFresh(undefined, t0)).toBe(false);
    expect(isAliveFresh("", t0)).toBe(false);
    expect(isAliveFresh("abc", t0)).toBe(false);
    expect(isAliveFresh(String(t0 - IDLE_SECONDS * 1000), t0)).toBe(false);
    expect(isAliveFresh(String(t0 - 3 * 86_400_000), t0)).toBe(false); // dấu trang mở lại sau 3 ngày
  });
  it("trong hạn → còn hiệu lực; mốc tương lai bất thường → từ chối", () => {
    expect(isAliveFresh(String(t0), t0)).toBe(true);
    expect(isAliveFresh(String(t0 - (IDLE_SECONDS - 1) * 1000), t0)).toBe(true);
    expect(isAliveFresh(String(t0 + 10 * 60_000), t0)).toBe(false);
  });
  it("hạn server = hạn trình duyệt + 1 chu kỳ báo hoạt động", () => {
    expect(IDLE_SECONDS).toBe(IDLE_MINUTES * 60 + KEEPALIVE_EVERY_MS / 1000);
  });
});
