/**
 * Nhật ký thao tác — hiển thị tiếng Việt (module thuần, có unit test).
 * Dữ liệu gốc: audit_logs (trigger audit_row ghi {cột: [cũ, mới]}).
 */

export const AUDIT_COMMANDS = ["Thêm", "Sửa", "Xóa", "Đăng nhập", "Đăng xuất"] as const;
export type AuditCommand = (typeof AUDIT_COMMANDS)[number];

export const TABLE_LABEL: Record<string, string> = {
  orders: "Vận đơn",
  order_drafts: "Đơn hàng dự báo",
  customers: "Khách hàng",
  routes: "Tuyến vận chuyển",
  suppliers: "Nhà cung cấp",
  price_groups: "Nhóm giá",
  pricing_versions: "Bảng giá",
  statements: "Bảng kê",
  receipts: "Phiếu thu",
  receive_accounts: "Tài khoản nhận tiền",
  capital_markups: "Giá vốn (% nâng)",
  app_users: "Người dùng",
  customer_accounts: "Tài khoản cổng KH",
  auth: "Đăng nhập / đăng xuất",
};
export const tableLabel = (t: string) => TABLE_LABEL[t] ?? t;

/** Tên cột → nhãn. Cột không có ở đây hiện nguyên tên cột. */
export const FIELD_LABEL: Record<string, string> = {
  // chung
  id: "ID",
  name: "Tên",
  note: "Ghi chú",
  is_active: "Đang hoạt động",
  email: "Email",
  phone: "Điện thoại",
  address: "Địa chỉ",
  status: "Trạng thái",
  currency: "Tiền tệ",
  customer_code: "Mã KH",
  // vận đơn
  bill_code: "Mã vận đơn",
  tracking_number: "Tracking",
  source: "Nguồn",
  route_code: "Tuyến vận chuyển",
  assigned_route_code: "Tuyến chỉ định",
  destination_iso2: "Điểm đến",
  debt_status: "Công nợ",
  received_at: "Ngày nhận kho",
  shipped_at: "Ngày gửi hàng",
  exported_at: "Thời gian xuất hàng",
  delivered_at: "Ngày giao hàng",
  package_count: "Số kiện",
  actual_weight: "Cân thực",
  volumetric_weight: "Cân quy đổi",
  billed_weight: "Cân tính phí",
  shipped_weight: "Cân xuất hàng",
  sell_amount: "Giá bán",
  surcharge_amount: "Phụ phí",
  cost_amount: "Giá gốc",
  capital_amount: "Giá vốn",
  capital_overridden: "Giá vốn sửa tay",
  pct: "% nâng",
  price_locked: "Khóa giá",
  sender_name: "Người gửi",
  receiver_name: "Người nhận",
  receiver_phone: "SĐT người nhận",
  receiver_email: "Email người nhận",
  receiver_address: "Địa chỉ người nhận",
  receiver_city: "Thành phố",
  receiver_state: "Bang / Tỉnh",
  receiver_postal_code: "Mã bưu chính",
  goods_description: "Tên hàng",
  goods_name_en: "Tên hàng (EN)",
  hs_code: "Mã HS",
  declared_value_usd: "Giá trị khai báo (USD)",
  customs_items: "Hàng hóa khai báo",
  internal_note: "Ghi chú nội bộ",
  // đơn dự báo
  source_label: "Nguồn chi tiết",
  data: "Nội dung đơn",
  order_id: "Vận đơn đã tạo",
  reject_reason: "Lý do loại",
  decided_at: "Thời điểm xử lý",
  // khách hàng / nhóm giá / tuyến / NCC
  sale_user_id: "Sale phụ trách",
  price_group_code: "Nhóm giá",
  price_adjust_pct: "% điều chỉnh giá",
  adjust_pct: "% điều chỉnh giá",
  sync_source_type: "Nguồn đồng bộ",
  sync_enabled: "Bật đồng bộ",
  sync_config: "Cấu hình đồng bộ",
  code: "Mã",
  route_code_name: "Tên tuyến",
  supplier_code: "Nhà cung cấp",
  service_type: "Loại hình dịch vụ",
  weight_calc_mode: "Cách tính cân",
  dim_divisor: "Hệ số DIM",
  contact: "Liên hệ",
  // bảng giá
  price_kind: "Loại giá",
  pricing_mode: "Kiểu bảng giá",
  effective_from: "Hiệu lực từ",
  effective_to: "Hiệu lực đến",
  // bảng kê / phiếu thu
  statement_no: "Số bảng kê",
  period_from: "Kỳ từ",
  period_to: "Kỳ đến",
  issued_at: "Ngày lập",
  order_count: "Số đơn",
  total_weight: "Tổng cân",
  subtotal_amount: "Tiền hàng",
  adjustment_amount: "Điều chỉnh",
  paid_amount: "Đã thu",
  cancelled_at: "Thời điểm hủy",
  cancel_reason: "Lý do hủy",
  receipt_no: "Số phiếu thu",
  amount: "Số tiền",
  allocated_amount: "Đã phân bổ",
  method: "Hình thức",
  bank_ref: "Mã giao dịch",
  payer_name: "Người chuyển",
  proof_images: "Ảnh chứng từ",
  received_account: "Tài khoản nhận",
  sort_order: "Thứ tự",
  // người dùng / tài khoản cổng
  full_name: "Họ tên",
  role: "Vai trò",
  must_change_password: "Bắt đổi mật khẩu",
  // hủy / khôi phục danh mục (013)
  inactive_at: "Thời điểm hủy",
  inactive_by: "Người hủy",
  inactive_reason: "Lý do hủy",
};
export const fieldLabel = (f: string) => FIELD_LABEL[f] ?? f;

const ROLE_TEXT: Record<string, string> = {
  ADMIN: "Quản trị",
  KE_TOAN: "Kế toán",
  KHO: "Kho",
  SALE: "Sale",
  CSKH: "CSKH",
};
const MODE_TEXT: Record<string, string> = {
  ACTUAL_ONLY: "Chỉ cân thực",
  MAX_ACTUAL_VOL: "Max(thực, thể tích)",
};
const STATUS_TEXT: Record<string, string> = {
  ACTIVE: "Đang hiệu lực",
  CANCELLED: "Đã hủy",
  DRAFT: "Nháp",
  ARCHIVED: "Lưu trữ",
  CHO_XAC_NHAN: "Chờ xác nhận",
  DA_XAC_NHAN: "Đã xác nhận",
  DA_LOAI: "Đã loại",
};

const ISO_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const NUMERIC = /^-?\d+(\.\d+)?$/;

/** Giá trị 1 ô trong nhật ký → chuỗi dễ đọc */
export function formatAuditValue(field: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "(trống)";
  if (typeof v === "boolean") return v ? "Có" : "Không";
  if (Array.isArray(v)) return v.length ? v.map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join(", ") : "(trống)";
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  if (field === "role") return ROLE_TEXT[s] ?? s;
  if (field === "weight_calc_mode") return MODE_TEXT[s] ?? s;
  if (field === "status" && STATUS_TEXT[s]) return STATUS_TEXT[s];
  if (ISO_TS.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime()))
      return d.toLocaleString("vi-VN", {
        timeZone: "Asia/Saigon",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
  }
  if (ISO_DATE.test(s)) return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
  if (
    (typeof v === "number" || NUMERIC.test(s)) &&
    field !== "id" &&
    !field.endsWith("_id") &&
    !field.endsWith("_code") &&
    field !== "hs_code" &&
    field !== "receiver_postal_code"
  )
    return Number(s).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
  return s;
}

export type AuditChangeLine = {
  field: string;
  label: string;
  from: string;
  to: string;
};

/**
 * Nội dung thay đổi:
 *  Sửa → từng cột: nhãn, cũ → mới;  Xóa → ảnh chụp dòng bị xóa (to = "");  Thêm / đăng nhập → [].
 */
export function describeChanges(action: string, changes: Record<string, unknown> | null | undefined): AuditChangeLine[] {
  if (!changes || action === "Thêm" || action === "Đăng nhập" || action === "Đăng xuất") return [];
  return Object.entries(changes).map(([field, pair]) => {
    const [from, to] = Array.isArray(pair) ? pair : [undefined, pair];
    return {
      field,
      label: fieldLabel(field),
      from: formatAuditValue(field, from),
      to: action === "Xóa" ? "" : formatAuditValue(field, to),
    };
  });
}

/** Một dòng chữ (dùng cho xuất Excel / tìm nhanh) */
export function changesText(action: string, changes: Record<string, unknown> | null | undefined): string {
  if (action === "Thêm") return "Tạo mới";
  const lines = describeChanges(action, changes);
  if (action === "Xóa") return lines.length ? `Đã xóa — ${lines.map((l) => `${l.label}: ${l.from}`).join("; ")}` : "Đã xóa";
  return lines.map((l) => `${l.label}: ${l.from} → ${l.to}`).join("; ");
}
