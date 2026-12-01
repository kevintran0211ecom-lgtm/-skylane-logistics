/**
 * TÊN TUYẾN HIỂN THỊ CHO KHÁCH (module thuần — dùng chung server và bản chạy thử, có unit test).
 *
 * Mỗi tuyến có thể đặt "Tên tuyến cho khách" (routes.customer_name). Ở mọi chỗ khách nhìn thấy —
 * cổng khách hàng (vận đơn, đặt đơn, tra giá, công nợ, file Excel) và file bảng kê gửi khách — hệ thống
 * hiện tên này thay cho mã tuyến thật. Khách đặt đơn / nhập file bằng tên này; server đổi lại mã tuyến thật.
 * Để trống = hiện mã tuyến như cũ. Nội bộ (vận đơn, giá gốc, tuyến chỉ định) luôn dùng mã tuyến thật.
 */
export interface RouteAliasRow {
  routeCode: string;
  customerName: string | null;
}
export interface RouteAliases {
  /** Mã tuyến thật → tên khách thấy (không đặt → mã tuyến) */
  label: (routeCode: string) => string;
  /** Tên khách nhập / chọn (tên cho khách hoặc mã tuyến; TRIM + chữ hoa) → mã tuyến thật */
  resolve: (input: string) => string | null;
}

const key = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ").toUpperCase();

export function buildRouteAliases(rows: RouteAliasRow[]): RouteAliases {
  const labels = new Map<string, string>();
  const byKey = new Map<string, string>();
  for (const r of rows) {
    const name = r.customerName?.trim();
    if (name) {
      labels.set(r.routeCode, name);
      byKey.set(key(name), r.routeCode);
    }
  }
  // Mã tuyến thật vẫn nhận (đơn cũ, file cũ) — nhưng tên cho khách được ưu tiên nếu trùng chữ
  for (const r of rows) if (!byKey.has(key(r.routeCode))) byKey.set(key(r.routeCode), r.routeCode);
  return {
    label: (c) => labels.get(c) ?? c,
    resolve: (input) => (input ? (byKey.get(key(input)) ?? null) : null),
  };
}

/** Kiểm tra tên cho khách khi lưu: không trùng tên cho khách / mã của tuyến khác (không phân biệt hoa thường) */
export function validateCustomerRouteName(name: string | null | undefined, routeCode: string, rows: RouteAliasRow[]): string | null {
  const n = name?.trim();
  if (!n) return null;
  if (n.length > 60) return "Tên tối đa 60 ký tự";
  const k = key(n);
  for (const r of rows) {
    if (r.routeCode === routeCode) continue;
    if (r.customerName && key(r.customerName) === k) return `Trùng tên cho khách của tuyến ${r.routeCode}`;
    if (key(r.routeCode) === k) return `Trùng mã của tuyến ${r.routeCode}`;
  }
  return null;
}

/** Bảng gọn gửi xuống trình duyệt: chỉ tuyến đã đặt tên cho khách { mã thật: tên khách thấy } */
export function routeLabelRecord(rows: RouteAliasRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rows) if (r.customerName?.trim()) out[r.routeCode] = r.customerName.trim();
  return out;
}
/** Tên khách thấy từ bảng gọn (không đặt → mã tuyến) — dùng ở component phía trình duyệt */
export const routeLabelOf = (rec: Record<string, string>, code: string | null | undefined) => (code ? (rec[code] ?? code) : "");
