import { PageHeader } from "@/components/ui/misc";
import { listActiveRoutes, listOrderCodes, listOrderCustomers, listOrderIso2, listOrders } from "@/lib/orders/queries";
import { parsePageSize } from "@/lib/ui/paging";
import { ISO2_NAME } from "@/lib/labels";
import { countPendingDrafts } from "@/lib/orders/drafts-service";
import { parseOrderFilter } from "@/lib/orders/filters";
import { ORDER_EDIT_FIELDS_BY_ROLE } from "@/lib/orders/edit";
import { missingCodes, searchMode } from "@/lib/search";
import { OrdersView } from "./orders-view";
import { requirePage } from "@/lib/auth/session";
import { BULK_FIELDS_BY_ROLE, can } from "@/lib/auth/permissions";
import { getRouteLabelRecord, getRouteNames } from "@/lib/catalog/route-alias-server";
import { routeNameOf } from "@/lib/catalog/route-name";
import { listSaleUsers } from "@/lib/catalog/queries";

export const metadata = { title: "Quản lý vận đơn — SkyLane" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePage("orders.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const filter = parseOrderFilter(sp);
  const PAGE_SIZE = parsePageSize(sp.size, 300); // mặc định 300 dòng như bản chạy thử
  const mode = searchMode(filter.q);
  const editFields = [...ORDER_EDIT_FIELDS_BY_ROLE[user.role]];
  const [{ rows, total, totals, counts }, routes, pendingDrafts, customers, found, iso2s, routeLabels, sales, routeNames] = await Promise.all([
    listOrders({ ...filter, page, pageSize: PAGE_SIZE, saleUserId: user.saleScope }),
    listActiveRoutes(),
    can(user.role, "drafts.view") ? countPendingDrafts() : 0,
    listOrderCustomers(user.saleScope),
    // Tìm nhiều mã: báo những mã không có trong hệ thống
    mode.kind === "codes" ? listOrderCodes({ q: filter.q, saleUserId: user.saleScope }, mode.codes.length * 2) : null,
    listOrderIso2(user.saleScope),
    getRouteLabelRecord(), // tên tuyến khách thấy (đặt ở Tuyến vận chuyển / Kho bảng giá)
    user.saleScope ? Promise.resolve([]) : listSaleUsers(), // Sale chỉ thấy khách của mình → không cần lọc Sale
    getRouteNames(), // tên tuyến nội bộ — hiển thị thay mã tuyến
  ]);
  const quick = {
    customers: customers.map((c): [string, string] => [c.code, `${c.code} — ${c.name}`]),
    routes: [...new Set([...routes.map((r) => r.code), ...(filter.asg ? [filter.asg] : [])])].map((code): [string, string] => {
      const r = routes.find((x) => x.code === code);
      return [code, r ? `${r.name || code} · ${r.serviceType}` : routeNameOf(routeNames, code)];
    }),
    iso2: iso2s.map((c): [string, string] => [c, ISO2_NAME[c] ? `${c} — ${ISO2_NAME[c]}` : c]),
    sales: sales.map((u): [string, string] => [u.id, u.fullName]),
  };
  const notFound = mode.kind === "codes" && found ? missingCodes(mode.codes, found.flatMap((f) => [f.billCode, f.trackingNumber])) : [];

  // Kho / CSKH: loại bỏ tiền ngay ở server — không gửi xuống trình duyệt. Sale: bỏ giá gốc & LN công ty (chỉ giá vốn, LN kinh doanh)
  const showMoney = can(user.role, "orders.viewMoney");
  const showCost = can(user.role, "money.cost");
  const safeRows = showMoney
    ? showCost
      ? rows
      : rows.map((r) => ({ ...r, costAmount: "", profit: "" }))
    : rows.map((r) => ({ ...r, sellAmount: "", costAmount: "", profit: "", capitalAmount: null, businessProfit: null }));
  const safeTotals = showMoney
    ? showCost
      ? totals
      : { ...totals, costAmount: "0", profit: "0" }
    : { ...totals, sellAmount: "0", costAmount: "0", profit: "0", capitalAmount: "0", businessProfit: "0" };
  const perms = {
    showMoney,
    showCost,
    drafts: can(user.role, "drafts.view"),
    bulkFields: [...BULK_FIELDS_BY_ROLE[user.role]],
    editPackages: can(user.role, "orders.editPackages"),
    editLocked: can(user.role, "orders.editLocked"),
    editFields,
  };
  return (
    <>
      <PageHeader title="Quản lý vận đơn" description="Bấm vào mã vận đơn để xem & sửa đầy đủ. Đơn chưa khóa giá được tính lại giá ngay khi đổi kích thước, cân nặng hoặc tuyến." />
      <OrdersView
        rows={safeRows}
        perms={perms}
        total={total}
        totals={safeTotals}
        counts={counts}
        page={page}
        pageSize={PAGE_SIZE}
        filter={filter}
        notFound={notFound}
        routes={routes}
        routeLabels={routeLabels}
        routeNames={routeNames}
        customers={editFields.includes("customerCode") ? customers.map((c) => ({ code: c.code, name: c.name, hasSync: false })) : []}
        quick={quick}
        pendingDrafts={pendingDrafts}
      />
    </>
  );
}
