import { describe, expect, it } from "vitest";
import { excelEditTemplateRows, normalizeDateCell, planExcelEdit, type EditableOrder } from "./excel-edit";

const order = (id: number, customerCode: string, billCode: string, values: EditableOrder["values"] = {}, priceLocked = false): EditableOrder => ({
  id,
  rowVersion: 3,
  customerCode,
  billCode,
  priceLocked,
  values: { routeCode: "VNFZZXR", assignedRouteCode: "VNFZZXR", status: "Đã nhận kho", trackingNumber: null, ...values },
});
const db = [
  order(1, "SKL116", "#AP1"),
  order(2, "SKL116", "#AP2", { trackingNumber: "TRK2" }),
  order(3, "SKL126", "#AP2"),
  order(4, "SKL170", "#LOCK", {}, true),
];
const find = (c: string | null, b: string) => db.filter((o) => o.billCode === b && (!c || o.customerCode === c));
const routes = new Set(["VNFZZXR", "UPS HAN S5500"]);
const plan = (grid: (string | number | null)[][], role: "ADMIN" | "KHO" | "CSKH" = "ADMIN", canEditLocked = true) =>
  planExcelEdit(grid, { role, canEditLocked, find, routeCodes: routes });

describe("planExcelEdit — sửa hàng loạt bằng Excel", () => {
  it("bổ sung tracking cho đơn chưa có; ô trống = giữ nguyên; dòng không đổi được đếm riêng", () => {
    const r = plan([
      ["Mã KH", "Mã vận đơn", "Tracking", "Người nhận"],
      ["SKL116", "#AP1", "1Z999", ""],
      ["skl116", " #ap2 ", "TRK2", null], // giống hiện tại → không đổi
    ]);
    expect(r.error).toBe(undefined);
    expect(r.totalRows).toBe(2);
    expect(r.changed).toBe(1);
    expect(r.unchanged).toBe(1);
    expect(r.rows[0].changes).toEqual([{ field: "trackingNumber", label: "Tracking", from: "", to: "1Z999" }]);
    expect(r.rows[0].plan?.set).toEqual({ trackingNumber: "1Z999" });
    expect(r.rows[0].plan?.rowVersion).toBe(3);
  });

  it("đổi tuyến (kiểm tra danh mục, chữ hoa) & tính lại giá; dấu - để xóa trống", () => {
    const r = plan([
      ["Mã KH", "Mã vận đơn", "Tuyến", "Tracking"],
      ["SKL116", "#AP1", "ups han s5500", ""],
      ["SKL116", "#AP2", "KHONG CO", "-"],
    ]);
    expect(r.rows[0].plan?.set.routeCode).toBe("UPS HAN S5500");
    expect(r.rows[0].plan?.affectsPricing).toBe(true);
    expect(r.rows[1].error).toContain("không có trong danh mục tuyến");
    expect(r.rows[1].changes.find((c) => c.field === "trackingNumber")).toEqual({ field: "trackingNumber", label: "Tracking", from: "TRK2", to: "" });
  });

  it("mã trùng giữa nhiều khách cần cột Mã KH; không tìm thấy; trùng dòng", () => {
    const r = plan([
      ["Mã vận đơn", "Tracking"],
      ["#AP2", "X"],
      ["#NOPE", "X"],
      ["#AP1", "A"],
      ["#AP1", "B"],
    ]);
    expect(r.rows.map((x) => x.error?.slice(0, 15))).toEqual(["Mã #AP2 có ở nh", "Không tìm thấy ", undefined, "Trùng với dòng "]);
    expect(r.rows[3].error).toContain("dòng 4");
    expect(r.errors).toBe(3);
  });

  it("phân quyền theo trường: Kho không sửa tuyến báo khách; khóa giá chỉ Admin/Kế toán", () => {
    const r = plan(
      [
        ["Mã KH", "Mã vận đơn", "Tuyến vận chuyển", "Tracking"],
        ["SKL116", "#AP1", "UPS HAN S5500", "T1"],
        ["SKL170", "#LOCK", "", "T2"],
      ],
      "KHO",
      false,
    );
    expect(r.ignoredColumns).toEqual(["Tuyến vận chuyển (vai trò không được sửa)"]);
    expect(r.rows[0].plan?.set).toEqual({ trackingNumber: "T1" });
    expect(r.rows[1].error).toContain("khóa giá");
  });

  it("trạng thái sai, ngày dd/mm/yyyy và số ngày Excel", () => {
    const r = plan([
      ["Mã KH", "Mã vận đơn", "Trạng thái", "Thời gian xuất hàng"],
      ["SKL116", "#AP1", "Đã xuất hàng", "25/11/2026 10:30"],
      ["SKL116", "#AP2", "Đang bay", ""],
    ]);
    expect(r.rows[0].plan?.set).toEqual({ status: "Đã xuất hàng", exportedAt: "2026-11-25T10:30:00+07:00" });
    expect(r.rows[1].error).toContain("Trạng thái");
    expect(normalizeDateCell(46351.4375)).toBe("2026-11-25 10:30");
  });

  it("lỗi cấp file: thiếu cột Mã vận đơn / không có cột sửa được", () => {
    expect(plan([["Tracking"], ["X"]]).error).toContain("Mã vận đơn");
    expect(plan([["Mã vận đơn", "Giá bán"], ["#AP1", "1"]]).error).toContain("Không có cột nào");
  });

  it("file mẫu điền sẵn giá trị hiện tại, cột theo vai trò", () => {
    const g = excelEditTemplateRows([db[1]], "CSKH");
    expect(g[0].slice(0, 4)).toEqual(["Mã KH", "Mã vận đơn", "Tracking", "Trạng thái"]);
    expect(g[0].includes("Tuyến vận chuyển")).toBe(false);
    expect(g[1].slice(0, 4)).toEqual(["SKL116", "#AP2", "TRK2", "Đã nhận kho"]);
  });
});
