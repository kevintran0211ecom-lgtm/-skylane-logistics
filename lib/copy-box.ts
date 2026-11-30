/**
 * Hộp công cụ sao chép thống nhất (Vận đơn nội bộ, Tạo bảng kê, Đơn hàng dự báo, Cổng khách hàng):
 *  1) Sao chép <cột đang trỏ> dòng này
 *  2) Sao chép <cột đang trỏ> các dòng đã chọn (mỗi dòng 1 giá trị)
 *  3) Sao chép mã đơn & tracking các dòng đã chọn (2 cột, tab — dán thẳng Excel)
 *  4) Bỏ chọn tất cả
 * Logic thuần (không phụ thuộc giao diện) để test và dùng chung.
 */

export interface CopyColumn<T> {
  label: string;
  get: (row: T) => unknown;
}
export type CopyColumns<T> = Record<string, CopyColumn<T>>;

/** Giá trị ô → chuỗi sao chép (rỗng cho null / undefined / "–") */
export const cpVal = (v: unknown): string => (v === null || v === undefined || v === "–" ? "" : String(v).replace(/[\t\r\n]+/g, " ").trim());

/** "Mã vận đơn" → "mã vận đơn"; giữ nguyên từ viết tắt như "Mã KH" → "mã KH" */
export const lowerLabel = (t: string) =>
  t
    .split(" ")
    .map((w) => (w.length > 1 && /[A-Z]/.test(w[1]) && w[1] === w[1].toUpperCase() ? w : w.toLowerCase()))
    .join(" ");

/** Cột đang trỏ (không có trong danh sách → "bill") */
export const resolveColumn = <T>(cols: CopyColumns<T>, col: string | null | undefined) => (col && cols[col] ? col : "bill");

export const copyRowValue = <T>(cols: CopyColumns<T>, col: string, row: T) => cpVal(cols[resolveColumn(cols, col)].get(row));

export const copySelectedValues = <T>(cols: CopyColumns<T>, col: string, rows: T[]) => rows.map((r) => copyRowValue(cols, col, r)).join("\n");

export const copyBillAndTracking = <T>(rows: T[], bill: (r: T) => unknown, tracking: (r: T) => unknown) =>
  rows.map((r) => `${cpVal(bill(r))}\t${cpVal(tracking(r))}`).join("\n");
