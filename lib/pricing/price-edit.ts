/**
 * SỬA GIÁ TRONG 1 PHIÊN BẢN BẢNG GIÁ (module thuần — dùng chung server và bản chạy thử, có unit test).
 *
 *  - Chỉ sửa đơn giá các ô (giá trọn mốc ma trận, đơn giá/kg); không đổi vùng, mốc cân, ngày hiệu lực.
 *  - Lưu xong: tính lại giá các đơn CHƯA KHÓA GIÁ có ngày tính giá nằm trong hiệu lực của phiên bản.
 *    Đơn đã khóa giá (đã lên bảng kê) giữ nguyên cân & tiền đã chốt.
 *  - Muốn giá mới chỉ áp từ một ngày về sau (không đụng đơn cũ chưa khóa) → Import phiên bản mới theo ngày hiệu lực.
 */

export interface PriceCell {
  key: string; // "m:<id>" ma trận · "k:<id>" theo kg (bản chạy thử dùng chỉ số)
  label: string; // vd "Z1 · ≤ 0,5 kg"
  current: string | number;
}
export interface PriceChange {
  key: string;
  label: string;
  from: number;
  to: number;
}

/** "1.234.000" | "1234000" | "1,234,000" | "12.5" (USD) → số; không hợp lệ → null */
export function parsePriceInput(raw: string, currency: "VND" | "USD" = "VND"): number | null {
  const s = String(raw ?? "").trim().replace(/\s|₫|đ|vnd|usd|\$/gi, "");
  if (!s) return null;
  let n: number;
  if (currency === "VND") {
    if (!/^\d{1,3}([.,]\d{3})*$|^\d+$/.test(s)) return null;
    n = Number(s.replace(/[.,]/g, ""));
  } else {
    const t = s.includes(",") && !s.includes(".") ? s.replace(",", ".") : s.replace(/,/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    n = Number(t);
  }
  return Number.isFinite(n) && n >= 0 && n < 1e12 ? n : null;
}

/** So sánh giá trị nhập với hiện tại → danh sách ô thay đổi + lỗi theo ô */
export function planPriceEdits(
  cells: PriceCell[],
  values: Record<string, string>,
  currency: "VND" | "USD" = "VND",
): { changes: PriceChange[]; errors: Record<string, string> } {
  const changes: PriceChange[] = [];
  const errors: Record<string, string> = {};
  for (const c of cells) {
    if (!(c.key in values)) continue;
    const raw = values[c.key];
    const to = parsePriceInput(raw, currency);
    if (to === null) {
      errors[c.key] = String(raw ?? "").trim() ? "Giá không hợp lệ" : "Không được để trống";
      continue;
    }
    if (currency === "VND" && !Number.isInteger(to)) {
      errors[c.key] = "VND phải là số nguyên";
      continue;
    }
    const from = Number(c.current);
    if (to !== from) changes.push({ key: c.key, label: c.label, from, to });
  }
  return { changes, errors };
}

/** Phiên bản có hiệu lực giao với khoảng [from, to] (YYYY-MM-DD; bỏ trống = không giới hạn) — lọc thời gian Kho bảng giá */
export function versionInRange(v: { effectiveFrom: string; effectiveTo: string | null }, from?: string, to?: string): boolean {
  if (to && v.effectiveFrom > to) return false;
  if (from && v.effectiveTo && v.effectiveTo < from) return false;
  return true;
}

/** Ngày tính giá của đơn có thuộc hiệu lực phiên bản không */
export const dateInVersion = (d: string, v: { effectiveFrom: string; effectiveTo: string | null }) => d >= v.effectiveFrom && (!v.effectiveTo || d <= v.effectiveTo);
