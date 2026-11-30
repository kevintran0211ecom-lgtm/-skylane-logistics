import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import type { CustomerDebtRow } from "@/lib/receipts/service";
import { formatMoney } from "@/lib/utils";

const fmtTime = (v: string | null) =>
  v ? new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Saigon", dateStyle: "short", timeStyle: "short" }).format(new Date(v)) : "—";

/** Chế độ "Tất cả khách hàng": tổng công nợ + danh sách theo khách, bấm để lập phiếu thu */
export function DebtOverview({ rows }: { rows: CustomerDebtRow[] }) {
  const sum = (k: "total" | "paid" | "balance" | "credit") => rows.reduce((a, r) => a + Number(r[k]), 0);
  const list = [...rows].filter((r) => Number(r.total) > 0 || Number(r.credit) > 0).sort((a, b) => Number(b.balance) - Number(a.balance));
  const stats: [string, number, string][] = [
    ["Tổng bảng kê", sum("total"), ""],
    ["Đã thu", sum("paid"), "text-emerald-700"],
    ["Còn nợ", sum("balance"), "text-amber-700"],
    ["Thu thừa", sum("credit"), "text-sky-700"],
  ];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        {stats.map(([k, v, tone]) => (
          <Card key={k} className="p-3">
            <div className="text-xs text-muted-foreground">{k}</div>
            <div className={`text-lg font-semibold tabular-nums ${tone}`}>{formatMoney(v)}</div>
          </Card>
        ))}
      </div>
      <Table stickyHead wrapClassName="max-h-[calc(100vh-300px)]">
        <THead>
          <TR className="hover:bg-transparent">
            <TH>Khách hàng</TH>
            <TH className="text-right">BK còn nợ</TH>
            <TH className="text-right">Tổng bảng kê</TH>
            <TH className="text-right">Đã thu</TH>
            <TH className="text-right">Còn nợ</TH>
            <TH className="text-right">Thu thừa</TH>
            <TH>Thu gần nhất</TH>
            <TH />
          </TR>
        </THead>
        <TBody>
          {list.length === 0 && (
            <TR>
              <TD colSpan={8} className="py-4 text-center text-muted-foreground">
                Chưa có công nợ.
              </TD>
            </TR>
          )}
          {list.map((r) => (
            <TR key={r.code}>
              <TD>
                <b>{r.code}</b> <span className="text-muted-foreground">— {r.name}</span>
              </TD>
              <TD className="text-right tabular-nums">{r.openCount}</TD>
              <TD className="text-right tabular-nums">{formatMoney(r.total)}</TD>
              <TD className="text-right tabular-nums">{formatMoney(r.paid)}</TD>
              <TD className={`text-right font-medium tabular-nums ${Number(r.balance) > 0 ? "text-amber-700" : ""}`}>{formatMoney(r.balance)}</TD>
              <TD className="text-right tabular-nums">{Number(r.credit) ? formatMoney(r.credit) : "—"}</TD>
              <TD className="whitespace-nowrap text-muted-foreground">{fmtTime(r.lastReceipt)}</TD>
              <TD className="text-right">
                <Link href={`/doi-soat?customer=${encodeURIComponent(r.code)}`} className={buttonVariants({ size: "sm", variant: "outline" })}>
                  Lập phiếu thu
                </Link>
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </div>
  );
}
