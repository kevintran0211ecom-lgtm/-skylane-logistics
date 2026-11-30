import { PageHeader } from "@/components/ui/misc";
import { requirePortal } from "@/lib/portal/session";
import { listPortalOrders, portalFilterOptions, portalFoundCodes, portalRoutes, PORTAL_SORT_KEYS, type PortalSortKey } from "@/lib/portal/queries";
import { PORTAL_TABS, type PortalTab } from "@/lib/portal/rules";
import { missingCodes, searchMode } from "@/lib/search";
import { parsePageSize } from "@/lib/ui/paging";
import { ISO2_NAME } from "@/lib/labels";
import { PortalOrdersView } from "./orders-view";

export const metadata = { title: "Vận đơn — Cổng khách hàng SkyLane" };
type SP = { tab?: string; q?: string; from?: string; to?: string; page?: string; route?: string; iso2?: string; sort?: string; dir?: string; size?: string };
const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
const code = (v: string | undefined, max: number) => (v ?? "").trim().toUpperCase().slice(0, max) || undefined;

export default async function PortalOrdersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const s = await requirePortal();
  const sp = await searchParams;
  const tab = (PORTAL_TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as PortalTab) : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const pageSize = parsePageSize(sp.size, 100); // mặc định 100 dòng như bản chạy thử
  const filter = {
    tab,
    q: (sp.q ?? "").slice(0, 100_000),
    from: isDate(sp.from) ? sp.from : undefined,
    to: isDate(sp.to) ? sp.to : undefined,
    route: code(sp.route, 50),
    iso2: code(sp.iso2, 2),
    sort: (PORTAL_SORT_KEYS as readonly string[]).includes(sp.sort ?? "") ? (sp.sort as PortalSortKey) : undefined,
    dir: sp.dir === "asc" ? ("asc" as const) : ("desc" as const),
  };
  const mode = searchMode(filter.q);
  const [data, routes, opts, found] = await Promise.all([
    listPortalOrders(s.customerCode, { ...filter, page, pageSize }),
    portalRoutes(s.customerCode, s.priceGroupCode),
    portalFilterOptions(s.customerCode),
    mode.kind === "codes" ? portalFoundCodes(s.customerCode, mode.codes) : [],
  ]);
  const quick = {
    routes: opts.routes.map((r): [string, string] => [r, r]),
    iso2: opts.iso2.map((c): [string, string] => [c, ISO2_NAME[c] ? `${c} — ${ISO2_NAME[c]}` : c]),
  };
  const notFound = mode.kind === "codes" ? missingCodes(mode.codes, found) : [];
  return (
    <>
      <PageHeader title="Vận đơn" description="Theo dõi đơn đã gửi: chờ xác nhận, trạng thái vận chuyển, cân nặng và thành tiền. Sửa được đơn khi còn Chờ xác nhận hoặc Phát sinh." />
      <PortalOrdersView {...data} filter={filter} page={page} pageSize={pageSize} routes={routes} viewAs={!!s.viewAs} quick={quick} notFound={notFound} />
    </>
  );
}
