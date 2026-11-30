import { describe, expect, it } from "vitest";
import { classifyLookup, singleOtherCustomer, type LookupOrder } from "./lookup";

const o = (id: number, bill: string, cust: string, debt = "Chưa thanh toán", st: string | null = null, trk: string | null = null): LookupOrder => ({
  id, billCode: bill, trackingNumber: trk, customerCode: cust, debtStatus: debt, statementNo: st,
});

describe("classifyLookup", () => {
  const found = [o(1, "A1", "KA", undefined, null, "TRK1"), o(2, "A2", "KA", "xuất bảng kê", "SKL0112260001"), o(3, "B1", "KB")];
  it("tất cả khách: đơn chưa lên bảng kê của mọi khách đều đủ điều kiện", () => {
    const r = classifyLookup(["A1", "B1", "A2", "ZZ"], found, null);
    expect(r.okIds).toEqual([1, 3]);
    expect(r.billed).toEqual([{ code: "A2", statementNo: "SKL0112260001", debtStatus: "xuất bảng kê" }]);
    expect(r.missing).toEqual(["ZZ"]);
  });
  it("đang chọn 1 khách: đơn của khách khác vào nhóm other; tìm theo tracking", () => {
    const r = classifyLookup(["TRK1", "B1"], found, "KA");
    expect(r.okIds).toEqual([1]);
    expect(r.other).toEqual([{ code: "B1", customerCode: "KB" }]);
    expect(singleOtherCustomer(r)).toBe("KB");
  });
  it("mã trùng (bill + tracking cùng đơn) chỉ chọn 1 lần", () => {
    expect(classifyLookup(["A1", "TRK1"], found, null).okIds).toEqual([1]);
  });
});
