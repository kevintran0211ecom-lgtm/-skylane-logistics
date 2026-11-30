import { describe, expect, it } from "vitest";
import { changesText, describeChanges, fieldLabel, formatAuditValue, tableLabel } from "./labels";

describe("formatAuditValue", () => {
  it("trống / boolean / vai trò", () => {
    expect(formatAuditValue("note", null)).toBe("(trống)");
    expect(formatAuditValue("note", "")).toBe("(trống)");
    expect(formatAuditValue("price_locked", true)).toBe("Có");
    expect(formatAuditValue("is_active", false)).toBe("Không");
    expect(formatAuditValue("role", "CSKH")).toBe("CSKH");
    expect(formatAuditValue("role", "KE_TOAN")).toBe("Kế toán");
  });
  it("số: dấu chấm hàng nghìn, giữ phần thập phân cân nặng", () => {
    expect(formatAuditValue("sell_amount", "1250000.00")).toBe("1.250.000");
    expect(formatAuditValue("billed_weight", "12.500")).toBe("12,5");
    expect(formatAuditValue("dim_divisor", 5000)).toBe("5.000");
  });
  it("mã / id không bị định dạng số", () => {
    expect(formatAuditValue("hs_code", "61091000")).toBe("61091000");
    expect(formatAuditValue("order_id", "123456")).toBe("123456");
    expect(formatAuditValue("bill_code", "100200")).toBe("100200");
  });
  it("ngày & thời điểm theo giờ Việt Nam", () => {
    expect(formatAuditValue("effective_from", "2026-12-01")).toBe("01/12/2026");
    // 17:30 UTC = 00:30 ngày hôm sau ở Asia/Saigon
    expect(formatAuditValue("exported_at", "2026-11-30T17:30:00+00:00")).toMatch(/01\/12\/2026/);
  });
});

describe("describeChanges / changesText", () => {
  it("Sửa: cũ → mới theo nhãn tiếng Việt", () => {
    const c = {
      status: ["Phát sinh", "Đã nhận kho"],
      billed_weight: ["10.000", "10.500"],
    };
    expect(describeChanges("Sửa", c)).toEqual([
      {
        field: "status",
        label: "Trạng thái",
        from: "Phát sinh",
        to: "Đã nhận kho",
      },
      { field: "billed_weight", label: "Cân tính phí", from: "10", to: "10,5" },
    ]);
    expect(changesText("Sửa", c)).toBe("Trạng thái: Phát sinh → Đã nhận kho; Cân tính phí: 10 → 10,5");
  });
  it("Thêm / Xóa / đăng nhập", () => {
    expect(changesText("Thêm", {})).toBe("Tạo mới");
    expect(describeChanges("Đăng nhập", {})).toEqual([]);
    expect(changesText("Xóa", { name: ["NCC test", null] })).toBe("Đã xóa — Tên: NCC test");
    expect(changesText("Xóa", {})).toBe("Đã xóa");
  });
  it("nhãn bảng / cột lạ giữ nguyên tên", () => {
    expect(tableLabel("orders")).toBe("Vận đơn");
    expect(tableLabel("abc")).toBe("abc");
    expect(fieldLabel("xyz")).toBe("xyz");
  });
});
