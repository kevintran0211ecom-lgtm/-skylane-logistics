import { PageHeader } from "@/components/ui/misc";
import { can } from "@/lib/auth/permissions";
import { requirePage } from "@/lib/auth/session";
import { listRoutes } from "@/lib/catalog/queries";
import { listMarkups } from "@/lib/pricing/capital-service";
import { MarkupsTable } from "./markups-table";

export const metadata = { title: "Giá vốn — SkyLane" };

const todaySaigon = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Saigon" }).format(new Date());

export default async function CapitalMarkupsPage() {
  const user = await requirePage("pricing.view");
  const [routes, markups] = await Promise.all([listRoutes(), listMarkups()]);
  const used = new Set(markups.map((m) => m.routeCode));
  return (
    <>
      <PageHeader
        title="Giá vốn"
        description="% nâng theo tuyến giá gốc: Giá vốn = giá gốc × (1 + %), làm tròn lên 1.000đ. Đơn chưa khóa giá tự tính lại khi đổi %; đơn đã khóa giữ nguyên giá vốn cũ."
      />
      <MarkupsTable
        routes={routes.filter((r) => r.isActive || used.has(r.routeCode)).map((r) => ({ code: r.routeCode, name: r.name || r.routeCode, service: r.serviceType }))}
        markups={markups.map((m) => ({ ...m, pct: String(m.pct) }))}
        today={todaySaigon()}
        canEdit={can(user.role, "pricing.manage")}
      />
    </>
  );
}
