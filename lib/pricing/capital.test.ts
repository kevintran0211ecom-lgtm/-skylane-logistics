import { describe, expect, it } from "vitest";
import { applyMarkupRange, businessProfit, capitalFromCost, markupFor, parseMarkupPct, saleProfitReport } from "./capital";

const M = [
  { routeCode: "VNFZZXR", pct: "10", effectiveFrom: "2026-10-01", effectiveTo: "2026-11-30" },
  { routeCode: "VNFZZXR", pct: "12.5", effectiveFrom: "2026-12-01", effectiveTo: null },
  { routeCode: "UPS", pct: 5, effectiveFrom: "2026-01-01", effectiveTo: null },
];

describe("Giá vốn", () => {
  it("% theo tuyến giá gốc, có hiệu lực theo ngày", () => {
    expect(markupFor(M, "VNFZZXR", "2026-11-15")).toBe(10);
    expect(markupFor(M, "VNFZZXR", "2026-12-01")).toBe(12.5);
    expect(markupFor(M, "VNFZZXR", "2026-09-30")).toBe(null);
    expect(markupFor(M, "KHAC", "2026-12-01")).toBe(null);
  });
  it("giá vốn = giá gốc × (1+%), làm tròn LÊN 1.000đ", () => {
    expect(capitalFromCost(250000, 10)).toBe(275000);
    expect(capitalFromCost("251000", 10)).toBe(277000); // 276.100 → 277.000
    expect(capitalFromCost(100000, 12.5)).toBe(113000); // 112.500 → 113.000
    expect(capitalFromCost(250000, null)).toBe(250000); // chưa cấu hình % → 0%
    expect(capitalFromCost(null, 10)).toBe(null);
    expect(capitalFromCost(0, 10)).toBe(0);
  });
  it("LN kinh doanh = giá bán − giá vốn", () => {
    expect(businessProfit(300000, 275000)).toBe(25000);
    expect(businessProfit("200000", "275000")).toBe(-75000);
    expect(businessProfit(300000, null)).toBe(null);
  });
  it("nhập % & thêm mức % mới theo ngày", () => {
    expect(parseMarkupPct("12,5%")).toBe(12.5);
    expect(parseMarkupPct("-100")).toBe(null);
    expect(parseMarkupPct("abc")).toBe(null);
  });
  it("áp % theo khoảng thời gian: cắt / tách mốc cũ, sửa % mốc cũ", () => {
    const pick = (r: ReturnType<typeof applyMarkupRange>) => (r.ok ? r.markups.filter((m) => m.routeCode === "VNFZZXR").map((m) => `${m.effectiveFrom}→${m.effectiveTo ?? "…"}:${m.pct}`) : r.error);
    // khoảng giữa mốc 10% → tách đôi
    expect(pick(applyMarkupRange(M, "VNFZZXR", "2026-11-01", "2026-11-15", 8))).toEqual(["2026-10-01→2026-10-31:10", "2026-11-01→2026-11-15:8", "2026-11-16→2026-11-30:10", "2026-12-01→…:12.5"]);
    // từ ngày, không thời hạn → cắt mốc đang mở
    expect(pick(applyMarkupRange(M, "VNFZZXR", "2027-01-01", null, 15))).toEqual(["2026-10-01→2026-11-30:10", "2026-12-01→2026-12-31:12.5", "2027-01-01→…:15"]);
    // sửa % mốc cũ = áp lại đúng khoảng của mốc đó
    expect(pick(applyMarkupRange(M, "VNFZZXR", "2026-10-01", "2026-11-30", 9))).toEqual(["2026-10-01→2026-11-30:9", "2026-12-01→…:12.5"]);
    // tuyến khác không đổi; lỗi ngày
    expect(applyMarkupRange(M, "VNFZZXR", "2026-12-05", null, 1).ok && applyMarkupRange(M, "VNFZZXR", "2026-12-05", null, 1).markups.some((m) => m.routeCode === "UPS" && m.pct === 5)).toBe(true);
    expect(pick(applyMarkupRange(M, "VNFZZXR", "2026-12-10", "2026-12-01", 1))).toBe("Ngày kết thúc phải sau ngày bắt đầu.");
  });
});

describe("Báo cáo LN kinh doanh theo Sale", () => {
  it("chỉ đơn thanh toán đủ trong tháng; đơn lỗ trừ vào tổng", () => {
    const r = saleProfitReport(
      [
        { saleId: "s1", saleName: "Lan", paidAt: "2026-11-20", sell: 300000, capital: 275000, billed: 2.5 },
        { saleId: "s1", saleName: "Lan", paidAt: "2026-11-25", sell: 200000, capital: 250000, billed: 1.1 }, // lỗ 50.000
        { saleId: "s2", saleName: "Minh", paidAt: "2026-11-02", sell: 500000, capital: 400000 },
        { saleId: "s2", saleName: "Minh", paidAt: "2026-12-01", sell: 999000, capital: 1 }, // tháng khác
        { saleId: "s1", saleName: "Lan", paidAt: null, sell: 999000, capital: 1 }, // chưa thanh toán đủ
      ],
      "2026-11",
    );
    expect(r.rows.map((x) => [x.saleName, x.orders, x.profit, x.lossOrders])).toEqual([
      ["Minh", 1, 100000, 0],
      ["Lan", 2, -25000, 1],
    ]);
    expect(r.rows[1].billedWeight).toBe(3.6);
    expect(r.total).toEqual({ orders: 3, billedWeight: 3.6, sell: 1000000, capital: 925000, profit: 75000, lossOrders: 1, missingCapital: 0 });
  });
});
