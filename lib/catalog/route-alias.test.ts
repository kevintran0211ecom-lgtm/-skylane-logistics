import { describe, expect, it } from "vitest";
import { buildRouteAliases, validateCustomerRouteName } from "./route-alias";

const rows = [
  { routeCode: "UPS HAN S5500", customerName: "Express US" },
  { routeCode: "VNFZZXR", customerName: null },
  { routeCode: "DHL SGN EU", customerName: "  Economy EU " },
];

describe("Tên tuyến hiển thị cho khách", () => {
  const A = buildRouteAliases(rows);
  it("hiện tên cho khách thay mã tuyến; không đặt → mã tuyến", () => {
    expect(A.label("UPS HAN S5500")).toBe("Express US");
    expect(A.label("DHL SGN EU")).toBe("Economy EU");
    expect(A.label("VNFZZXR")).toBe("VNFZZXR");
    expect(A.label("KHONG CO")).toBe("KHONG CO");
  });
  it("khách nhập tên (không phân biệt hoa thường, khoảng trắng) hoặc mã cũ → mã tuyến thật", () => {
    expect(A.resolve(" express  us ")).toBe("UPS HAN S5500");
    expect(A.resolve("ECONOMY EU")).toBe("DHL SGN EU");
    expect(A.resolve("vnfzzxr")).toBe("VNFZZXR");
    expect(A.resolve("UPS HAN S5500")).toBe("UPS HAN S5500");
    expect(A.resolve("Không có")).toBe(null);
    expect(A.resolve("")).toBe(null);
  });
  it("kiểm tra trùng khi lưu", () => {
    expect(validateCustomerRouteName("express us", "VNFZZXR", rows)).toBe("Trùng tên cho khách của tuyến UPS HAN S5500");
    expect(validateCustomerRouteName("dhl sgn eu", "VNFZZXR", rows)).toBe("Trùng mã của tuyến DHL SGN EU");
    expect(validateCustomerRouteName("Express US", "UPS HAN S5500", rows)).toBe(null); // chính nó
    expect(validateCustomerRouteName("", "VNFZZXR", rows)).toBe(null);
    expect(validateCustomerRouteName("x".repeat(61), "VNFZZXR", rows)).toBe("Tên tối đa 60 ký tự");
  });
});

describe("Bảng gọn tên tuyến cho component", () => {
  it("chỉ gồm tuyến đã đặt tên; tra không có → mã tuyến", async () => {
    const { routeLabelRecord, routeLabelOf } = await import("./route-alias");
    const rec = routeLabelRecord([
      { routeCode: "A", customerName: " Express " },
      { routeCode: "B", customerName: null },
    ]);
    expect(rec).toEqual({ A: "Express" });
    expect(routeLabelOf(rec, "A")).toBe("Express");
    expect(routeLabelOf(rec, "B")).toBe("B");
    expect(routeLabelOf(rec, null)).toBe("");
  });
});
