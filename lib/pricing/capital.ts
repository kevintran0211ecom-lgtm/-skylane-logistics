/**
 * GIÁ VỐN & LỢI NHUẬN KINH DOANH (module thuần — dùng chung server và bản chạy thử, có unit test).
 *
 *  Giá gốc   : số tiền thực trả nhà cung cấp (tuyến chỉ định, cân xuất) — chỉ Admin / Kế toán thấy.
 *  Giá vốn   : Giá gốc × (1 + % nâng của tuyến giá gốc), làm tròn LÊN tới 1.000đ — Sale thấy.
 *              % theo tuyến, có ngày hiệu lực (áp % có hiệu lực tại ngày tính giá của đơn).
 *              Admin / Kế toán sửa tay được giá vốn từng đơn. Chốt cùng khóa giá (đơn đã khóa giữ nguyên).
 *  LN kinh doanh = Giá bán − Giá vốn (hiển thị cho Sale, tính hoa hồng).
 *  LN công ty    = Giá bán − Giá gốc (Admin / Kế toán).
 *
 *  Báo cáo LN kinh doanh: chỉ đơn ĐÃ THANH TOÁN ĐỦ, kỳ theo THÁNG thanh toán đủ; đơn lỗ trừ vào tổng.
 */

export interface CapitalMarkup {
  routeCode: string;
  /** % nâng, vd "10" = +10% */
  pct: string | number;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo: string | null;
}

export const CAPITAL_ROUND = 1000;

/** % nâng của tuyến giá gốc có hiệu lực tại ngày (không có → null = chưa cấu hình) */
export function markupFor(markups: CapitalMarkup[], routeCode: string, date: string): number | null {
  const m = markups
    .filter((x) => x.routeCode === routeCode && x.effectiveFrom <= date && (!x.effectiveTo || x.effectiveTo >= date))
    .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : -1))[0];
  return m ? Number(m.pct) : null;
}

/** Giá vốn = giá gốc × (1 + %), làm tròn lên 1.000đ; giá gốc trống → null; chưa cấu hình % → coi như 0% */
export function capitalFromCost(cost: string | number | null | undefined, pct: number | null): number | null {
  if (cost === null || cost === undefined || cost === "" || !Number.isFinite(Number(cost))) return null;
  const raw = Number(cost) * (1 + (pct ?? 0) / 100);
  return Math.ceil(Math.round(raw * 100) / 100 / CAPITAL_ROUND) * CAPITAL_ROUND;
}

/** LN kinh doanh = giá bán − giá vốn (thiếu số → null) */
export function businessProfit(sell: string | number | null | undefined, capital: string | number | null | undefined): number | null {
  if (sell === null || sell === undefined || sell === "" || capital === null || capital === undefined || capital === "") return null;
  return Number(sell) - Number(capital);
}

/** Kiểm tra % nhập: -100 < % ≤ 1000, tối đa 2 số lẻ */
export function parseMarkupPct(raw: string): number | null {
  const s = String(raw ?? "").trim().replace(",", ".").replace(/%$/, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > -100 && n <= 1000 ? n : null;
}

/** Thêm % mới cho tuyến từ ngày `from`: chốt ngày kết thúc mức đang mở (from − 1 ngày). Lỗi nếu from ≤ ngày bắt đầu mức đang mở. */
export function planMarkup(markups: CapitalMarkup[], routeCode: string, from: string): { ok: true; closeIndex: number | null; closeTo: string | null } | { ok: false; error: string } {
  const idx = markups.findIndex((m) => m.routeCode === routeCode && !m.effectiveTo);
  if (idx < 0) return { ok: true, closeIndex: null, closeTo: null };
  const open = markups[idx];
  if (from <= open.effectiveFrom) return { ok: false, error: `Ngày hiệu lực phải sau ${open.effectiveFrom} (mức % đang áp dụng).` };
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return { ok: true, closeIndex: idx, closeTo: d.toISOString().slice(0, 10) };
}

export interface ProfitOrder {
  saleId: string | null;
  saleName: string;
  paidAt: string | null; // ngày thanh toán đủ (YYYY-MM-DD) — null = chưa thanh toán đủ
  sell: number;
  capital: number | null;
  /** Cân tính phí (kg) */
  billed?: number;
}
export interface SaleProfitRow {
  saleId: string | null;
  saleName: string;
  orders: number;
  billedWeight: number;
  sell: number;
  capital: number;
  profit: number;
  lossOrders: number;
  missingCapital: number;
}

/** Báo cáo LN kinh doanh theo Sale cho tháng `month` (YYYY-MM): đơn đã thanh toán đủ trong tháng; đơn lỗ trừ vào tổng */
export function saleProfitReport(list: ProfitOrder[], month: string): { rows: SaleProfitRow[]; total: Omit<SaleProfitRow, "saleId" | "saleName"> } {
  const m = new Map<string, SaleProfitRow>();
  for (const o of list) {
    if (!o.paidAt || o.paidAt.slice(0, 7) !== month) continue;
    const k = o.saleId ?? "-";
    const r = m.get(k) ?? { saleId: o.saleId, saleName: o.saleName || "Chưa gán Sale", orders: 0, billedWeight: 0, sell: 0, capital: 0, profit: 0, lossOrders: 0, missingCapital: 0 };
    r.orders++;
    r.billedWeight = Math.round((r.billedWeight + (o.billed ?? 0)) * 1000) / 1000;
    r.sell += o.sell;
    if (o.capital === null) r.missingCapital++;
    const cap = o.capital ?? 0;
    r.capital += cap;
    const p = o.sell - cap;
    r.profit += p;
    if (p < 0) r.lossOrders++;
    m.set(k, r);
  }
  const rows = [...m.values()].sort((a, b) => b.profit - a.profit);
  const total = rows.reduce(
    (t, r) => ({ orders: t.orders + r.orders, billedWeight: Math.round((t.billedWeight + r.billedWeight) * 1000) / 1000, sell: t.sell + r.sell, capital: t.capital + r.capital, profit: t.profit + r.profit, lossOrders: t.lossOrders + r.lossOrders, missingCapital: t.missingCapital + r.missingCapital }),
    { orders: 0, billedWeight: 0, sell: 0, capital: 0, profit: 0, lossOrders: 0, missingCapital: 0 },
  );
  return { rows, total };
}
