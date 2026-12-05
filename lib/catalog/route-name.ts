/**
 * TÊN TUYẾN NỘI BỘ (module thuần — dùng chung server, component trình duyệt và bản chạy thử; có unit test).
 *
 * Mã tuyến (routes.route_code) là khóa cố định: dùng để lưu, so khớp, nhập / xuất Excel.
 * Mọi chỗ HIỂN THỊ trong hệ thống nội bộ (Kho bảng giá, tra giá vốn / giá gốc, tuyến chỉ định, vận đơn,
 * bảng kê…) hiện TÊN TUYẾN (routes.name) — tra lúc hiển thị nên sửa tên trong Danh mục là mọi nơi đổi theo.
 * Phía khách hàng dùng "tên tuyến cho khách" riêng (lib/catalog/route-alias.ts).
 */
export type RouteNames = Record<string, string>;

const key = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ").toUpperCase();

/** { mã tuyến: tên tuyến } — gửi xuống trình duyệt được (nhỏ) */
export function routeNameRecord(rows: { routeCode: string; name: string | null }[]): RouteNames {
  const out: RouteNames = {};
  for (const r of rows) out[r.routeCode] = r.name?.trim() || r.routeCode;
  return out;
}

/** Tên hiển thị của 1 mã tuyến (không có trong Danh mục → giữ mã) */
export function routeNameOf(names: RouteNames | null | undefined, code: string | null | undefined): string {
  if (!code) return "";
  return names?.[code] ?? code;
}

/** Tên tuyến khi lưu: bắt buộc, ≤ 80 ký tự, không trùng tên / mã của tuyến khác (không phân biệt hoa thường) */
export function validateRouteName(name: string | null | undefined, routeCode: string, rows: { routeCode: string; name: string | null }[]): string | null {
  const n = name?.trim();
  if (!n) return "Nhập tên tuyến";
  if (n.length > 80) return "Tên tuyến tối đa 80 ký tự";
  const k = key(n);
  for (const r of rows) {
    if (r.routeCode === routeCode) continue;
    if (r.name && key(r.name) === k) return `Trùng tên với tuyến ${r.name} (mã ${r.routeCode})`;
    if (key(r.routeCode) === k) return `Trùng mã của tuyến ${r.routeCode}`;
  }
  return null;
}
