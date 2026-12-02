import { Download } from "lucide-react";
import { Card, PageHeader, Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/form";
import { requirePage } from "@/lib/auth/session";
import { businessProfitReport } from "@/lib/pricing/business-profit-service";
import { formatKg } from "@/lib/labels";
import { formatMoney } from "@/lib/utils";

export const metadata = { title: "Lợi nhuận kinh doanh — SkyLane" };

const thisMonth = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Saigon" }).format(new Date()).slice(0, 7);
/** 13 tháng gần nhất (mới nhất trước) */
function recentMonths(cur: string): string[] {
  const [y, m] = cur.split("-").map(Number);
  return Array.from({ length: 13 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    return d.toISOString().slice(0, 7);
  });
}
const Profit = ({ v }: { v: number }) => <b className={v < 0 ? "text-destructive" : "text-emerald-700"}>{formatMoney(v)}</b>;

export default async function BusinessProfitPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requirePage("reports.businessProfit");
  const sp = await searchParams;
  const cur = thisMonth();
  const month = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : cur;
  const mine = !!user.saleScope;
  const { rows, total } = await businessProfitReport(month, user.saleScope);
  const months = [...new Set([month, ...recentMonths(cur)])].sort().reverse();

  return (
    <>
      <PageHeader
        title="Lợi nhuận kinh doanh"
        description="Lợi nhuận kinh doanh = giá bán − giá vốn. Chỉ tính đơn khách ĐÃ THANH TOÁN ĐỦ, kỳ theo tháng thanh toán đủ; đơn lỗ được trừ vào tổng."
        actions={
          <a href={`/api/loi-nhuan-kinh-doanh?m=${month}`} className={buttonVariants({ variant: "outline" })}>
            <Download /> Tải Excel
          </a>
        }
      />
      <Card className="mb-4 p-3">
        <form className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">Tháng</span>
          <NativeSelect name="m" defaultValue={month} className="w-36">
            {months.map((m) => (
              <option key={m} value={m}>
                {m.slice(5)}/{m.slice(0, 4)}
              </option>
            ))}
          </NativeSelect>
          <Button type="submit" variant="outline" size="sm">
            Xem
          </Button>
        </form>
      </Card>

      {mine ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-5">
          {(
            [
              ["Số đơn", total.orders.toLocaleString("vi-VN")],
              ["Cân tính phí", `${formatKg(total.billedWeight) || 0} kg`],
              ["Đã thu (trong tháng)", formatMoney(total.sell)],
              ["Chưa thu (hiện tại)", formatMoney(total.unpaid)],
            ] as const
          ).map(([k, v]) => (
            <Card key={k} className="p-3">
              <p className="text-xs text-muted-foreground">{k}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{v}</p>
            </Card>
          ))}
          <Card className="p-3">
            <p className="text-xs text-muted-foreground">Lợi nhuận kinh doanh</p>
            <p className="mt-1 text-lg tabular-nums">
              <Profit v={total.profit} />
            </p>
            {total.lossOrders > 0 && <p className="text-xs text-destructive">{total.lossOrders} đơn lỗ đã trừ</p>}
          </Card>
        </div>
      ) : (
        <Table wrapClassName="mb-4">
          <THead>
            <TR className="hover:bg-transparent">
              <TH>Sale</TH>
              <TH className="text-right">Số đơn</TH>
              <TH className="text-right">Cân tính phí (kg)</TH>
              <TH className="text-right" title="Giá bán các đơn thanh toán đủ trong tháng">
                Đã thu
              </TH>
              <TH className="text-right" title="Công nợ hiện tại: còn nợ bảng kê + đơn chưa lên bảng kê">
                Chưa thu
              </TH>
              <TH className="text-right">Lợi nhuận kinh doanh</TH>
              <TH className="text-right">Đơn lỗ</TH>
            </TR>
          </THead>
          <TBody>
            {rows.length === 0 ? (
              <TR>
                <TD colSpan={7} className="py-6 text-center text-muted-foreground">
                  Chưa có đơn nào thanh toán đủ trong tháng {month.slice(5)}/{month.slice(0, 4)}.
                </TD>
              </TR>
            ) : (
              <>
                {rows.map((r) => (
                  <TR key={r.saleId ?? "-"}>
                    <TD className="font-medium">{r.saleName}</TD>
                    <TD className="text-right tabular-nums">{r.orders}</TD>
                    <TD className="text-right tabular-nums">{formatKg(r.billedWeight) || 0}</TD>
                    <TD className="text-right tabular-nums">{formatMoney(r.sell)}</TD>
                    <TD className="text-right tabular-nums text-amber-700">{formatMoney(r.unpaid)}</TD>
                    <TD className="text-right tabular-nums">
                      <Profit v={r.profit} />
                    </TD>
                    <TD className="text-right tabular-nums">{r.lossOrders || ""}</TD>
                  </TR>
                ))}
                <TR className="bg-muted/50 font-semibold">
                  <TD>Tổng</TD>
                  <TD className="text-right tabular-nums">{total.orders}</TD>
                  <TD className="text-right tabular-nums">{formatKg(total.billedWeight) || 0}</TD>
                  <TD className="text-right tabular-nums">{formatMoney(total.sell)}</TD>
                  <TD className="text-right tabular-nums text-amber-700">{formatMoney(total.unpaid)}</TD>
                  <TD className="text-right tabular-nums">
                    <Profit v={total.profit} />
                  </TD>
                  <TD className="text-right tabular-nums">{total.lossOrders || ""}</TD>
                </TR>
              </>
            )}
          </TBody>
        </Table>
      )}
      <p className="text-xs text-muted-foreground">
        Đã thu = giá bán (gồm phụ phí) các đơn thanh toán đủ trong tháng — cơ sở tính lợi nhuận kinh doanh · Chưa thu = công nợ hiện tại của khách (còn nợ bảng kê + đơn chưa lên bảng kê).
        {total.missingCapital > 0 && ` ${total.missingCapital} đơn chưa có giá vốn (tính như 0).`} Chi tiết từng đơn có trong file Excel.
      </p>
    </>
  );
}
