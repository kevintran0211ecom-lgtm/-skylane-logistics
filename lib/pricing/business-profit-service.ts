import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { saleProfitReport, type ProfitOrder, type SaleProfitRow } from "./capital";

/**
 * BÁO CÁO LỢI NHUẬN KINH DOANH theo Sale (xem lib/pricing/capital.ts).
 *  - Chỉ đơn ĐÃ THANH TOÁN ĐỦ; ngày thanh toán đủ = ngày phiếu thu cuối cùng gạch vào bảng kê (đang hiệu lực) chứa đơn.
 *  - Kỳ theo tháng thanh toán đủ (giờ Asia/Saigon); đơn lỗ trừ vào tổng.
 *  - Chưa thu (hiện tại) = còn nợ các bảng kê đang hiệu lực + giá bán đơn chưa lên bảng kê.
 *  - Sale chỉ thấy của mình (saleUserId).
 */
export interface ProfitDetail extends ProfitOrder {
  billCode: string;
  customerCode: string;
}
export type BizProfitRow = SaleProfitRow & { unpaid: number };

export async function businessProfitReport(month: string, saleUserId?: string | null) {
  const scope = saleUserId ? sql`and c.sale_user_id = ${saleUserId}` : sql``;
  const [detailRows, owedRows] = await Promise.all([
    db.execute<{ bill_code: string; customer_code: string; sale_id: string | null; sale_name: string | null; paid_at: string; billed: string; sell: string; capital: string | null }>(sql`
      with paid as (
        select si.order_id, max((timezone('Asia/Saigon', r.received_at))::date) as paid_at
        from statement_items si
        join statements s on s.id = si.statement_id and s.status = 'ACTIVE'
        join receipt_allocations a on a.statement_id = s.id
        join receipts r on r.id = a.receipt_id and r.status = 'ACTIVE'
        where si.is_active
        group by si.order_id
      )
      select o.bill_code, o.customer_code, c.sale_user_id as sale_id, u.full_name as sale_name, to_char(p.paid_at, 'YYYY-MM-DD') as paid_at,
             o.billed_weight::text as billed, (o.sell_amount + o.surcharge_amount)::text as sell, o.capital_amount::text as capital
      from orders o
      join customers c on c.customer_code = o.customer_code
      left join app_users u on u.id = c.sale_user_id
      join paid p on p.order_id = o.id
      where o.debt_status = 'Đã thanh toán' and to_char(p.paid_at, 'YYYY-MM') = ${month} ${scope}
      order by p.paid_at, o.bill_code`),
    db.execute<{ sale_id: string | null; sale_name: string | null; unpaid: string }>(sql`
      with owed as (
        select s.customer_code, greatest(s.balance_amount, 0) as v from statements s where s.status = 'ACTIVE'
        union all
        select o.customer_code, o.sell_amount + o.surcharge_amount from orders o where o.debt_status = 'Chưa thanh toán'
      )
      select c.sale_user_id as sale_id, u.full_name as sale_name, sum(w.v)::text as unpaid
      from owed w
      join customers c on c.customer_code = w.customer_code
      left join app_users u on u.id = c.sale_user_id
      where true ${scope}
      group by c.sale_user_id, u.full_name
      having sum(w.v) > 0`),
  ]);

  const detail: ProfitDetail[] = detailRows.map((r) => ({
    billCode: r.bill_code,
    customerCode: r.customer_code,
    saleId: r.sale_id,
    saleName: r.sale_name ?? "",
    paidAt: r.paid_at,
    sell: Number(r.sell),
    capital: r.capital === null ? null : Number(r.capital),
    billed: Number(r.billed),
  }));
  const rep = saleProfitReport(detail, month);
  const owed = new Map<string, { name: string; v: number }>(owedRows.map((r) => [r.sale_id ?? "-", { name: r.sale_name ?? "", v: Number(r.unpaid) }]));
  // Sale chưa có đơn thanh toán đủ trong tháng nhưng còn công nợ vẫn hiện (số đơn 0)
  for (const [k, o] of owed)
    if (!rep.rows.some((r) => (r.saleId ?? "-") === k))
      rep.rows.push({ saleId: k === "-" ? null : k, saleName: o.name || "Chưa gán Sale", orders: 0, billedWeight: 0, sell: 0, capital: 0, profit: 0, lossOrders: 0, missingCapital: 0 });
  const rows: BizProfitRow[] = rep.rows.map((r) => ({ ...r, unpaid: owed.get(r.saleId ?? "-")?.v ?? 0 }));
  const total = { ...rep.total, unpaid: rows.reduce((t, r) => t + r.unpaid, 0) };
  return { rows, total, detail };
}
