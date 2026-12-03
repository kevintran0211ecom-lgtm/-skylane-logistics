import "server-only";
import { and, asc, eq, ilike, isNotNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { appUsers, customerAccounts, customers, priceGroups, routes, suppliers } from "@/drizzle/schema";

/** Mục Khách hàng (gộp Cổng khách hàng): kèm tài khoản cổng (tối đa 1/khách); Sale chỉ thấy khách mình */
export async function listCustomers({ q, page, pageSize, saleUserId }: { q?: string; page: number; pageSize: number; saleUserId?: string | null }) {
  const term = q?.trim();
  const where = and(
    term ? or(ilike(customers.customerCode, `%${term}%`), ilike(customers.name, `%${term}%`)) : undefined,
    saleUserId ? eq(customers.saleUserId, saleUserId) : undefined,
  );
  const [rows, [{ count }]] = await Promise.all([
    db
      .select({
        customerCode: customers.customerCode,
        name: customers.name,
        phone: customers.phone,
        email: customers.email,
        address: customers.address,
        saleUserId: customers.saleUserId,
        saleName: appUsers.fullName,
        priceGroupCode: customers.priceGroupCode,
        priceAdjustPct: customers.priceAdjustPct,
        currency: customers.currency,
        syncSourceType: customers.syncSourceType,
        syncEnabled: customers.syncEnabled,
        syncConfig: customers.syncConfig,
        isActive: customers.isActive,
        inactiveReason: customers.inactiveReason,
        inactiveAt: customers.inactiveAt,
        note: customers.note,
        accountId: customerAccounts.id,
        accountEmail: customerAccounts.email,
        accountActive: customerAccounts.isActive,
        accountMustChange: customerAccounts.mustChangePassword,
        accountLastLogin: customerAccounts.lastLoginAt,
      })
      .from(customers)
      .leftJoin(appUsers, eq(appUsers.id, customers.saleUserId))
      .leftJoin(customerAccounts, eq(customerAccounts.customerCode, customers.customerCode))
      .where(where)
      .orderBy(asc(customers.customerCode))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ count: sql<number>`count(*)::int` }).from(customers).where(where),
  ]);
  return { rows, total: count };
}
export type CustomerRow = Awaited<ReturnType<typeof listCustomers>>["rows"][number];

export async function listRoutes() {
  return db
    .select({
      routeCode: routes.routeCode,
      name: routes.name,
      customerName: routes.customerName,
      supplierCode: routes.supplierCode,
      supplierName: suppliers.name,
      serviceType: routes.serviceType,
      weightCalcMode: routes.weightCalcMode,
      dimDivisor: routes.dimDivisor,
      isActive: routes.isActive,
      inactiveReason: routes.inactiveReason,
      inactiveAt: routes.inactiveAt,
      note: routes.note,
    })
    .from(routes)
    .leftJoin(suppliers, eq(suppliers.supplierCode, routes.supplierCode))
    .orderBy(asc(routes.routeCode));
}
export type RouteRow = Awaited<ReturnType<typeof listRoutes>>[number];

export const listSuppliers = () =>
  db.select({ code: suppliers.supplierCode, name: suppliers.name }).from(suppliers).orderBy(asc(suppliers.supplierCode));

export const listPriceGroups = () =>
  db
    .select({ code: priceGroups.code, name: priceGroups.name, adjustPct: priceGroups.adjustPct })
    .from(priceGroups)
    .where(eq(priceGroups.isActive, true))
    .orderBy(asc(priceGroups.code));

/** Trang Nhóm giá: % so với giá chung, số khách, số tuyến có bảng giá riêng đang áp dụng */
export const listPriceGroupsDetail = () =>
  db
    .select({
      code: priceGroups.code,
      name: priceGroups.name,
      adjustPct: priceGroups.adjustPct,
      isActive: priceGroups.isActive,
      inactiveReason: priceGroups.inactiveReason,
      inactiveAt: priceGroups.inactiveAt,
      note: priceGroups.note,
      customerCount: sql<number>`(select count(*)::int from customers c where c.price_group_code = "price_groups"."code")`,
      ownRoutes: sql<string[]>`coalesce((select array_agg(distinct v.route_code order by v.route_code) from pricing_versions v
        where v.price_group_code = "price_groups"."code" and v.price_kind = 'SELL' and v.status = 'ACTIVE'
          and (v.effective_to is null or v.effective_to >= (now() at time zone 'Asia/Saigon')::date)), '{}')`,
    })
    .from(priceGroups)
    .orderBy(asc(priceGroups.code));
export type PriceGroupRow = Awaited<ReturnType<typeof listPriceGroupsDetail>>[number];

export const listSaleUsers = () =>
  db
    .select({ id: appUsers.id, fullName: appUsers.fullName })
    .from(appUsers)
    .where(and(eq(appUsers.isActive, true), eq(appUsers.role, "SALE")))
    .orderBy(asc(appUsers.fullName));

export const listCustomerOptions = (saleUserId?: string | null) =>
  db
    .select({ code: customers.customerCode, name: customers.name })
    .from(customers)
    .where(and(eq(customers.isActive, true), saleUserId ? eq(customers.saleUserId, saleUserId) : undefined))
    .orderBy(asc(customers.customerCode));

/** Ghi chú tuyến (nội bộ) theo mã tuyến — hiện khi bấm tên tuyến ở các trang tra giá */
export async function getRouteNotes(): Promise<Record<string, string>> {
  const rows = await db.select({ code: routes.routeCode, note: routes.note }).from(routes).where(isNotNull(routes.note));
  return Object.fromEntries(rows.filter((r) => r.note?.trim()).map((r) => [r.code, r.note!.trim()]));
}
