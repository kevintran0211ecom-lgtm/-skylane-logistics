/**
 * Tạo bảng kê — tra nhiều mã vận đơn / tracking (module thuần, có unit test; giống bản chạy thử).
 * Mỗi mã được xếp vào 1 nhóm:
 *   ok      — đơn chưa lên bảng kê (của khách đang chọn, hoặc bất kỳ khách khi "Tất cả khách hàng")
 *   other   — đơn chưa lên bảng kê nhưng thuộc khách khác khách đang chọn
 *   billed  — đơn đã lên bảng kê (kèm số bảng kê nếu có)
 *   missing — không tìm thấy (trong phạm vi được xem)
 */
export interface LookupOrder {
  id: number;
  billCode: string;
  trackingNumber: string | null;
  customerCode: string;
  debtStatus: string;
  statementNo: string | null;
}
export interface LookupResult {
  okIds: number[];
  ok: string[];
  other: { code: string; customerCode: string }[];
  billed: { code: string; statementNo: string | null; debtStatus: string }[];
  missing: string[];
}

export function classifyLookup(codes: string[], found: LookupOrder[], customerCode: string | null): LookupResult {
  const res: LookupResult = { okIds: [], ok: [], other: [], billed: [], missing: [] };
  const norm = (v: string | null) => (v ?? "").trim().toUpperCase();
  for (const c of codes) {
    const o = found.find((x) => norm(x.billCode) === c) ?? found.find((x) => norm(x.trackingNumber) === c);
    if (!o) res.missing.push(c);
    else if (o.debtStatus !== "Chưa thanh toán" || o.statementNo) res.billed.push({ code: c, statementNo: o.statementNo, debtStatus: o.debtStatus });
    else if (customerCode && o.customerCode !== customerCode) res.other.push({ code: c, customerCode: o.customerCode });
    else if (!res.okIds.includes(o.id)) (res.okIds.push(o.id), res.ok.push(c));
  }
  return res;
}

/** Các mã thuộc đúng 1 khách khác → gợi ý nút "Chuyển sang <khách>" */
export const singleOtherCustomer = (r: LookupResult) => {
  const set = [...new Set(r.other.map((x) => x.customerCode))];
  return set.length === 1 ? set[0] : null;
};
