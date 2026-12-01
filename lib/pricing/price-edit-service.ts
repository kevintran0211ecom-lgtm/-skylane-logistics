import "server-only";
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db, type Tx } from "@/lib/db";
import { customers, orders, pricingMatrixTiers, pricingPerKgTiers, pricingVersions, pricingZones } from "@/drizzle/schema";
import { repriceOrders, type RepriceReport } from "@/lib/orders/reprice";
import { formatKg } from "@/lib/labels";
import { planPriceEdits, type PriceCell, type PriceChange } from "./price-edit";

export class PriceEditError extends Error {}

type VersionScope = {
  routeCode: string;
  priceKind: "COST" | "SELL";
  customerCode: string | null;
  priceGroupCode: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
};

/** Đơn có thể dùng phiên bản này: đúng tuyến (giá gốc theo tuyến chỉ định), đúng phạm vi, ngày tính giá trong hiệu lực */
function ordersOfVersion(v: VersionScope): SQL {
  const route =
    v.priceKind === "COST"
      ? sql`coalesce(${orders.assignedRouteCode}, ${orders.routeCode}) = ${v.routeCode}`
      : sql`${orders.routeCode} = ${v.routeCode}`;
  const scope =
    v.priceKind === "SELL" && v.customerCode
      ? sql`${orders.customerCode} = ${v.customerCode}`
      : v.priceKind === "SELL" && v.priceGroupCode
        ? sql`${orders.customerCode} in (select ${customers.customerCode} from ${customers} where ${customers.priceGroupCode} = ${v.priceGroupCode})`
        : undefined;
  return and(
    route,
    scope,
    sql`${orders.pricingDate} >= ${v.effectiveFrom}`,
    v.effectiveTo ? sql`${orders.pricingDate} <= ${v.effectiveTo}` : undefined,
  )!;
}

/** Số đơn sẽ được tính lại (chưa khóa) và giữ nguyên (đã khóa giá) nếu sửa giá phiên bản */
export async function versionImpact(v: VersionScope, tx: Tx | typeof db = db): Promise<{ unlocked: number; locked: number }> {
  const [r] = await tx
    .select({
      unlocked: sql<number>`count(*) filter (where not ${orders.priceLocked})::int`,
      locked: sql<number>`count(*) filter (where ${orders.priceLocked})::int`,
    })
    .from(orders)
    .where(ordersOfVersion(v));
  return r ?? { unlocked: 0, locked: 0 };
}

/**
 * Sửa đơn giá các ô của 1 phiên bản (1 transaction): cập nhật ô, rồi tính lại giá các đơn CHƯA KHÓA thuộc phiên bản.
 * Đơn đã khóa giá giữ nguyên (repriceOrders cũng bỏ qua đơn khóa — chốt 2 lớp).
 * values: { "m:<tierId>": "250.000", "k:<tierId>": "95.000" }
 */
export async function updateVersionPrices(
  versionId: number,
  values: Record<string, string>,
): Promise<{ changes: PriceChange[]; report: RepriceReport; locked: number }> {
  return db.transaction(async (tx) => {
    const [v] = await tx
      .select({
        routeCode: pricingVersions.routeCode,
        priceKind: pricingVersions.priceKind,
        customerCode: pricingVersions.customerCode,
        priceGroupCode: pricingVersions.priceGroupCode,
        effectiveFrom: pricingVersions.effectiveFrom,
        effectiveTo: pricingVersions.effectiveTo,
        status: pricingVersions.status,
        currency: pricingVersions.currency,
      })
      .from(pricingVersions)
      .where(eq(pricingVersions.id, versionId))
      .for("update");
    if (!v) throw new PriceEditError("Không tìm thấy bảng giá.");
    if (v.status === "ARCHIVED") throw new PriceEditError("Bảng giá đã hủy — khôi phục trước khi sửa giá.");

    const zones = await tx.select({ id: pricingZones.id, code: pricingZones.zoneCode }).from(pricingZones).where(eq(pricingZones.versionId, versionId));
    const zoneCode = new Map(zones.map((z) => [z.id, z.code]));
    const zoneIds = zones.map((z) => z.id);
    const [matrix, perKg] = zoneIds.length
      ? await Promise.all([
          tx.select({ id: pricingMatrixTiers.id, zoneId: pricingMatrixTiers.zoneId, weightMax: pricingMatrixTiers.weightMax, price: pricingMatrixTiers.price }).from(pricingMatrixTiers).where(inArray(pricingMatrixTiers.zoneId, zoneIds)),
          tx
            .select({ id: pricingPerKgTiers.id, zoneId: pricingPerKgTiers.zoneId, weightMin: pricingPerKgTiers.weightMin, weightMax: pricingPerKgTiers.weightMax, unitPrice: pricingPerKgTiers.unitPrice })
            .from(pricingPerKgTiers)
            .where(inArray(pricingPerKgTiers.zoneId, zoneIds)),
        ])
      : [[], []];
    const cells: PriceCell[] = [
      ...matrix.map((t) => ({ key: `m:${t.id}`, label: `${zoneCode.get(t.zoneId)} · ≤ ${formatKg(t.weightMax)} kg`, current: t.price })),
      ...perKg.map((t) => ({ key: `k:${t.id}`, label: `${zoneCode.get(t.zoneId)} · > ${formatKg(t.weightMin)}${t.weightMax ? `–${formatKg(t.weightMax)}` : ""} kg (/kg)`, current: t.unitPrice })),
    ];
    const unknown = Object.keys(values).filter((k) => !cells.some((c) => c.key === k));
    if (unknown.length) throw new PriceEditError("Dữ liệu ô giá không khớp phiên bản — tải lại trang rồi sửa lại.");
    const { changes, errors } = planPriceEdits(cells, values, v.currency === "USD" ? "USD" : "VND");
    const errs = Object.entries(errors);
    if (errs.length) throw new PriceEditError(`${errs.length} ô giá chưa hợp lệ: ${errs.slice(0, 3).map(([k, e]) => `${cells.find((c) => c.key === k)?.label} (${e})`).join("; ")}.`);
    if (changes.length === 0) throw new PriceEditError("Chưa có ô giá nào thay đổi.");

    for (const c of changes) {
      const id = Number(c.key.slice(2));
      if (c.key.startsWith("m:")) await tx.update(pricingMatrixTiers).set({ price: String(c.to) }).where(eq(pricingMatrixTiers.id, id));
      else await tx.update(pricingPerKgTiers).set({ unitPrice: String(c.to) }).where(eq(pricingPerKgTiers.id, id));
    }
    await tx.update(pricingVersions).set({ updatedAt: sql`now()` }).where(eq(pricingVersions.id, versionId));

    // Tính lại đơn chưa khóa thuộc phiên bản; đơn đã khóa giữ nguyên
    const scope = { ...v, priceKind: v.priceKind as "COST" | "SELL" };
    const ids = (await tx.select({ id: orders.id }).from(orders).where(and(ordersOfVersion(scope), eq(orders.priceLocked, false)))).map((r) => r.id);
    const { locked } = await versionImpact(scope, tx);
    const report = await repriceOrders(tx, ids);
    return { changes, report, locked };
  });
}
