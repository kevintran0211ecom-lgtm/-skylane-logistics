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

const addDays = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

/**
 * Áp % cho tuyến trong khoảng [from, to] (to = null: không thời hạn) — "ghi đè" khoảng đó:
 * các mốc cũ giao nhau được cắt ngắn / tách đôi, các mốc khác giữ nguyên. Dùng cho cả thêm mốc mới và sửa % mốc cũ.
 * Trả về danh sách mới (đã sắp theo tuyến, ngày bắt đầu) hoặc lỗi.
 */
export function applyMarkupRange(
  markups: CapitalMarkup[],
  routeCode: string,
  from: string,
  to: string | null,
  pct: number,
): { ok: true; markups: CapitalMarkup[] } | { ok: false; error: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return { ok: false, error: "Chọn ngày bắt đầu." };
  if (to && !/^\d{4}-\d{2}-\d{2}$/.test(to)) return { ok: false, error: "Ngày kết thúc không hợp lệ." };
  if (to && to < from) return { ok: false, error: "Ngày kết thúc phải sau ngày bắt đầu." };
  const END = "9999-12-31";
  const out: CapitalMarkup[] = [];
  for (const m of markups) {
    const mEnd = m.effectiveTo ?? END;
    if (m.routeCode !== routeCode || mEnd < from || m.effectiveFrom > (to ?? END)) {
      out.push(m); // không giao nhau
      continue;
    }
    if (m.effectiveFrom < from) out.push({ ...m, effectiveTo: addDays(from, -1) }); // phần trước khoảng mới
    if (to && mEnd > to) out.push({ ...m, effectiveFrom: addDays(to, 1) }); // phần sau khoảng mới
  }
  out.push({ routeCode, pct: String(pct), effectiveFrom: from, effectiveTo: to });
  out.sort((a, b) => a.routeCode.localeCompare(b.routeCode) || a.effectiveFrom.localeCompare(b.effectiveFrom));
  return { ok: true, markups: out };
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
