import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { db, type Tx } from "@/lib/db";
import { customers, orders, statementItems, statements } from "@/drizzle/schema";
import { formatStatementNo, STATEMENT_PREFIX, statementName } from "./format";
import { repriceOrders, type RepriceReport } from "@/lib/orders/reprice";
import { searchMode } from "@/lib/search";

export class StatementError extends Error {}

const todaySaigon = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Saigon" }).format(new Date());

// =============================================================================
// Đơn chưa lên bảng kê
// =============================================================================
/**
 * customerCode: 1 khách · customerCodes: nhóm khách (phạm vi Sale) · allCustomers: tất cả.
 * Không truyền gì → rỗng (không bao giờ lộ đơn khách khác do thiếu tham số, vd. cổng khách hàng).
 */
export async function listUnbilledOrders(f: { customerCode?: string; customerCodes?: string[]; allCustomers?: boolean; from?: string; to?: string; ids?: number[] }) {
  if (!f.customerCode && !f.allCustomers && !f.customerCodes?.length) return [];
  if (f.ids && !f.ids.length) return [];
  return db
    .select({
      id: orders.id,
      customerCode: orders.customerCode,
      billCode: orders.billCode,
      trackingNumber: orders.trackingNumber,
      pricingDate: orders.pricingDate,
      status: orders.status,
      routeCode: orders.routeCode,
      destinationIso2: orders.destinationIso2,
      receiverName: orders.receiverName,
      packageCount: orders.packageCount,
      billedWeight: orders.billedWeight,
      sellAmount: orders.sellAmount,
      surchargeAmount: orders.surchargeAmount,
      totalAmount: orders.totalAmount,
      priceLocked: orders.priceLocked,
    })
    .from(orders)
    .where(
      and(
        f.customerCode ? eq(orders.customerCode, f.customerCode) : f.customerCodes ? inArray(orders.customerCode, f.customerCodes) : undefined,
        eq(orders.debtStatus, "Chưa thanh toán"),
        // Tra theo mã: bỏ qua khoảng ngày gửi
        f.ids ? inArray(orders.id, f.ids) : undefined,
        !f.ids && f.from ? gte(orders.pricingDate, f.from) : undefined,
        !f.ids && f.to ? lte(orders.pricingDate, f.to) : undefined,
        // chưa nằm trong bảng kê hiệu lực nào (phòng dữ liệu cũ)
        sql`not exists (select 1 from statement_items si where si.order_id = "orders"."id" and si.is_active)`,
      ),
    )
    .orderBy(asc(orders.customerCode), asc(orders.pricingDate), asc(orders.id))
    .limit(5000);
}
export type UnbilledOrder = Awaited<ReturnType<typeof listUnbilledOrders>>[number];

/** Tạo bảng kê — tra nhiều mã: đơn khớp mã vận đơn hoặc tracking (trong phạm vi khách được xem) + bảng kê hiệu lực đang chứa đơn */
export async function findOrdersByCodes(codes: string[], customerCodes?: string[]): Promise<import("./lookup").LookupOrder[]> {
  if (!codes.length || (customerCodes && !customerCodes.length)) return [];
  return db
    .select({
      id: orders.id,
      billCode: orders.billCode,
      trackingNumber: orders.trackingNumber,
      customerCode: orders.customerCode,
      debtStatus: orders.debtStatus,
      statementNo: sql<string | null>`(select s.statement_no from statement_items si join statements s on s.id = si.statement_id
        where si.order_id = "orders"."id" and si.is_active and s.status = 'ACTIVE' order by s.issued_at desc limit 1)`,
    })
    .from(orders)
    .where(
      and(
        or(inArray(sql`upper(btrim(${orders.billCode}))`, codes), inArray(sql`upper(btrim(${orders.trackingNumber}))`, codes)),
        customerCodes ? inArray(orders.customerCode, customerCodes) : undefined,
      ),
    )
    .limit(codes.length * 3);
}

// =============================================================================
// Tạo bảng kê — 1 transaction
// =============================================================================
type CreateInput = { customerCode: string; orderIds: number[]; periodFrom: string | null; periodTo: string | null; note: string | null };
type CreatedStatement = { id: number; statementNo: string; name: string; orderCount: number; total: string };

export async function createStatement(input: CreateInput): Promise<CreatedStatement> {
  return db.transaction((tx) => insertStatement(tx, input));
}

/**
 * Tạo bảng kê cho đơn của nhiều khách: mỗi khách 1 bảng kê, tất cả trong 1 transaction
 * (lỗi ở bất kỳ khách nào → không tạo bảng kê nào).
 */
export async function createStatementsByCustomer(input: Omit<CreateInput, "customerCode">): Promise<CreatedStatement[]> {
  const ids = [...new Set(input.orderIds)];
  if (ids.length === 0) throw new StatementError("Chưa chọn vận đơn nào.");
  return db.transaction(async (tx) => {
    const rows = await tx.select({ id: orders.id, customerCode: orders.customerCode }).from(orders).where(inArray(orders.id, ids));
    if (rows.length !== ids.length) throw new StatementError("Một số vận đơn không còn tồn tại — tải lại danh sách.");
    const groups = new Map<string, number[]>();
    for (const r of rows) groups.set(r.customerCode, [...(groups.get(r.customerCode) ?? []), r.id]);
    const out: CreatedStatement[] = [];
    for (const [customerCode, orderIds] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
      out.push(await insertStatement(tx, { ...input, customerCode, orderIds }));
    }
    return out;
  });
}

async function insertStatement(tx: Tx, input: CreateInput): Promise<CreatedStatement> {
  const ids = [...new Set(input.orderIds)];
  if (ids.length === 0) throw new StatementError("Chưa chọn vận đơn nào.");
  if (ids.length > 2000) throw new StatementError("Một bảng kê tối đa 2.000 vận đơn.");
  {
    const [customer] = await tx
      .select({ code: customers.customerCode, name: customers.name, currency: customers.currency })
      .from(customers)
      .where(eq(customers.customerCode, input.customerCode));
    if (!customer) throw new StatementError(`Không tìm thấy khách hàng ${input.customerCode}.`);

    // Khóa các đơn để không ai sửa/lên bảng kê khác cùng lúc
    const rows = await tx
      .select()
      .from(orders)
      .where(inArray(orders.id, ids))
      .orderBy(asc(orders.pricingDate), asc(orders.id))
      .for("update");
    if (rows.length !== ids.length) throw new StatementError("Một số vận đơn không còn tồn tại — tải lại danh sách.");
    const wrongCustomer = rows.filter((o) => o.customerCode !== customer.code);
    if (wrongCustomer.length) throw new StatementError(`Đơn ${wrongCustomer[0].billCode} không thuộc khách hàng ${customer.code}.`);
    const billed = rows.filter((o) => o.debtStatus !== "Chưa thanh toán");
    if (billed.length) {
      throw new StatementError(`Đơn ${billed.map((o) => o.billCode).slice(0, 5).join(", ")} đã lên bảng kê (${billed[0].debtStatus}).`);
    }

    // Cấp số trong ngày (atomic): SKLddMMyy + 4 số
    const day = todaySaigon();
    const counter = await tx.execute<{ last_no: number }>(sql`
      insert into doc_counters (prefix, day, last_no) values (${STATEMENT_PREFIX}, ${day}, 1)
      on conflict (prefix, day) do update set last_no = doc_counters.last_no + 1
      returning last_no`);
    const statementNo = formatStatementNo(day, Number(counter[0].last_no));
    const name = statementName(customer.name, customer.code, statementNo);

    const subtotal = await tx.execute<{ w: string; t: string }>(sql`
      select coalesce(sum(billed_weight), 0)::text as w, coalesce(sum(total_amount), 0)::text as t
      from orders where id in ${sql`(${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`}`);

    const [st] = await tx
      .insert(statements)
      .values({
        statementNo,
        name,
        customerCode: customer.code,
        periodFrom: input.periodFrom,
        periodTo: input.periodTo,
        currency: customer.currency,
        orderCount: rows.length,
        totalWeight: subtotal[0].w,
        subtotalAmount: subtotal[0].t,
        debtStatus: "xuất bảng kê",
        note: input.note,
      })
      .returning({ id: statements.id });

    // Snapshot chi tiết đơn tại thời điểm xuất bảng kê
    for (let i = 0; i < rows.length; i += 1000) {
      await tx.insert(statementItems).values(
        rows.slice(i, i + 1000).map((o, k) => ({
          statementId: st.id,
          orderId: o.id,
          lineNo: i + k + 1,
          orderKey: o.orderKey!,
          billCode: o.billCode,
          shippedDate: o.pricingDate,
          routeCode: o.routeCode,
          destinationIso2: o.destinationIso2,
          receiverName: o.receiverName,
          packageCount: o.packageCount,
          billedWeight: o.billedWeight,
          sellAmount: o.sellAmount,
          surchargeAmount: o.surchargeAmount,
          totalAmount: o.totalAmount!,
          snapshot: { trackingNumber: o.trackingNumber, note: o.note, createdAt: o.createdAt },
        })),
      );
    }

    // Chuyển công nợ + khóa cứng giá (trigger DB cũng tự khóa khi sang 'xuất bảng kê')
    await tx
      .update(orders)
      .set({ debtStatus: "xuất bảng kê", priceLocked: true, priceLockedAt: sql`coalesce(${orders.priceLockedAt}, now())` })
      .where(inArray(orders.id, ids));

    return { id: st.id, statementNo, name, orderCount: rows.length, total: subtotal[0].t };
  }
}

// =============================================================================
// Hủy bảng kê — 1 transaction
// =============================================================================
export async function cancelStatement(id: number, reason: string | null) {
  return db.transaction(async (tx) => {
    const [st] = await tx.select().from(statements).where(eq(statements.id, id)).for("update");
    if (!st) throw new StatementError("Không tìm thấy bảng kê.");
    if (st.status === "CANCELLED") throw new StatementError("Bảng kê đã hủy trước đó.");
    if (Number(st.paidAmount) > 0) {
      throw new StatementError("Bảng kê đã có phiếu thu phân bổ — hãy gỡ phân bổ thanh toán trước khi hủy.");
    }

    await tx
      .update(statements)
      .set({ status: "CANCELLED", cancelledAt: sql`now()`, cancelReason: reason })
      .where(eq(statements.id, id));
    const items = await tx
      .update(statementItems)
      .set({ isActive: false })
      .where(and(eq(statementItems.statementId, id), eq(statementItems.isActive, true)))
      .returning({ orderId: statementItems.orderId });

    // Đơn không còn thuộc bảng kê hiệu lực nào khác: công nợ về "Chưa thanh toán",
    // MỞ KHÓA GIÁ để sửa được và tính lại giá ngay (trừ trường đang ghi đè thủ công).
    const orderIds = items.map((i) => i.orderId);
    let restored = 0;
    let reprice: RepriceReport = { repriced: 0, locked: 0, failed: [] };
    if (orderIds.length) {
      const res = await tx
        .update(orders)
        .set({ debtStatus: "Chưa thanh toán", priceLocked: false, priceLockedAt: null })
        .where(
          and(
            inArray(orders.id, orderIds),
            sql`not exists (select 1 from statement_items si where si.order_id = "orders"."id" and si.is_active)`,
          ),
        )
        .returning({ id: orders.id });
      restored = res.length;
      reprice = await repriceOrders(tx, res.map((r) => r.id));
    }
    return { statementNo: st.statementNo, restored, total: orderIds.length, reprice };
  });
}

// =============================================================================
// Truy vấn
// =============================================================================
export const STATEMENT_SORT_KEYS = ["statementNo", "name", "customerCode", "issuedAt", "orderCount", "totalAmount", "paidAmount", "balanceAmount", "debtStatus", "status", "overdue"] as const;
export type StatementSortKey = (typeof STATEMENT_SORT_KEYS)[number];

/**
 * Tìm bảng kê: 1 mã → gần đúng theo mã/tên bảng kê hoặc mã vận đơn bên trong;
 * nhiều mã (mỗi dòng 1 mã) → khớp chính xác mã bảng kê HOẶC mã vận đơn có trong bảng kê.
 */
function statementSearch(q?: string) {
  const m = searchMode(q);
  if (m.kind === "none") return undefined;
  if (m.kind === "codes") {
    return or(
      inArray(statements.statementNo, m.codes),
      sql`exists (select 1 from ${statementItems} si where si.statement_id = "statements"."id" and si.bill_code in ${m.codes})`,
    );
  }
  const like = `%${m.term}%`;
  return or(
    ilike(statements.statementNo, like),
    ilike(statements.name, like),
    sql`exists (select 1 from ${statementItems} si where si.statement_id = "statements"."id" and si.bill_code ilike ${like})`,
  );
}

/** Lọc Công nợ (giống bản chạy thử): còn nợ, theo trạng thái công nợ, hoặc đã hủy */
export const STATEMENT_DEBT_FILTERS = ["OPEN", "xuất bảng kê", "Thanh toán 1 phần", "Đã thanh toán", "CANCELLED"] as const;
export type StatementDebtFilter = (typeof STATEMENT_DEBT_FILTERS)[number];

function debtWhere(d?: StatementDebtFilter) {
  if (!d) return undefined;
  if (d === "CANCELLED") return eq(statements.status, "CANCELLED");
  if (d === "OPEN") return and(eq(statements.status, "ACTIVE"), sql`${statements.balanceAmount} > 0`);
  return and(eq(statements.status, "ACTIVE"), eq(statements.debtStatus, d));
}

/** Khoảng thời gian: "issued" = ngày tạo bảng kê (giờ VN); "period" = kỳ đơn hàng giao với khoảng chọn */
function statementDateWhere(df: "issued" | "period" = "issued", from?: string, to?: string) {
  if (!from && !to) return undefined;
  const issuedDay = sql`(timezone('Asia/Saigon', ${statements.issuedAt}))::date`;
  if (df === "period") {
    return and(
      to ? sql`coalesce(${statements.periodFrom}, ${issuedDay}) <= ${to}::date` : undefined,
      from ? sql`coalesce(${statements.periodTo}, ${issuedDay}) >= ${from}::date` : undefined,
    );
  }
  return and(from ? sql`${issuedDay} >= ${from}::date` : undefined, to ? sql`${issuedDay} <= ${to}::date` : undefined);
}

export async function listStatements(f: {
  q?: string;
  customerCode?: string;
  status?: "ACTIVE" | "CANCELLED";
  debt?: StatementDebtFilter;
  df?: "issued" | "period";
  from?: string;
  to?: string;
  saleUserId?: string | null;
  sort?: StatementSortKey;
  dir?: "asc" | "desc";
  page: number;
  pageSize: number;
}) {
  const where = and(
    statementSearch(f.q),
    f.customerCode ? eq(statements.customerCode, f.customerCode) : undefined,
    f.status ? eq(statements.status, f.status) : undefined,
    debtWhere(f.debt),
    statementDateWhere(f.df, f.from, f.to),
    f.saleUserId ? eq(customers.saleUserId, f.saleUserId) : undefined,
  );
  // Quá hạn = now − ngày tạo, chỉ khi còn hiệu lực & công nợ "xuất bảng kê"/"Thanh toán 1 phần" (khác → null, xếp cuối)
  const overdueCol = sql`case when ${statements.status} = 'ACTIVE' and ${statements.debtStatus} in ('xuất bảng kê', 'Thanh toán 1 phần') then now() - ${statements.issuedAt} end`;
  const sortCol = !f.sort ? null : f.sort === "overdue" ? overdueCol : statements[f.sort];
  const order = sortCol ? [f.dir === "asc" ? sql`${sortCol} asc nulls last` : sql`${sortCol} desc nulls last`, desc(statements.id)] : [desc(statements.issuedAt), desc(statements.id)];
  const [rows, [{ count, ...totals }]] = await Promise.all([
    db
      .select({
        id: statements.id,
        statementNo: statements.statementNo,
        name: statements.name,
        customerCode: statements.customerCode,
        issuedAt: statements.issuedAt,
        periodFrom: statements.periodFrom,
        periodTo: statements.periodTo,
        orderCount: statements.orderCount,
        totalAmount: statements.totalAmount,
        paidAmount: statements.paidAmount,
        balanceAmount: statements.balanceAmount,
        currency: statements.currency,
        debtStatus: statements.debtStatus,
        status: statements.status,
      })
      .from(statements)
      .innerJoin(customers, eq(customers.customerCode, statements.customerCode))
      .where(where)
      .orderBy(...order)
      .limit(f.pageSize)
      .offset((f.page - 1) * f.pageSize),
    db
      .select({
        count: sql<number>`count(*)::int`,
        // Dòng tổng: chỉ bảng kê còn hiệu lực (giống bản chạy thử)
        active: sql<number>`count(*) filter (where ${statements.status} = 'ACTIVE')::int`,
        totalAmount: sql<string>`coalesce(sum(${statements.totalAmount}) filter (where ${statements.status} = 'ACTIVE'), 0)::text`,
        paidAmount: sql<string>`coalesce(sum(${statements.paidAmount}) filter (where ${statements.status} = 'ACTIVE'), 0)::text`,
        balanceAmount: sql<string>`coalesce(sum(${statements.balanceAmount}) filter (where ${statements.status} = 'ACTIVE'), 0)::text`,
      })
      .from(statements)
      .innerJoin(customers, eq(customers.customerCode, statements.customerCode))
      .where(where),
  ]);
  return { rows, total: count, totals };
}

/** Tìm nhiều mã: mã nào (mã bảng kê hoặc mã vận đơn) có trong hệ thống — để báo mã không tìm thấy */
export async function foundStatementCodes(codes: string[], saleUserId?: string | null): Promise<string[]> {
  if (!codes.length) return [];
  const scope = saleUserId ? eq(customers.saleUserId, saleUserId) : undefined;
  const [a, b] = await Promise.all([
    db
      .select({ c: statements.statementNo })
      .from(statements)
      .innerJoin(customers, eq(customers.customerCode, statements.customerCode))
      .where(and(inArray(statements.statementNo, codes), scope)),
    db
      .selectDistinct({ c: statementItems.billCode })
      .from(statementItems)
      .innerJoin(statements, eq(statements.id, statementItems.statementId))
      .innerJoin(customers, eq(customers.customerCode, statements.customerCode))
      .where(and(inArray(statementItems.billCode, codes), scope)),
  ]);
  return [...a, ...b].map((r) => r.c);
}
export type StatementRow = Awaited<ReturnType<typeof listStatements>>["rows"][number];

export async function getStatement(id: number) {
  const [st] = await db
    .select({ st: statements, customerName: customers.name, saleUserId: customers.saleUserId })
    .from(statements)
    .innerJoin(customers, eq(customers.customerCode, statements.customerCode))
    .where(eq(statements.id, id));
  if (!st) return null;
  const items = await db.select().from(statementItems).where(eq(statementItems.statementId, id)).orderBy(asc(statementItems.lineNo));
  return { ...st.st, customerName: st.customerName, saleUserId: st.saleUserId, items };
}
export type StatementDetail = NonNullable<Awaited<ReturnType<typeof getStatement>>>;
