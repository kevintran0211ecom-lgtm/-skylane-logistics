import { describe, expect, it } from "vitest";
import { copyBillAndTracking, copyRowValue, copySelectedValues, cpVal, lowerLabel, resolveColumn, type CopyColumns } from "./copy-box";

type R = { bill: string; tracking: string | null; amount: number };
const cols: CopyColumns<R> = {
  bill: { label: "Mã vận đơn", get: (r) => r.bill },
  tracking: { label: "Tracking", get: (r) => r.tracking },
  amount: { label: "Thành tiền", get: (r) => r.amount },
};
const rows: R[] = [
  { bill: "MN2637", tracking: null, amount: 100 },
  { bill: "MN2634", tracking: "1Z736714381", amount: 250 },
];

describe("hộp công cụ sao chép", () => {
  it("chuẩn hóa giá trị ô", () => {
    expect(cpVal(null)).toBe("");
    expect(cpVal("–")).toBe("");
    expect(cpVal("a\tb\nc")).toBe("a b c");
    expect(cpVal(12)).toBe("12");
  });
  it("viết thường nhãn cột, giữ từ viết tắt", () => {
    expect(lowerLabel("Mã vận đơn")).toBe("mã vận đơn");
    expect(lowerLabel("Mã KH")).toBe("mã KH");
    expect(lowerLabel("Tracking")).toBe("tracking");
  });
  it("cột không hỗ trợ (ô chọn, nút sửa) → mã vận đơn", () => {
    expect(resolveColumn(cols, "_select")).toBe("bill");
    expect(resolveColumn(cols, undefined)).toBe("bill");
    expect(resolveColumn(cols, "tracking")).toBe("tracking");
  });
  it("sao chép theo cột: dòng này / các dòng đã chọn", () => {
    expect(copyRowValue(cols, "tracking", rows[1])).toBe("1Z736714381");
    expect(copySelectedValues(cols, "amount", rows)).toBe("100\n250");
    expect(copySelectedValues(cols, "tracking", rows)).toBe("\n1Z736714381");
  });
  it("mã đơn & tracking: 2 cột cách nhau tab", () => {
    expect(copyBillAndTracking(rows, (r) => r.bill, (r) => r.tracking)).toBe("MN2637\t\nMN2634\t1Z736714381");
  });
});
