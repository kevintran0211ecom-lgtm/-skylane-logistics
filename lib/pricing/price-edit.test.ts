import { describe, expect, it } from "vitest";
import { dateInVersion, parsePriceInput, planPriceEdits, versionInRange } from "./price-edit";

describe("Sửa giá trong phiên bản bảng giá", () => {
  it("đọc giá VND / USD", () => {
    expect(parsePriceInput("1.234.000")).toBe(1234000);
    expect(parsePriceInput("1,234,000")).toBe(1234000);
    expect(parsePriceInput(" 250000 đ")).toBe(250000);
    expect(parsePriceInput("12.5")).toBe(null); // VND không có số lẻ
    expect(parsePriceInput("-5")).toBe(null);
    expect(parsePriceInput("abc")).toBe(null);
    expect(parsePriceInput("12,5", "USD")).toBe(12.5);
    expect(parsePriceInput("1,200.75", "USD")).toBe(1200.75);
  });

  it("chỉ ghi nhận ô thay đổi; báo lỗi ô sai / trống", () => {
    const cells = [
      { key: "m:1", label: "Z1 · ≤ 0,5 kg", current: "250000.00" },
      { key: "m:2", label: "Z1 · ≤ 1 kg", current: 300000 },
      { key: "k:3", label: "Z1 · > 20 kg", current: 95000 },
      { key: "k:4", label: "Z2 · > 20 kg", current: 99000 },
    ];
    const r = planPriceEdits(cells, { "m:1": "250.000", "m:2": "320.000", "k:3": "x", "k:4": "" });
    expect(r.changes).toEqual([{ key: "m:2", label: "Z1 · ≤ 1 kg", from: 300000, to: 320000 }]);
    expect(r.errors).toEqual({ "k:3": "Giá không hợp lệ", "k:4": "Không được để trống" });
  });

  it("lọc thời gian: hiệu lực giao với khoảng chọn", () => {
    const v = { effectiveFrom: "2026-10-01", effectiveTo: "2026-10-31" };
    const open = { effectiveFrom: "2026-11-01", effectiveTo: null };
    expect(versionInRange(v, "2026-10-15", "2026-11-15")).toBe(true);
    expect(versionInRange(v, "2026-11-01")).toBe(false);
    expect(versionInRange(open, "2027-01-01")).toBe(true);
    expect(versionInRange(open, undefined, "2026-10-31")).toBe(false);
    expect(versionInRange(v)).toBe(true);
    expect(dateInVersion("2026-10-31", v)).toBe(true);
    expect(dateInVersion("2026-11-01", v)).toBe(false);
  });
});
