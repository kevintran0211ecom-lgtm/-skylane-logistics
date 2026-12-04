import { describe, expect, it } from "vitest";
import { idleSecondsLeft, isIdleExpired } from "./idle";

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
