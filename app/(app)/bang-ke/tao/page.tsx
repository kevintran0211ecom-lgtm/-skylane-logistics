import Link from "next/link";
import { ArrowLeft, Filter } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form";
import { Alert, Card, PageHeader } from "@/components/ui/misc";
import { listCustomerOptions } from "@/lib/catalog/queries";
import { findOrdersByCodes, listUnbilledOrders } from "@/lib/statements/service";
import { classifyLookup, singleOtherCustomer } from "@/lib/statements/lookup";
import { parseCodeList } from "@/lib/search";
import { isIsoDate } from "@/lib/pricing/versioning";
import { CreateStatementForm } from "./create-statement-form";
import { requirePage } from "@/lib/auth/session";
import { getRouteLabelRecord } from "@/lib/catalog/route-alias-server";

export const metadata = { title: "Tạo bảng kê — SkyLane" };

export default async function CreateStatementPage({ searchParams }: { searchParams: Promise<{ customer?: string; from?: string; to?: string; q?: string }> }) {
  const user = await requirePage("statements.manage");
  const sp = await searchParams;
  const from = sp.from && isIsoDate(sp.from) ? sp.from : undefined;
  const to = sp.to && isIsoDate(sp.to) ? sp.to : undefined;
  const customers = await listCustomerOptions(user.saleScope);
  // Mặc định: tất cả khách hàng (trong phạm vi của người dùng)
  const customer = customers.find((c) => c.code === sp.customer) ?? null;
  // Tra nhiều mã vận đơn / tracking (mỗi dòng 1 mã): chỉ hiện đơn đủ điều kiện, bỏ qua khoảng ngày gửi
  const q = (sp.q ?? "").slice(0, 100_000);
  const codes = parseCodeList(q);
  const lookup = codes.length ? classifyLookup(codes, await findOrdersByCodes(codes, user.saleScope ? customers.map((c) => c.code) : undefined), customer?.code ?? null) : null;
  const switchTo = lookup ? singleOtherCustomer(lookup) : null;
  const orders = await listUnbilledOrders({
    customerCode: customer?.code,
    customerCodes: customer || !user.saleScope ? undefined : customers.map((c) => c.code),
    allCustomers: !customer && !user.saleScope,
    from,
    to,
    ids: lookup?.okIds,
  });
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ customer: customer?.code, from, to, q: q || undefined, ...patch }).filter((e): e is [string, string] => !!e[1]));
    return `/bang-ke/tao${p.size ? `?${p}` : ""}`;
  };
  const names = Object.fromEntries(customers.map((c) => [c.code, c.name]));
  const routeLabels = await getRouteLabelRecord(); // bảng kê gửi khách: tên tuyến khách thấy

  return (
    <>
      <Link href="/bang-ke" className={buttonVariants({ variant: "link", className: "mb-2 h-auto px-0" })}>
        <ArrowLeft /> Bảng kê
      </Link>
      <PageHeader title="Tạo bảng kê" description="Mặc định hiện đơn chưa lên bảng kê của tất cả khách hàng. Tick chọn rồi bấm “Tạo bảng kê” — đơn của nhiều khách sẽ tách thành mỗi khách 1 bảng kê." />
      <Card className="mb-4 p-4">
        <form className="grid items-end gap-3 sm:grid-cols-[1fr_170px_170px_300px_auto]">
          <Field label="Khách hàng" htmlFor="customer">
            <NativeSelect id="customer" name="customer" defaultValue={customer?.code ?? ""}>
              <option value="">Tất cả khách hàng</option>
              {customers.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Từ ngày gửi" htmlFor="from">
            <Input id="from" name="from" type="date" defaultValue={from} disabled={!!lookup} />
          </Field>
          <Field label="Đến ngày gửi" htmlFor="to">
            <Input id="to" name="to" type="date" defaultValue={to} disabled={!!lookup} />
          </Field>
          <Field label="Tra cứu nhiều mã vận đơn / tracking — mỗi dòng 1 mã" htmlFor="q">
            <Textarea id="q" name="q" defaultValue={q} rows={Math.min(6, Math.max(2, q.split("\n").length))} placeholder={"#AP3004\n#AP3003\nMN2637"} className="resize-y font-mono text-xs" />
          </Field>
          <div className="flex flex-col gap-2">
            <Button type="submit" variant="outline">
              <Filter /> {q ? "Tra cứu & chọn" : "Lọc đơn"}
            </Button>
            {q && (
              <Link href={qs({ q: undefined })} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Bỏ tra cứu
              </Link>
            )}
          </div>
        </form>
      </Card>
      {lookup && (
        <Card className="mb-3 grid gap-1 p-3 text-sm">
          <p>
            Tra cứu <b>{codes.length}</b> mã: <b className="text-emerald-700 dark:text-emerald-400">{lookup.ok.length}</b> mã đủ điều kiện{customer ? ` của ${customer.code}` : ""} (đang hiện bên dưới, bỏ qua khoảng ngày gửi).
          </p>
          {lookup.other.length > 0 && (
            <p className="text-amber-700 dark:text-amber-400">
              {lookup.other.length} mã thuộc khách khác: <span className="font-mono text-xs">{lookup.other.map((x) => `${x.code} (${x.customerCode})`).join(", ")}</span>{" "}
              {switchTo && (
                <Link href={qs({ customer: switchTo })} className={buttonVariants({ variant: "outline", size: "sm", className: "ml-1" })}>
                  Chuyển sang {switchTo}
                </Link>
              )}
            </p>
          )}
          {lookup.billed.length > 0 && (
            <p className="text-amber-700 dark:text-amber-400">
              {lookup.billed.length} mã đã lên bảng kê: <span className="font-mono text-xs">{lookup.billed.map((x) => `${x.code}${x.statementNo ? ` → ${x.statementNo}` : ` (${x.debtStatus})`}`).join(", ")}</span>
            </p>
          )}
          {lookup.missing.length > 0 && (
            <p className="text-red-600 dark:text-red-400">
              {lookup.missing.length} mã không tìm thấy: <span className="font-mono text-xs">{lookup.missing.join(", ")}</span>
            </p>
          )}
        </Card>
      )}
      {lookup && lookup.okIds.length === 0 && <Alert tone="info" className="mb-3">Không có mã nào đủ điều kiện lên bảng kê.</Alert>}
      {!(lookup && lookup.okIds.length === 0) && (
        <CreateStatementForm key={`${customer?.code ?? "*"}|${from}|${to}|${q}`} customer={customer} names={names} routeLabels={routeLabels} orders={orders} from={lookup ? undefined : from} to={lookup ? undefined : to} preselectAll={!!lookup} />
      )}
    </>
  );
}
