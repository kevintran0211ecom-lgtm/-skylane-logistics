/**
 * MA TRẬN PHÂN QUYỀN (RBAC) — module thuần, nguồn duy nhất cho mọi kiểm tra quyền
 * (trang, server action, API, menu). Có unit test.
 *
 *  ADMIN   : toàn quyền, gồm mở khóa & sửa đơn đã khóa giá, quản lý người dùng/danh mục/bảng giá.
 *  KE_TOAN : bảng kê, đối soát thu tiền, công nợ; sửa / mở khóa đơn đã khóa giá.
 *  KHO     : xem đơn, nhập/sửa kích thước, cân nặng, trạng thái kho, tuyến chỉ định — KHÔNG thấy tiền.
 *  SALE    : chỉ xem đơn, báo giá, công nợ, đơn hàng dự báo của khách hàng mình phụ trách; thấy GIÁ VỐN &
 *            LỢI NHUẬN KINH DOANH (giá bán − giá vốn) — KHÔNG thấy giá gốc, nhà cung cấp, lợi nhuận công ty.
 *  CSKH    : chăm sóc khách hàng — nhận/xác nhận đơn, theo dõi vận đơn (trạng thái, tracking, người nhận,
 *            hải quan, ghi chú), tra giá bán, xem công nợ & quản lý tài khoản cổng khách; KHÔNG thấy giá gốc / lợi nhuận.
 */
export type Role = "ADMIN" | "KE_TOAN" | "SALE" | "KHO" | "CSKH";

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Quản trị",
  KE_TOAN: "Kế toán",
  KHO: "Kho",
  SALE: "Sale",
  CSKH: "CSKH",
};

const MATRIX = {
  "dashboard.view": ["ADMIN", "KE_TOAN", "SALE"],
  "orders.view": ["ADMIN", "KE_TOAN", "KHO", "SALE", "CSKH"],
  "orders.viewMoney": ["ADMIN", "KE_TOAN", "SALE"], // giá bán, giá vốn, lợi nhuận kinh doanh
  "money.cost": ["ADMIN", "KE_TOAN"], // giá gốc (thực trả NCC), nhà cung cấp, lợi nhuận công ty — xem lib/pricing/capital.ts
  "capital.override": ["ADMIN", "KE_TOAN"], // sửa tay giá vốn từng đơn
  "reports.businessProfit": ["ADMIN", "KE_TOAN", "SALE"], // báo cáo LN kinh doanh theo Sale (Sale: chỉ mình)
  // Đơn hàng dự báo: nhận đơn (nhập tay / Excel / Google Sheet), xác nhận → Vận đơn
  "drafts.view": ["ADMIN", "KE_TOAN", "KHO", "CSKH", "SALE"], // Sale: chỉ khách mình
  "drafts.create": ["ADMIN", "KE_TOAN", "CSKH", "SALE"], // nhập tay / Excel / Google Sheet
  "drafts.manage": ["ADMIN", "KE_TOAN", "CSKH"], // xác nhận → Vận đơn, loại, sửa
  "orders.bulkEdit": ["ADMIN", "KE_TOAN", "KHO", "CSKH"], // KHO bị giới hạn trường — xem BULK_FIELDS_BY_ROLE
  "orders.editPackages": ["ADMIN", "KE_TOAN", "KHO"], // kích thước & cân từng kiện
  "orders.editLocked": ["ADMIN", "KE_TOAN"], // sửa đơn đã khóa giá
  "orders.unlock": ["ADMIN", "KE_TOAN"],
  "statements.view": ["ADMIN", "KE_TOAN", "SALE", "CSKH"],
  "statements.manage": ["ADMIN", "KE_TOAN"],
  "receipts.view": ["ADMIN", "KE_TOAN", "SALE", "CSKH"],
  "receipts.manage": ["ADMIN", "KE_TOAN"],
  "quote.view": ["ADMIN", "KE_TOAN", "SALE", "CSKH"], // tra giá bán theo khách
  "quote.cost": ["ADMIN", "KE_TOAN"], // tra cứu giá gốc NCC
  "quote.capital": ["ADMIN", "KE_TOAN", "SALE", "CSKH"], // tra cứu giá vốn (giá gốc + % theo tuyến, không NCC)
  "catalog.view": ["ADMIN", "KE_TOAN", "CSKH"],
  "catalog.manage": ["ADMIN"],
  "pricing.view": ["ADMIN", "KE_TOAN"],
  "pricing.manage": ["ADMIN"],
  "users.manage": ["ADMIN"],
  "logs.view": ["ADMIN"], // nhật ký thao tác
  // Cổng khách hàng
  "portal.accounts": ["ADMIN", "KE_TOAN", "CSKH"], // tạo / đặt lại mật khẩu / khóa tài khoản khách
  "portal.viewAs": ["ADMIN", "KE_TOAN", "SALE", "CSKH"], // cũng là quyền vào mục Khách hàng // "Xem như khách" (Sale: chỉ khách mình) — chỉ xem
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof MATRIX;

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return !!role && (MATRIX[permission] as readonly Role[]).includes(role);
}

/** SALE chỉ thấy dữ liệu của khách hàng có sale_user_id = mình */
export const isScopedToOwnCustomers = (role: Role) => role === "SALE";

/** Trường được phép trong Modal "Sửa đổi hàng loạt" theo vai trò */
const ALL_BULK = [
  "assignedRouteCode", "routeCode", "destinationIso2", "status", "actualWeight", "volumetricWeight",
  "billedWeight", "shippedWeight", "trackingNumber", "note", "priceLocked",
] as const;
export const BULK_FIELDS_BY_ROLE: Record<Role, readonly (typeof ALL_BULK)[number][]> = {
  ADMIN: ALL_BULK,
  KE_TOAN: ALL_BULK,
  // Kho: cân nặng đo được, trạng thái kho, tuyến chỉ định, tracking, ghi chú — không đụng giá bán / tuyến khách / khóa giá
  KHO: ["assignedRouteCode", "status", "actualWeight", "volumetricWeight", "shippedWeight", "trackingNumber", "note"],
  SALE: [],
  // CSKH: theo dõi vận đơn — trạng thái, tracking, ghi chú
  CSKH: ["status", "trackingNumber", "note"],
};

/** Trang chủ theo vai trò */
export const homeFor = (role: Role) => (role === "KHO" || role === "CSKH" ? "/don-hang" : "/dashboard");

/** Menu: đường dẫn → quyền cần có */
export const ROUTE_PERMISSION: Record<string, Permission> = {
  "/dashboard": "dashboard.view",
  "/don-du-bao": "drafts.view",
  "/don-hang": "orders.view",
  "/khach-hang": "portal.viewAs", // gồm tài khoản cổng & "Xem như khách"; Sale chỉ thấy khách mình
  "/nhom-gia": "catalog.view",
  "/tuyen": "catalog.view",
  "/bang-gia": "pricing.view",
  "/bang-ke": "statements.view",
  "/bang-ke/tao": "statements.manage",
  "/doi-soat": "receipts.view",
  "/bao-gia": "quote.cost",
  "/tra-gia-von": "quote.capital",
  "/gia-von": "pricing.view",
  "/loi-nhuan-kinh-doanh": "reports.businessProfit",
  "/gia-ban": "quote.view",
  "/nguoi-dung": "users.manage",
  "/nhat-ky": "logs.view",
};
