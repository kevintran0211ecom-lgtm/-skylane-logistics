/** Số dòng mỗi trang (giống bản chạy thử): chọn 50 / 100 / 300 / 500 qua ?size= */
export const PAGE_SIZES = [50, 100, 300, 500] as const;

export function parsePageSize(v: string | string[] | undefined, fallback: number): number {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return (PAGE_SIZES as readonly number[]).includes(n) ? n : fallback;
}

/** Ô nhập số trang → số trang hợp lệ trong [1, pageCount] (null nếu nhập không phải số) */
export function clampPage(raw: string, pageCount: number): number | null {
  const n = Math.floor(Number(raw));
  if (!raw.trim() || !Number.isFinite(n)) return null;
  return Math.min(Math.max(1, n), Math.max(1, pageCount));
}
