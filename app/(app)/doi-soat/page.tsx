import { NativeSelect } from "@/components/ui/form";
import { Card, PageHeader } from "@/components/ui/misc";
import { buttonVariants } from "@/components/ui/button";
import { listCustomerOptions } from "@/lib/catalog/queries";
import { getCustomerDebt, listDebtByCustomer, previewReceiptNo } from "@/lib/receipts/service";
import { listReceiveAccounts } from "@/lib/receipts/accounts";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { ReconcileView } from "./reconcile-view";
import { DebtOverview } from "./debt-overview";

export const metadata = { title: "Đối soát thu tiền — SkyLane" };

export default async function ReconcilePage({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const user = await requirePage("receipts.view");
  const sp = await searchParams;
  const customers = await listCustomerOptions(user.saleScope);
  const customer = customers.find((c) => c.code === sp.customer);
  const [debt, nextNo, accounts] = customer ? await Promise.all([getCustomerDebt(customer.code), previewReceiptNo(), listReceiveAccounts()]) : [null, null, []];
  // Mặc định: tất cả khách hàng → tổng quan công nợ theo khách
  const overview = customer ? null : await listDebtByCustomer(user.saleScope ? customers.map((c) => c.code) : undefined);

  return (
    <>
      <PageHeader title="Đối soát thu tiền" description="Ghi nhận phiếu thu, phân bổ vào bảng kê và cập nhật công nợ khách hàng." />
      <Card className="mb-4 p-3">
        <form className="flex flex-wrap items-center gap-2">
          <label htmlFor="customer" className="text-sm font-medium">
            Khách hàng
          </label>
          <NativeSelect id="customer" name="customer" defaultValue={customer?.code ?? ""} className="w-72">
            <option value="">Tất cả khách hàng</option>
            {customers.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.name}
              </option>
            ))}
          </NativeSelect>
          <button type="submit" className={buttonVariants({ variant: "outline" })}>
            Xem
          </button>
        </form>
      </Card>
      {customer && debt && nextNo ? (
        <ReconcileView key={`${customer.code}-${debt.history[0]?.id ?? 0}`} customer={customer} debt={debt} nextReceiptNo={nextNo} canManage={can(user.role, "receipts.manage")} accounts={accounts} />
      ) : (
        <DebtOverview rows={overview ?? []} />
      )}
    </>
  );
}
