import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db, type Tx } from "@/lib/db";
import { capitalMarkups } from "@/drizzle/schema";
import { applyMarkupRange, type CapitalMarkup } from "./capital";

/**
 * GIÁ VỐN — lưu % nâng theo tuyến giá gốc (capital_markups). Giá vốn từng đơn do trigger DB tự tính
 * (migration 015); sau khi đổi % gọi recompute_capital() để tính lại các đơn CHƯA khóa, không sửa tay.
 */
export interface MarkupRow extends CapitalMarkup {
  id: number;
}

export async function listMarkups(): Promise<MarkupRow[]> {
  const rows = await db.select().from(capitalMarkups).orderBy(asc(capitalMarkups.routeCode), asc(capitalMarkups.effectiveFrom));
  return rows.map((r) => ({ id: r.id, routeCode: r.routeCode, pct: r.pct, effectiveFrom: r.effectiveFrom, effectiveTo: r.effectiveTo }));
}

/** Ghi lại toàn bộ mốc của 1 tuyến rồi tính lại giá vốn đơn chưa khóa của tuyến đó. Trả về số đơn đổi giá vốn. */
async function replaceRoute(tx: Tx, routeCode: string, list: CapitalMarkup[]): Promise<number> {
  await tx.delete(capitalMarkups).where(eq(capitalMarkups.routeCode, routeCode));
  const mine = list.filter((m) => m.routeCode === routeCode);
  if (mine.length) {
    await tx.insert(capitalMarkups).values(mine.map((m) => ({ routeCode, pct: String(m.pct), effectiveFrom: m.effectiveFrom, effectiveTo: m.effectiveTo })));
  }
  const r = await tx.execute<{ n: number }>(sql`select recompute_capital(array[${routeCode}]::text[]) as n`);
  return Number(r[0]?.n ?? 0);
}

const routeMarkups = async (tx: Tx, routeCode: string): Promise<CapitalMarkup[]> =>
  (await tx.select().from(capitalMarkups).where(eq(capitalMarkups.routeCode, routeCode)).for("update")).map((r) => ({
    routeCode: r.routeCode,
    pct: r.pct,
    effectiveFrom: r.effectiveFrom,
    effectiveTo: r.effectiveTo,
  }));

/** Áp % cho tuyến trong khoảng [from, to] — dùng cho cả thêm mốc mới và sửa % mốc cũ */
export async function applyMarkup(routeCode: string, from: string, to: string | null, pct: number) {
  return db.transaction(async (tx) => {
    const res = applyMarkupRange(await routeMarkups(tx, routeCode), routeCode, from, to, pct);
    if (!res.ok) return res;
    return { ok: true as const, changed: await replaceRoute(tx, routeCode, res.markups) };
  });
}

/** Xóa 1 mốc — khoảng đó về 0% */
export async function deleteMarkup(id: number) {
  return db.transaction(async (tx) => {
    const [row] = await tx.delete(capitalMarkups).where(eq(capitalMarkups.id, id)).returning({ routeCode: capitalMarkups.routeCode });
    if (!row) return { ok: false as const, error: "Không tìm thấy mốc." };
    const r = await tx.execute<{ n: number }>(sql`select recompute_capital(array[${row.routeCode}]::text[]) as n`);
    return { ok: true as const, routeCode: row.routeCode, changed: Number(r[0]?.n ?? 0) };
  });
}
