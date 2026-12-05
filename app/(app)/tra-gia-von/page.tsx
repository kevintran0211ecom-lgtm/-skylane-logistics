import { Alert, Badge, Card, PageHeader, Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import { packageRowsFromParams, parseQuoteInput, type QuoteSearchParams } from "@/lib/pricing/quote-input";
import { quoteCostRoutes } from "@/lib/pricing/quote-service";
import { capitalFromCost, markupFor } from "@/lib/pricing/capital";
import { listMarkups } from "@/lib/pricing/capital-service";
import { viDate } from "@/lib/pricing/versioning";
import { formatKg } from "@/lib/labels";
import { formatMoney } from "@/lib/utils";
import { can } from "@/lib/auth/permissions";
import { requirePage } from "@/lib/auth/session";
import { getRouteNotes, listSuppliers } from "@/lib/catalog/queries";
import { getRouteNames } from "@/lib/catalog/route-alias-server";
import { routeNameOf } from "@/lib/catalog/route-name";
import { RouteName } from "@/components/route-name";
import { QuoteForm } from "../bao-gia/quote-form";

export const metadata = { title: "Tra cứu giá vốn — SkyLane" };

const todaySaigon = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Saigon" }).format(new Date());

/** Tra cứu giá vốn: như tra giá gốc (cùng tên tuyến gốc) nhưng giá = giá gốc + % tuyến, làm tròn lên 1.000đ; không hiện NCC với Sale / CSKH */
export default async function CapitalQuotePage({ searchParams }: { searchParams: Promise<QuoteSearchParams> }) {
  const user = await requirePage("quote.capital");
  const showCost = can(user.role, "money.cost");
  const sp = await searchParams;
  const { input, error } = parseQuoteInput(sp, todaySaigon());
  const supplierCode = showCost ? input?.supplierCode : undefined;
  const [result, markups, suppliers, notes, names] = await Promise.all([
    input ? quoteCostRoutes({ iso2: input.iso2, packages: input.packages, date: input.date, supplierCode, serviceType: input.serviceType }) : null,
    listMarkups(),
    showCost ? listSuppliers() : [],
    getRouteNotes(),
    getRouteNames(),
  ]);
  const rows =
    result && input
      ? result.rows
          .filter((r) => r.currency === "VND")
          .map((r) => {
            const pct = markupFor(markups, r.routeCode, input.date);
            // Đơn giá vốn/kg (mốc > 20kg tính theo kg) = đơn giá gốc × (1 + %), làm tròn đồng; mốc trọn gói: không có đơn giá
            const unit = r.unitPrice ? Math.round(Number(r.unitPrice) * (1 + (pct ?? 0) / 100)) : null;
            return { ...r, pct, unit, capital: capitalFromCost(r.amount, pct) ?? 0 };
          })
          .sort((a, b) => a.capital - b.capital)
      : [];

  return (
    <>
      <PageHeader title="Tra cứu giá vốn" description="Giá vốn mọi tuyến tới điểm đến: giá gốc + % nâng của tuyến (làm tròn lên 1.000đ). Lợi nhuận kinh doanh = giá bán − giá vốn." />

      <Card className="mb-5 p-4">
        <QuoteForm
          defaults={{ to: sp.to ?? "", kg: sp.kg ?? "", cbm: sp.cbm ?? "", ncc: (sp.ncc ?? "").toUpperCase(), dv: (sp.dv ?? "").toUpperCase(), date: sp.date || todaySaigon() }}
          rows={packageRowsFromParams(sp.p)}
          suppliers={suppliers}
          noSupplier={!showCost}
          autoFocus={!input}
        />
        <p className="mt-2 text-xs text-muted-foreground">Hàng nhiều kiện: bấm “Kích thước thông tin”. Mỗi tuyến tự áp DIM, cách tính cân và quy tắc làm tròn riêng; % nâng lấy theo ngày áp giá.</p>
      </Card>

      {error && <Alert tone="danger">{error}</Alert>}

      {result && input && (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{rows.length} tuyến phù hợp</span>
            <span className="text-muted-foreground">
              → {input.iso2} · {input.pieces} kiện · {formatKg(input.totalActual)} kg · áp giá ngày {viDate(input.date)}
            </span>
          </div>
          {rows.length === 0 ? (
            <Alert tone="warning">Không có tuyến nào có giá tới {input.iso2} hiệu lực ngày {viDate(input.date)}.</Alert>
          ) : (
            <Table>
              <THead>
                <TR className="hover:bg-transparent">
                  <TH className="w-10">#</TH>
                  <TH>Tuyến</TH>
                  <TH>Dịch vụ</TH>
                  <TH className="text-right">Cân tính phí</TH>
                  <TH className="text-right">Đơn giá/kg</TH>
                  <TH className="bg-primary/10 text-right text-primary">Giá vốn (VND)</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((r, i) => (
                  <TR key={r.routeCode} className={i === 0 ? "bg-emerald-50/60 dark:bg-emerald-950/20" : undefined}>
                    <TD className="text-muted-foreground tabular-nums">{i + 1}</TD>
                    <TD>
                      <RouteName code={r.routeCode} label={routeNameOf(names, r.routeCode)} note={notes[r.routeCode]} />
                      {showCost && r.supplierCode && <span className="block text-xs text-muted-foreground">NCC: {r.supplierCode}</span>}
                    </TD>
                    <TD>
                      <Badge tone="info">{r.serviceType}</Badge>
                    </TD>
                    <TD className="text-right tabular-nums font-medium">{formatKg(r.chargeableWeight)} kg</TD>
                    <TD className="text-right tabular-nums">{r.unit !== null ? formatMoney(r.unit) : <span className="text-xs text-muted-foreground">Trọn mốc</span>}</TD>
                    <TD className="bg-primary/5 text-right text-base font-semibold tabular-nums text-primary" title={`+${r.pct ?? 0}%`}>
                      {formatMoney(r.capital)}
                      {i === 0 && <Badge tone="success" className="ml-2 align-middle">Thấp nhất</Badge>}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </>
      )}
    </>
  );
}
