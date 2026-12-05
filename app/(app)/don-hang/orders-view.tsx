"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { ColumnDef, RowSelectionState } from "@tanstack/react-table";
import { Boxes, ChevronDown, Copy, Download, FileSpreadsheet, Inbox, Lock, PencilLine, Search, X } from "lucide-react";
import { DataTable, type ColumnMeta } from "@/components/data-table";
import { StatusTabs } from "@/components/status-tabs";
import { ComboFilter } from "@/components/combo-filter";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import type { OrderRow } from "@/lib/orders/queries";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/orders/schemas";
import { STATUS_TONE } from "@/lib/orders/status-tone";
import { DATE_FIELDS, type OrderListFilter } from "@/lib/orders/filters";
import type { OrderEditField } from "@/lib/orders/edit";
import { sumOrders, type OrderTotals } from "@/lib/orders/totals";
import { boxAt, colFromEvent, CopyBox, type CopyBoxState } from "@/components/copy-box";
import type { CopyColumns } from "@/lib/copy-box";
import { viDate } from "@/lib/pricing/versioning";
import { formatKg } from "@/lib/labels";
import { routeNameOf } from "@/lib/catalog/route-name";
import { cn, formatMoney } from "@/lib/utils";
import { BulkEditForm } from "./bulk-edit-form";
import { ExportDialog } from "./export-dialog";
import { ExcelEditDialog } from "./excel-edit-dialog";
import { PackagesForm } from "./packages-form";
import { OrderDetailForm } from "./order-detail-form";
import type { BulkField } from "@/lib/orders/schemas";

/** customerName: tên tuyến khách thấy — ô chọn Tuyến vận chuyển hiện tên này; Tuyến chỉ định luôn hiện mã thật */
export type RouteOption = { code: string; name: string; serviceType: string; customerName?: string | null };
export type CustomerOption = { code: string; name: string; hasSync: boolean; sheetUrl?: string | null };

export { STATUS_TONE };

const dtVi = (s: string | null) => (s ? new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Saigon", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

function Weight({ value, overridden }: { value: string; overridden?: boolean }) {
  return (
    <span className={cn("tabular-nums", overridden && "font-medium text-amber-700")} title={overridden ? "Đang ghi đè thủ công" : undefined}>
      {Number(value) ? formatKg(value) : "–"}
      {overridden && "*"}
    </span>
  );
}

export function OrdersView(props: {
  rows: OrderRow[];
  total: number;
  totals: OrderTotals;
  counts: Partial<Record<OrderStatus, number>>;
  page: number;
  pageSize: number;
  filter: OrderListFilter;
  notFound: string[];
  routes: RouteOption[];
  /** Mã tuyến → tên khách thấy (chỉ tuyến đã đặt tên cho khách) */
  routeLabels: Record<string, string>;
  /** Mã tuyến → tên tuyến nội bộ (mọi tuyến) — hiển thị thay mã */
  routeNames: Record<string, string>;
  customers: CustomerOption[];
  /** Gợi ý lọc nhanh: khách hàng (phạm vi được xem), tuyến chỉ định, điểm đến */
  quick: { customers: [string, string][]; routes: [string, string][]; iso2: [string, string][]; sales: [string, string][] };
  perms: { showMoney: boolean; showCost: boolean; drafts: boolean; bulkFields: BulkField[]; editPackages: boolean; editLocked: boolean; editFields: OrderEditField[] };
  pendingDrafts: number;
}) {
  const { perms, filter } = props;
  const router = useRouter();
  const pathname = usePathname();
  const [selected, setSelected] = useState<RowSelectionState>({});
  // Lưu dữ liệu các dòng đã chọn (kể cả ở trang khác) để tính tổng & sao chép
  const [picked, setPicked] = useState<Record<string, OrderRow>>({});
  const [dialog, setDialog] = useState<"bulk" | "export" | "excel" | null>(null);
  const [packagesOf, setPackagesOf] = useState<OrderRow | null>(null);
  const [detailOf, setDetailOf] = useState<OrderRow | null>(null);
  const [box, setBox] = useState<CopyBoxState<OrderRow> | null>(null);
  const [toast, setToast] = useState<{ tone: "success" | "warning" | "danger"; text: string } | null>(null);
  const canBulk = perms.bulkFields.length > 0;
  const selectedIds = Object.keys(selected).filter((k) => selected[k]);
  const pickedRows = selectedIds.map((id) => picked[id]).filter(Boolean);
  const all = Object.values(props.counts).reduce((t, n) => t + (n ?? 0), 0);

  const onSelect = (s: RowSelectionState) => {
    setSelected(s);
    setPicked((prev) => {
      const next: Record<string, OrderRow> = {};
      for (const [id, on] of Object.entries(s)) if (on) next[id] = prev[id] ?? props.rows.find((r) => String(r.id) === id)!;
      return next;
    });
  };
  const clearSelection = () => onSelect({});

  const href = (patch: Partial<Record<string, string | undefined>>) => {
    const q = new URLSearchParams();
    const cur: Record<string, string | undefined> = { q: filter.q || undefined, status: filter.status, df: filter.dateField !== "sent" ? filter.dateField : undefined, from: filter.from, to: filter.to, sort: filter.sort, dir: filter.sort ? filter.dir : undefined, cust: filter.cust, asg: filter.asg, iso2: filter.iso2, sale: filter.sale, size: props.pageSize !== 300 ? String(props.pageSize) : undefined };
    for (const [k, v] of Object.entries({ ...cur, ...patch })) if (v) q.set(k, v);
    return `${pathname}${q.size ? `?${q}` : ""}`;
  };

  // ---- Sao chép
  const flash = (tone: "success" | "warning" | "danger", text: string) => {
    setToast({ tone, text });
    setTimeout(() => setToast(null), 4000);
  };
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash("success", `Đã sao chép ${what}.`);
    } catch {
      flash("danger", "Trình duyệt chặn sao chép — hãy cho phép quyền clipboard.");
    }
  };
  const closeBox = useCallback(() => setBox(null), []);
  /** Cột sao chép được — khóa trùng id cột của bảng (DataTable gắn data-col) */
  const bpLabel = perms.showCost ? "LN kinh doanh" : "Lợi nhuận kinh doanh";
  const routeLabels = props.routeLabels;
  const routeNames = props.routeNames;
  const copyCols = useMemo<CopyColumns<OrderRow>>(
    () => ({
      bill: { label: "Mã vận đơn", get: (o) => o.billCode },
      tracking: { label: "Tracking", get: (o) => o.trackingNumber },
      customer: { label: "Mã KH", get: (o) => o.customerCode },
      customerName: { label: "Tên khách hàng", get: (o) => o.customerName },
      saleName: { label: "Sale", get: (o) => o.saleName ?? "" },
      route: { label: "Tuyến", get: (o) => routeLabels[o.routeCode] ?? o.routeCode },
      assigned: { label: "Tuyến chỉ định", get: (o) => routeNameOf(routeNames, o.assignedRouteCode) },
      iso2: { label: "Điểm đến", get: (o) => o.destinationIso2 },
      status: { label: "Trạng thái", get: (o) => o.status },
      receiver: { label: "Người nhận", get: (o) => o.receiverName },
      goods: { label: "Tên hàng", get: (o) => o.goodsDescription || o.goodsNameEn },
      date: { label: "Ngày gửi", get: (o) => viDate(o.pricingDate) },
      exported: { label: "Thời gian xuất hàng", get: (o) => dtVi(o.exportedAt) },
      pkgs: { label: "Số kiện", get: (o) => o.packageCount },
      actual: { label: "Cân thực", get: (o) => formatKg(o.actualWeight) },
      vol: { label: "Cân quy đổi", get: (o) => formatKg(o.volumetricWeight) },
      billed: { label: "Cân tính phí", get: (o) => formatKg(o.billedWeight) },
      shipped: { label: "Cân xuất hàng", get: (o) => formatKg(o.shippedWeight) },
      ...(perms.showMoney
        ? {
            sell: { label: "Giá bán", get: (o: OrderRow) => formatMoney(o.sellAmount) },
            ...(perms.showCost
              ? {
                  cost: { label: "Giá gốc", get: (o: OrderRow) => formatMoney(o.costAmount) },
                  profit: { label: "LN công ty", get: (o: OrderRow) => formatMoney(o.profit) },
                }
              : {}),
            capital: { label: "Giá vốn", get: (o: OrderRow) => (o.capitalAmount === null ? "" : formatMoney(o.capitalAmount)) },
            bprofit: { label: bpLabel, get: (o: OrderRow) => (o.businessProfit === null ? "" : formatMoney(o.businessProfit)) },
          }
        : {}),
      debt: { label: "Công nợ", get: (o) => o.debtStatus },
    }),
    [perms.showMoney, perms.showCost, bpLabel, routeNames],
  );

  const columns = useMemo<ColumnDef<OrderRow, unknown>[]>(() => {
    const m = (meta: ColumnMeta) => meta;
    const right = (sortKey: string) => m({ sortKey, align: "right" });
    return [
      {
        id: "bill", header: "Mã vận đơn",
        meta: m({ sortKey: "billCode", width: 150 }),
        cell: ({ row: { original: o } }) => (
          <span className="flex min-w-28 items-center gap-1">
            <button type="button" className="font-medium text-primary hover:underline" onClick={() => setDetailOf(o)} title="Xem & sửa chi tiết vận đơn">
              {o.billCode}
            </button>
            {o.priceLocked && <Lock className="size-3 text-muted-foreground" aria-label="Đã khóa giá" />}
          </span>
        ),
      },
      { id: "tracking", header: "Tracking", meta: m({ sortKey: "trackingNumber" }), cell: ({ row: { original: o } }) => <span className="whitespace-nowrap">{o.trackingNumber}</span> },
      { id: "customer", header: "Mã KH", meta: m({ sortKey: "customerCode" }), cell: ({ row: { original: o } }) => <span className="font-medium">{o.customerCode}</span> },
      { id: "customerName", header: "Tên khách hàng", meta: m({ sortKey: "customerName" }), cell: ({ row: { original: o } }) => <span className="block max-w-40 truncate" title={o.customerName}>{o.customerName}</span> },
      { id: "saleName", header: "Sale", meta: m({ sortKey: "saleName" }), cell: ({ row: { original: o } }) => <span className="whitespace-nowrap">{o.saleName ?? <span className="text-muted-foreground">—</span>}</span> },
      {
        id: "route", header: "Tuyến vận chuyển",
        meta: m({ sortKey: "routeCode" }),
        cell: ({ row: { original: o } }) => {
          // Tuyến vận chuyển = tuyến báo khách → hiện tên khách thấy (chưa đặt → mã tuyến)
          const label = routeLabels[o.routeCode] ?? o.routeCode;
          const name = routeNameOf(routeNames, o.routeCode);
          return (
            <span className="whitespace-nowrap" title={label !== name ? `Tên tuyến nội bộ: ${name}` : undefined}>
              {label}
            </span>
          );
        },
      },
      {
        id: "assigned", header: "Tuyến chỉ định",
        meta: m({ sortKey: "assignedRouteCode" }),
        cell: ({ row: { original: o } }) => (
          <span className={cn("whitespace-nowrap", o.assignedRouteCode !== o.routeCode && "font-medium text-amber-700")} title={o.assignedRouteCode !== o.routeCode ? "Khác tuyến vận chuyển — giá gốc & cân xuất theo tuyến này" : "Như tuyến vận chuyển"}>
            {routeNameOf(routeNames, o.assignedRouteCode)}
          </span>
        ),
      },
      { id: "iso2", header: "Đến", meta: m({ sortKey: "destinationIso2" }), accessorKey: "destinationIso2" },
      { id: "status", header: "Trạng thái", meta: m({ sortKey: "status" }), cell: ({ row: { original: o } }) => <Badge tone={STATUS_TONE[o.status]}>{o.status}</Badge> },
      {
        id: "receiver",
        header: "Người nhận",
        meta: m({ sortKey: "receiverName" }),
        cell: ({ row: { original: o } }) => <span className="block max-w-40 truncate" title={o.receiverName ?? undefined}>{o.receiverName || <span className="text-muted-foreground">–</span>}</span>,
      },
      {
        id: "goods",
        header: "Tên hàng",
        meta: m({ sortKey: "goodsDescription" }),
        cell: ({ row: { original: o } }) => {
          const g = o.goodsDescription || o.goodsNameEn;
          return <span className="block max-w-40 truncate" title={[o.goodsDescription, o.goodsNameEn].filter(Boolean).join(" / ") || undefined}>{g || <span className="text-muted-foreground">–</span>}</span>;
        },
      },
      { id: "date", header: "Ngày gửi", meta: m({ sortKey: "pricingDate" }), cell: ({ row: { original: o } }) => <span className="whitespace-nowrap tabular-nums">{viDate(o.pricingDate)}</span> },
      { id: "exported", header: "Thời gian xuất hàng", meta: m({ sortKey: "exportedAt" }), cell: ({ row: { original: o } }) => <span className="whitespace-nowrap tabular-nums">{dtVi(o.exportedAt) || "–"}</span> },
      { id: "pkgs", header: "Kiện", meta: right("packageCount"), cell: ({ row: { original: o } }) => <span className="tabular-nums">{o.packageCount}</span> },
      { id: "actual", header: "Cân thực", meta: right("actualWeight"), cell: ({ row: { original: o } }) => <Weight value={o.actualWeight} overridden={o.manualOverrides.includes("actual_weight")} /> },
      { id: "vol", header: "Quy đổi", meta: right("volumetricWeight"), cell: ({ row: { original: o } }) => <Weight value={o.volumetricWeight} overridden={o.manualOverrides.includes("volumetric_weight")} /> },
      {
        id: "billed", header: "Tính phí",
        meta: right("billedWeight"),
        cell: ({ row: { original: o } }) => (
          <span className="font-medium">
            <Weight value={o.billedWeight} overridden={o.manualOverrides.includes("billed_weight")} />
          </span>
        ),
      },
      { id: "shipped", header: "Xuất hàng", meta: right("shippedWeight"), cell: ({ row: { original: o } }) => <Weight value={o.shippedWeight} overridden={o.manualOverrides.includes("shipped_weight")} /> },
      ...(perms.showMoney
        ? ([
            {
              id: "sell", header: "Giá bán",
              meta: right("sellAmount"),
              cell: ({ row: { original: o } }) => (
                <span className={cn("tabular-nums", o.manualOverrides.includes("sell_amount") && "font-medium text-amber-700")}>
                  {formatMoney(o.sellAmount)}
                  {o.manualOverrides.includes("sell_amount") && "*"}
                </span>
              ),
            },
            ...(perms.showCost
              ? ([
            {
              id: "cost", header: "Giá gốc",
              meta: right("costAmount"),
              cell: ({ row: { original: o } }) => (
                <span className={cn("tabular-nums text-muted-foreground", o.manualOverrides.includes("cost_amount") && "font-medium text-amber-700")}>
                  {formatMoney(o.costAmount)}
                  {o.manualOverrides.includes("cost_amount") && "*"}
                </span>
              ),
            },
            {
              id: "profit", header: "LN công ty",
              meta: right("profit"),
              cell: ({ row: { original: o } }) => <span className={cn("font-medium tabular-nums", Number(o.profit) < 0 ? "text-destructive" : "text-emerald-700")}>{formatMoney(o.profit)}</span>,
            },
                ] satisfies ColumnDef<OrderRow, unknown>[])
              : []),
            {
              id: "capital", header: "Giá vốn",
              meta: right("capitalAmount"),
              cell: ({ row: { original: o } }) =>
                o.capitalAmount === null ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <span className={cn("tabular-nums", o.capitalOverridden && "font-medium text-amber-700")} title={o.capitalOverridden ? "Giá vốn sửa tay" : undefined}>
                    {formatMoney(o.capitalAmount)}
                    {o.capitalOverridden && "*"}
                  </span>
                ),
            },
            {
              id: "bprofit", header: bpLabel,
              meta: right("businessProfit"),
              cell: ({ row: { original: o } }) =>
                o.businessProfit === null ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <span className={cn("font-medium tabular-nums", Number(o.businessProfit) < 0 ? "text-destructive" : "text-emerald-700")}>{formatMoney(o.businessProfit)}</span>
                ),
            },
          ] satisfies ColumnDef<OrderRow, unknown>[])
        : []),
      {
        id: "debt", header: "Công nợ",
        meta: m({ sortKey: "debtStatus" }),
        cell: ({ row: { original: o } }) => <Badge tone={o.debtStatus === "Đã thanh toán" ? "success" : o.debtStatus === "Chưa thanh toán" ? "muted" : "info"}>{o.debtStatus}</Badge>,
      },
      ...(perms.editPackages
        ? ([
            {
              id: "packages",
              header: "",
              meta: { width: 44 },
              cell: ({ row: { original: o } }) => (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setPackagesOf(o)}
                  disabled={o.priceLocked && !perms.editLocked}
                  title={o.priceLocked && !perms.editLocked ? "Đơn đã khóa giá — cần Admin/Kế toán" : "Sửa nhanh kiện / kích thước / cân"}
                  aria-label={`Sửa kiện ${o.billCode}`}
                >
                  <Boxes />
                </Button>
              ),
            },
          ] satisfies ColumnDef<OrderRow, unknown>[])
        : []),
    ];
  }, [perms, routeLabels, routeNames, bpLabel]);

  const selTotals = sumOrders(pickedRows);
  const filtered = !!(filter.q || filter.from || filter.to || filter.status || filter.cust || filter.asg || filter.iso2 || filter.sale);

  return (
    <>
      <StatusTabs
        className="mb-3"
        items={[undefined, ...ORDER_STATUSES].map((st) => ({
          key: st ?? "all",
          label: st ?? "Tất cả",
          count: (st ? props.counts[st] : all) ?? 0,
          tone: st ? STATUS_TONE[st] : "all",
          href: href({ status: st }),
          active: filter.status === st,
        }))}
      />

      {/* ---- Tìm nhiều mã + tra cứu thời gian ---- */}
      <form
        className="mb-3 flex flex-wrap items-end gap-2"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const get = (k: string) => String(fd.get(k) ?? "").trim() || undefined;
          router.push(href({ q: get("q"), df: get("df") === "sent" ? undefined : get("df"), from: get("from"), to: get("to") }));
        }}
      >
        <div className="grid gap-1">
          <label htmlFor="q" className="text-xs text-muted-foreground">
            Mã vận đơn / tracking / khách hàng — dán nhiều mã, mỗi dòng 1 mã
          </label>
          <Textarea
            id="q"
            name="q"
            defaultValue={filter.q}
            rows={filter.q.includes("\n") ? Math.min(6, filter.q.split("\n").length) : 1}
            placeholder={"#AP3004\n#AP3003\nMN2637"}
            className="min-h-9 w-80 resize-y py-1.5 font-mono text-xs focus:min-h-28"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit();
            }}
          />
        </div>
        <div className="grid gap-1">
          <span className="text-xs text-muted-foreground">Tra cứu thời gian</span>
          <div className="flex items-center gap-1">
            <NativeSelect name="df" defaultValue={filter.dateField} className="w-44" aria-label="Loại thời gian">
              {Object.entries(DATE_FIELDS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </NativeSelect>
            <Input type="date" name="from" defaultValue={filter.from} className="w-36" aria-label="Từ ngày" />
            <span className="text-muted-foreground">–</span>
            <Input type="date" name="to" defaultValue={filter.to} className="w-36" aria-label="Đến ngày" />
          </div>
        </div>
        <Button type="submit" variant="outline">
          <Search /> Tìm
        </Button>
        <ComboFilter key={`c-${filter.cust ?? ""}`} label="Khách hàng" value={filter.cust} options={props.quick.customers} width={200} onChange={(v) => router.push(href({ cust: v }))} />
        <ComboFilter key={`a-${filter.asg ?? ""}`} label="Tuyến chỉ định" value={filter.asg} options={props.quick.routes} width={180} onChange={(v) => router.push(href({ asg: v }))} />
        <ComboFilter key={`i-${filter.iso2 ?? ""}`} label="Điểm đến" value={filter.iso2} options={props.quick.iso2} width={130} onChange={(v) => router.push(href({ iso2: v }))} />
        {props.quick.sales.length > 0 && (
          <ComboFilter key={`s-${filter.sale ?? ""}`} label="Sale" value={filter.sale} options={props.quick.sales} width={160} onChange={(v) => router.push(href({ sale: v }))} />
        )}
        {filtered && (
          <Link href={href({ q: undefined, from: undefined, to: undefined, df: undefined, status: undefined, cust: undefined, asg: undefined, iso2: undefined, sale: undefined })} className={buttonVariants({ variant: "ghost" })}>
            <X /> Xóa lọc
          </Link>
        )}
      </form>
      {props.notFound.length > 0 && (
        <Alert tone="warning" className="mb-3">
          Không tìm thấy {props.notFound.length} mã: <span className="font-mono text-xs">{props.notFound.slice(0, 50).join(", ")}{props.notFound.length > 50 ? "…" : ""}</span>
        </Alert>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {selectedIds.length > 0 ? (
            <>
              Đã chọn <span className="font-medium text-foreground">{selectedIds.length}</span>
              <Button variant="ghost" size="icon" onClick={clearSelection} aria-label="Bỏ chọn">
                <X />
              </Button>
            </>
          ) : (
            <span>Nhấp chuột phải vào một ô để sao chép giá trị cột đó (dòng này / các dòng đã chọn / mã đơn &amp; tracking).</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            title="Hoặc nhấp chuột phải vào một ô"
            onClick={(e) => {
              e.stopPropagation();
              const r = e.currentTarget.getBoundingClientRect();
              setBox(boxAt<OrderRow>(r.left, r.bottom + 4, null, "bill"));
            }}
          >
            <Copy /> Sao chép <ChevronDown />
          </Button>
          <Button variant="outline" onClick={() => setDialog("export")} title="Tải file Excel, tự chọn cột">
            <Download /> Tải xuống
          </Button>
          {canBulk && (
            <Button variant="secondary" disabled={selectedIds.length === 0} onClick={() => setDialog("bulk")}>
              <PencilLine /> Sửa đổi hàng loạt
            </Button>
          )}
          {perms.editFields.length > 0 && (
            <Button variant="outline" onClick={() => setDialog("excel")} title="Tải file mẫu, sửa / bổ sung thông tin nhiều đơn rồi tải lên">
              <FileSpreadsheet /> Sửa bằng Excel
            </Button>
          )}
          {perms.drafts && (
            <Link href="/don-du-bao" className={buttonVariants({ variant: "outline" })}>
              <Inbox /> Nhận đơn mới
              {props.pendingDrafts > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums">{props.pendingDrafts.toLocaleString("vi-VN")}</span>}
            </Link>
          )}
        </div>
      </div>

      <ExportDialog
        open={dialog === "export"}
        onOpenChange={(v) => setDialog(v ? "export" : null)}
        filter={filter}
        total={props.total}
        selectedIds={selectedIds}
        showMoney={perms.showMoney}
        showCost={perms.showCost}
      />

      <ExcelEditDialog open={dialog === "excel"} onOpenChange={(v) => setDialog(v ? "excel" : null)} filter={filter} total={props.total} selectedIds={selectedIds} />

      <DataTable
        columns={columns}
        data={props.rows}
        total={props.total}
        page={props.page}
        pageSize={props.pageSize}
        empty={filtered ? "Không có vận đơn phù hợp." : "Chưa có vận đơn. Đơn mới được nhận & xác nhận ở mục Đơn hàng dự báo."}
        selection={{ getRowId: (r) => String(r.id), selected, onChange: onSelect }}
        freeze={1}
        sizeable
        onRowContextMenu={(row, e) => {
          e.preventDefault();
          setBox(boxAt(e.clientX, e.clientY, row, colFromEvent(e)));
        }}
        footer={
          <div className="space-y-1 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
            {pickedRows.length > 0 && <TotalsLine label="Đã chọn" t={selTotals} money={perms.showMoney} cost={perms.showCost} />}
            <TotalsLine label={filtered ? "Tổng theo bộ lọc" : "Tổng tất cả"} t={props.totals} money={perms.showMoney} cost={perms.showCost} strong />
          </div>
        }
      />
      <p className="mt-2 text-xs text-muted-foreground">* Giá trị đang ghi đè thủ công (không tự tính lại). Biểu tượng khóa = đơn đã khóa giá.</p>

      <CopyBox
        state={box}
        onClose={closeBox}
        columns={copyCols}
        selected={pickedRows}
        billOf={(o) => o.billCode}
        trackingOf={(o) => o.trackingNumber}
        onCopy={copy}
        onClear={clearSelection}
      />
      {toast && (
        <div className="fixed right-4 bottom-4 z-50 max-w-md">
          <Alert tone={toast.tone}>{toast.text}</Alert>
        </div>
      )}

      <Dialog
        open={detailOf !== null}
        onOpenChange={(o) => !o && setDetailOf(null)}
        title={`Vận đơn ${detailOf?.billCode ?? ""}`}
        description={detailOf ? `${detailOf.customerCode} — ${detailOf.customerName}` : undefined}
        className="max-w-5xl"
      >
        {detailOf && (
          <OrderDetailForm
            key={detailOf.id}
            orderId={detailOf.id}
            routes={props.routes}
            customers={props.customers}
            editable={perms.editFields}
            showMoney={perms.showMoney}
            showCost={perms.showCost}
            editLocked={perms.editLocked}
            onDone={(msg) => {
              setDetailOf(null);
              if (msg) flash("success", msg);
            }}
          />
        )}
      </Dialog>
      <Dialog open={dialog === "bulk"} onOpenChange={(o) => !o && setDialog(null)} title={`Sửa đổi hàng loạt — ${selectedIds.length} đơn`} description="Chỉ những trường được tick mới được cập nhật." className="max-w-2xl">
        <BulkEditForm
          ids={selectedIds}
          routes={props.routes}
          allowedFields={perms.bulkFields}
          lockedNote={!perms.editLocked}
          onDone={() => {
            setDialog(null);
            clearSelection();
          }}
        />
      </Dialog>
      <Dialog
        open={packagesOf !== null}
        onOpenChange={(o) => !o && setPackagesOf(null)}
        title={`Kiện hàng — ${packagesOf?.billCode ?? ""}`}
        description="Sửa Dài/Rộng/Cao/Cân thực từng kiện. Đơn chưa khóa giá được tính lại cân & giá ngay khi lưu."
        className="max-w-2xl"
      >
        {packagesOf && <PackagesForm key={packagesOf.id} orderId={packagesOf.id} onDone={() => setPackagesOf(null)} />}
      </Dialog>
    </>
  );
}

function TotalsLine({ label, t, money, cost, strong }: { label: string; t: OrderTotals; money: boolean; cost: boolean; strong?: boolean }) {
  const item = (k: string, v: string, tone?: string) => (
    <span className="whitespace-nowrap">
      {k}: <b className={cn("tabular-nums", tone ?? "text-foreground")}>{v}</b>
    </span>
  );
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground", strong && "font-medium")}>
      <span className="font-semibold text-foreground">{label}:</span>
      {item("Số đơn", t.orders.toLocaleString("vi-VN"))}
      {item("Số kiện", t.packages.toLocaleString("vi-VN"))}
      {item("Cân thực", formatKg(t.actualWeight) || "0")}
      {item("Tính phí", formatKg(t.billedWeight) || "0")}
      {item("Xuất hàng", formatKg(t.shippedWeight) || "0")}
      {money && cost && item("Giá gốc", formatMoney(t.costAmount))}
      {money && item("Giá bán", formatMoney(t.sellAmount))}
      {money && cost && item("LN công ty", formatMoney(t.profit), Number(t.profit) < 0 ? "text-destructive" : "text-emerald-700")}
      {money && item("Giá vốn", formatMoney(t.capitalAmount))}
      {money && item(cost ? "LN kinh doanh" : "Lợi nhuận kinh doanh", formatMoney(t.businessProfit), Number(t.businessProfit) < 0 ? "text-destructive" : "text-emerald-700")}
    </div>
  );
}
