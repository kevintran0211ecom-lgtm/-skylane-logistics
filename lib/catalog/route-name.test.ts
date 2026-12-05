import { describe, expect, it } from "vitest";
import { routeNameOf, routeNameRecord, validateRouteName } from "./route-name";

const rows = [
  { routeCode: "UPS HAN D EXP", name: "UPS HAN HANG NHO EXP" },
  { routeCode: "VNFZZXR", name: "VNFZZXR" },
  { routeCode: "VNTHZXR", name: "  " },
];

describe("tên tuyến nội bộ", () => {
  it("bảng mã → tên; tên trống thì giữ mã", () => {
    const n = routeNameRecord(rows);
    expect(routeNameOf(n, "UPS HAN D EXP")).toBe("UPS HAN HANG NHO EXP");
    expect(routeNameOf(n, "VNTHZXR")).toBe("VNTHZXR");
    expect(routeNameOf(n, "TUYEN-LA")).toBe("TUYEN-LA"); // không có trong Danh mục
    expect(routeNameOf(n, null)).toBe("");
  });

  it("đổi tên trong Danh mục → hiển thị đổi theo (tra lúc hiển thị)", () => {
    const after = routeNameRecord(rows.map((r) => (r.routeCode === "VNFZZXR" ? { ...r, name: "YUN Quần áo" } : r)));
    expect(routeNameOf(after, "VNFZZXR")).toBe("YUN Quần áo");
  });

  it("kiểm tra khi lưu: bắt buộc, ≤ 80 ký tự, không trùng tên / mã tuyến khác", () => {
    expect(validateRouteName("", "VNFZZXR", rows)).toMatch(/Nhập tên/);
    expect(validateRouteName("x".repeat(81), "VNFZZXR", rows)).toMatch(/80/);
    expect(validateRouteName(" ups han  hang nho exp ", "VNFZZXR", rows)).toMatch(/Trùng tên/);
    expect(validateRouteName("vnthzxr", "VNFZZXR", rows)).toMatch(/Trùng mã/);
    expect(validateRouteName("VNFZZXR", "VNFZZXR", rows)).toBeNull(); // giữ tên cũ của chính nó
    expect(validateRouteName("YUN Quần áo", "VNFZZXR", rows)).toBeNull();
  });
});
