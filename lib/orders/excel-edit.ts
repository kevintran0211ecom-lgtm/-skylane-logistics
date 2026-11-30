/**
 * SỬA HÀNG LOẠT BẰNG EXCEL (module thuần — dùng chung server Next.js và bản chạy thử, có unit test).
 *
 *  - File gồm cột khóa "Mã KH" (nên có) + "Mã vận đơn" (bắt buộc) và các cột muốn sửa; thứ tự cột tùy ý,
 *    tiêu đề khớp không phân biệt hoa/thường (chấp nhận cả tiêu đề của file "⬇ Excel").
 *  - Ô TRỐNG = GIỮ NGUYÊN (để bổ sung tracking cho đơn chưa có mà không đụng đơn khác).
 *    Muốn xóa trống một trường, nhập dấu "-".
 *  - Chỉ ghi nhận ô KHÁC giá trị hiện tại; kiểm tra bằng parseOrderEdit (cùng quy tắc + phân quyền theo trường
 *    với cửa sổ Sửa 1 vận đơn). Áp dụng phía server/bản chạy thử bằng đúng đường sửa 1 vận đơn.
 */
import type ExcelJS from "exceljs";
import type { Role } from "../auth/permissions";
import { isoToLocal, localToIso, ORDER_EDIT_FIELDS_BY_ROLE, ORDER_EDIT_LABEL, parseOrderEdit, type OrderEditField, type OrderEditPlan } from "./edit";

export type Cell = string | number | null | undefined;

/** Cột được sửa qua Excel (không gồm khách / mã vận đơn — là khóa; kiện & tiền sửa ở màn chi tiết) */
export const EXCEL_EDIT_COLUMNS: { field: OrderEditField; label: string; aliases: string[] }[] = [
  { field: "trackingNumber", label: "Tracking", aliases: ["mã tracking", "tracking number", "số tracking"] },
  { field: "routeCode", label: "Tuyến vận chuyển", aliases: ["tuyến", "mã tuyến", "tuyến báo khách"] },
  { field: "assignedRouteCode", label: "Tuyến chỉ định", aliases: ["tuyến xuất", "tuyến ncc"] },
  { field: "destinationIso2", label: "Điểm đến (ISO2)", aliases: ["điểm đến", "đến", "mã nước", "iso2", "quốc gia"] },
  { field: "shippedAt", label: "Ngày gửi hàng", aliases: ["ngày gửi"] },
  { field: "status", label: "Trạng thái", aliases: ["trạng thái vận đơn"] },
  { field: "exportedAt", label: "Thời gian xuất hàng", aliases: ["ngày xuất hàng"] },
  { field: "receiverName", label: "Người nhận", aliases: ["tên người nhận"] },
  { field: "receiverPhone", label: "SĐT người nhận", aliases: ["sđt", "số điện thoại", "điện thoại người nhận"] },
  { field: "receiverEmail", label: "Email người nhận", aliases: ["email"] },
  { field: "receiverAddress", label: "Địa chỉ người nhận", aliases: ["địa chỉ"] },
  { field: "receiverCity", label: "Thành phố người nhận", aliases: ["thành phố", "city"] },
  { field: "receiverState", label: "Bang/tỉnh người nhận", aliases: ["bang/tỉnh", "bang", "state"] },
  { field: "receiverPostalCode", label: "Mã bưu chính", aliases: ["postal code", "zip", "zipcode"] },
  { field: "hsCode", label: "Mã HS (hải quan)", aliases: ["mã hs", "hs code"] },
  { field: "goodsDescription", label: "Tên hàng tiếng Việt", aliases: ["tên hàng"] },
  { field: "goodsNameEn", label: "Tên hàng tiếng Anh", aliases: ["tên hàng (en)"] },
  { field: "declaredValueUsd", label: "Giá trị khai báo (USD)", aliases: ["giá trị khai báo"] },
  { field: "note", label: "Ghi chú", aliases: [] },
];
export const EXCEL_KEY_CUSTOMER = "Mã KH";
export const EXCEL_KEY_BILL = "Mã vận đơn";
const KEY_ALIASES = { customer: ["mã kh", "mã khách hàng", "khách hàng", "customer code"], bill: ["mã vận đơn", "mã đơn", "bill", "bill code"] };
export const CLEAR_TOKEN = "-";
export const MAX_EDIT_ROWS = 5000;

const norm = (s: unknown) => String(s ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
const COL_BY_NAME = new Map<string, OrderEditField>();
for (const c of EXCEL_EDIT_COLUMNS) for (const n of [c.label, ORDER_EDIT_LABEL[c.field], ...c.aliases]) COL_BY_NAME.set(norm(n), c.field);

/** Cột được phép sửa qua Excel theo vai trò */
export const excelEditColumnsFor = (role: Role) => EXCEL_EDIT_COLUMNS.filter((c) => ORDER_EDIT_FIELDS_BY_ROLE[role].includes(c.field));

/** Đơn hiện có để so sánh (giá trị ngày dạng ISO) */
export interface EditableOrder {
  id: number;
  rowVersion: number;
  customerCode: string;
  billCode: string;
  priceLocked: boolean;
  debtStatus?: string;
  values: Partial<Record<OrderEditField, string | null>>;
}

export interface ExcelEditChange {
  field: OrderEditField;
  label: string;
  from: string;
  to: string;
}
export interface ExcelEditRow {
  row: number; // số dòng trong Excel
  customerCode: string;
  billCode: string;
  orderId?: number;
  changes: ExcelEditChange[];
  /** Kế hoạch đã kiểm tra — áp dụng bằng đường sửa 1 vận đơn */
  plan?: OrderEditPlan;
  error?: string;
}
export interface ExcelEditPreview {
  rows: ExcelEditRow[]; // chỉ dòng có thay đổi hoặc có lỗi
  totalRows: number;
  changed: number;
  unchanged: number;
  errors: number;
  columns: string[]; // nhãn cột nhận diện
  ignoredColumns: string[]; // không nhận diện / không được phép sửa
  error?: string; // lỗi cấp file
}

/** "25/11/2026 10:30" | "2026-11-25 10:30" | số ngày Excel → "YYYY-MM-DD HH:mm"; không nhận diện → giữ nguyên */
export function normalizeDateCell(v: Cell): string {
  if (typeof v === "number" && v > 20000 && v < 80000) {
    const ms = Math.round((v - 25569) * 86400000); // serial Excel (1900) → UTC = giờ trên ô
    const d = new Date(ms);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
  }
  const s = String(v ?? "").trim();
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2}))?/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}${m[4] ? ` ${m[4].padStart(2, "0")}:${m[5]}` : ""}`;
  return s;
}

const cellText = (v: Cell) => (typeof v === "number" ? (Number.isInteger(v) ? String(v) : String(v)) : String(v ?? "").trim());
const isDate = (f: OrderEditField) => f === "shippedAt" || f === "exportedAt";
const isCode = (f: OrderEditField) => f === "routeCode" || f === "assignedRouteCode" || f === "destinationIso2";

/** Giá trị hiện tại → dạng so sánh / hiển thị */
function currentOf(o: EditableOrder, f: OrderEditField): string {
  const v = o.values[f];
  if (v === null || v === undefined) return "";
  if (isDate(f)) return isoToLocal(v).replace("T", " ");
  return String(v).trim();
}
/** Hai giá trị có như nhau không (theo kiểu trường) */
function same(f: OrderEditField, a: string, b: string): boolean {
  if (isDate(f)) return (localToIso(a) ?? a) === (localToIso(b) ?? b);
  if (isCode(f)) return a.trim().toUpperCase() === b.trim().toUpperCase();
  if (f === "receiverEmail") return a.trim().toLowerCase() === b.trim().toLowerCase();
  if (f === "declaredValueUsd" && a && b) return Number(a.replace(",", ".")) === Number(b.replace(",", "."));
  return a.trim() === b.trim();
}

/**
 * Lưới Excel → danh sách thay đổi đã kiểm tra.
 * find(customerCode | null, billCode) trả các đơn khớp (đã lọc theo phạm vi người dùng).
 */
export function planExcelEdit(
  grid: Cell[][],
  opts: {
    role: Role;
    canEditLocked: boolean;
    find: (customerCode: string | null, billCode: string) => EditableOrder[];
    routeCodes?: Set<string>;
  },
): ExcelEditPreview {
  const empty: ExcelEditPreview = { rows: [], totalRows: 0, changed: 0, unchanged: 0, errors: 0, columns: [], ignoredColumns: [] };
  const headerAt = grid.findIndex((r) => (r ?? []).some((c) => KEY_ALIASES.bill.includes(norm(c))));
  if (headerAt < 0) return { ...empty, error: `Không tìm thấy cột “${EXCEL_KEY_BILL}” ở dòng tiêu đề.` };
  const header = grid[headerAt] ?? [];
  const allowed = new Set(ORDER_EDIT_FIELDS_BY_ROLE[opts.role]);
  let custIdx = -1;
  let billIdx = -1;
  const cols: { idx: number; field: OrderEditField }[] = [];
  const ignored: string[] = [];
  header.forEach((h, idx) => {
    const n = norm(h);
    if (!n) return;
    if (billIdx < 0 && KEY_ALIASES.bill.includes(n)) billIdx = idx;
    else if (custIdx < 0 && KEY_ALIASES.customer.includes(n)) custIdx = idx;
    else {
      const f = COL_BY_NAME.get(n);
      if (f && allowed.has(f) && !cols.some((c) => c.field === f)) cols.push({ idx, field: f });
      else ignored.push(String(h).trim() + (f && !allowed.has(f) ? " (vai trò không được sửa)" : ""));
    }
  });
  const columns = cols.map((c) => ORDER_EDIT_LABEL[c.field]);
  if (cols.length === 0) return { ...empty, ignoredColumns: ignored, error: "Không có cột nào được phép sửa — xem các cột trong file mẫu." };

  const body = grid.slice(headerAt + 1);
  if (body.length > MAX_EDIT_ROWS) return { ...empty, columns, ignoredColumns: ignored, error: `Tối đa ${MAX_EDIT_ROWS.toLocaleString("vi-VN")} dòng mỗi lần.` };
  const out: ExcelEditRow[] = [];
  const seen = new Map<number, number>(); // orderId → dòng đầu tiên
  let total = 0;
  let unchanged = 0;

  body.forEach((r, i) => {
    const row = headerAt + i + 2;
    const bill = cellText(r?.[billIdx]).toUpperCase();
    const cust = custIdx >= 0 ? cellText(r?.[custIdx]).toUpperCase() : "";
    const hasEdit = cols.some((c) => cellText(r?.[c.idx]) !== "");
    if (!bill && !hasEdit) return; // dòng trống
    total++;
    const base = { row, customerCode: cust, billCode: bill, changes: [] as ExcelEditChange[] };
    if (!bill) return void out.push({ ...base, error: `Thiếu ${EXCEL_KEY_BILL}.` });
    const found = opts.find(cust || null, bill);
    if (found.length === 0) return void out.push({ ...base, error: cust ? `Không tìm thấy vận đơn ${cust}|${bill}.` : `Không tìm thấy vận đơn ${bill}.` });
    if (found.length > 1) return void out.push({ ...base, error: `Mã ${bill} có ở nhiều khách (${found.map((o) => o.customerCode).join(", ")}) — thêm cột “${EXCEL_KEY_CUSTOMER}”.` });
    const o = found[0];
    const ok = { ...base, customerCode: o.customerCode, orderId: o.id };
    if (seen.has(o.id)) return void out.push({ ...ok, error: `Trùng với dòng ${seen.get(o.id)} — mỗi vận đơn chỉ 1 dòng.` });
    seen.set(o.id, row);

    const form: Record<string, string> = { id: String(o.id), rowVersion: String(o.rowVersion) };
    const changes: ExcelEditChange[] = [];
    for (const c of cols) {
      const raw = r?.[c.idx];
      const t = cellText(raw);
      if (t === "") continue; // ô trống = giữ nguyên
      const next = t === CLEAR_TOKEN ? "" : isDate(c.field) ? normalizeDateCell(raw) : t;
      const cur = currentOf(o, c.field);
      if (same(c.field, next, cur)) continue;
      form[c.field] = next;
      changes.push({ field: c.field, label: ORDER_EDIT_LABEL[c.field], from: cur, to: next });
    }
    if (changes.length === 0) return void unchanged++;
    const errs: string[] = [];
    if (o.priceLocked && !opts.canEditLocked) errs.push("Đơn đã khóa giá — chỉ Admin hoặc Kế toán được sửa.");
    if (opts.routeCodes) {
      for (const f of ["routeCode", "assignedRouteCode"] as const) {
        const v = form[f]?.trim().toUpperCase();
        if (v && !opts.routeCodes.has(v)) errs.push(`${ORDER_EDIT_LABEL[f]} “${v}” không có trong danh mục tuyến.`);
      }
    }
    if (form.routeCode === "") errs.push("Không được xóa trống tuyến vận chuyển.");
    const parsed = parseOrderEdit(form, opts.role);
    if (!parsed.ok) errs.push(parsed.fieldErrors ? Object.entries(parsed.fieldErrors).map(([k, v]) => `${ORDER_EDIT_LABEL[k as OrderEditField] ?? k}: ${v}`).join("; ") : parsed.error);
    out.push(errs.length || !parsed.ok ? { ...ok, changes, error: errs.join(" ") } : { ...ok, changes, plan: parsed.plan });
  });
  const errors = out.filter((x) => x.error).length;
  return { rows: out, totalRows: total, changed: out.length - errors, unchanged, errors, columns, ignoredColumns: ignored };
}

/** Mã vận đơn trong file (TRIM + chữ hoa) — để tra đơn 1 lần trước khi gọi planExcelEdit */
export function excelEditBillCodes(grid: Cell[][]): string[] {
  const headerAt = grid.findIndex((r) => (r ?? []).some((c) => KEY_ALIASES.bill.includes(norm(c))));
  if (headerAt < 0) return [];
  const idx = (grid[headerAt] ?? []).findIndex((c) => KEY_ALIASES.bill.includes(norm(c)));
  return [...new Set(grid.slice(headerAt + 1, headerAt + 1 + MAX_EDIT_ROWS).map((r) => cellText(r?.[idx]).toUpperCase()).filter(Boolean))];
}

/** Lưới file mẫu: tiêu đề (khóa + cột được sửa) + dòng điền sẵn giá trị hiện tại */
export function excelEditTemplateRows(orders: EditableOrder[], role: Role): string[][] {
  const cols = excelEditColumnsFor(role);
  return [
    [EXCEL_KEY_CUSTOMER, EXCEL_KEY_BILL, ...cols.map((c) => c.label)],
    ...orders.map((o) => [o.customerCode, o.billCode, ...cols.map((c) => currentOf(o, c.field))]),
  ];
}

export const EXCEL_EDIT_GUIDE = [
  "Cách dùng file sửa hàng loạt:",
  `1. Giữ 2 cột khóa “${EXCEL_KEY_CUSTOMER}” và “${EXCEL_KEY_BILL}” (có thể chỉ có ${EXCEL_KEY_BILL} nếu mã không trùng giữa các khách).`,
  "2. Sửa / điền thông tin ở các cột còn lại. Có thể xóa bớt cột không cần sửa; thứ tự cột tùy ý.",
  "3. Ô TRỐNG = GIỮ NGUYÊN giá trị hiện tại. Muốn xóa trống một trường, nhập dấu - (gạch ngang).",
  "4. Ngày giờ: 25/11/2026 10:30 hoặc 2026-11-25 10:30 (giờ Việt Nam). Trạng thái: Phát sinh, Đã nhận kho, Đã xuất hàng, Đã giao hàng, Hoàn.",
  "5. Tải file lên → xem trước các thay đổi (cũ → mới) và lỗi → bấm Áp dụng. Đơn chưa khóa giá đổi tuyến/điểm đến/ngày gửi sẽ tự tính lại giá.",
];

/** Ghi file mẫu: sheet "Sửa vận đơn" (cột chữ để giữ nguyên mã tracking dài) + sheet "Hướng dẫn" */
export function fillExcelEditWorkbook(wb: ExcelJS.Workbook, grid: string[][]): void {
  const ws = wb.addWorksheet("Sửa vận đơn", { views: [{ state: "frozen", ySplit: 1, xSplit: 2 }] });
  const header = grid[0] ?? [];
  ws.columns = header.map((h, i) => ({ header: h, width: i < 2 ? 14 : Math.max(14, h.length + 4), style: { numFmt: "@" } }));
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.alignment = { vertical: "middle", wrapText: true };
  head.height = 30;
  header.forEach((_, i) => {
    head.getCell(i + 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: i < 2 ? "FF475569" : "FF1E3A8A" } };
  });
  for (const r of grid.slice(1)) ws.addRow(r);
  if (grid.length > 1) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: grid.length, column: header.length } };
  const guide = wb.addWorksheet("Hướng dẫn");
  guide.getColumn(1).width = 120;
  EXCEL_EDIT_GUIDE.forEach((t, i) => {
    const c = guide.getCell(i + 1, 1);
    c.value = t;
    if (i === 0) c.font = { bold: true, size: 13 };
  });
}
