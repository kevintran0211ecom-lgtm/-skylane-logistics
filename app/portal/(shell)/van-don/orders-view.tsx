"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef, RowSelectionState } from "@tanstack/react-table";
import { ChevronDown, Copy, Download, Pencil, Search, X } from "lucide-react";
import { boxAt, colFromEvent, CopyBox, type CopyBoxState } from "@/components/copy-box";
import { DataTable } from "@/components/data-table";
import { StatusTabs } from "@/components/status-tabs";
import { ComboFilter } from "@/components/combo-filter";
import { STATUS_TONE } from "@/lib/orders/status-tone";
import type { CopyColumns } from "@/lib/copy-box";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { cancelPortalDraft, getPortalOrderAction } from "@/lib/portal/actions";
import type { PortalOrderRow } from "@/lib/portal/queries";
import { PORTAL_TAB_LABEL, PORTAL_TABS, type PortalTab } from "@/lib/portal/rules";
import { viDate } from "@/lib/pricing/versioning";
import { formatKg } from "@/lib/labels";
import { cn, formatMoney } from "@/lib/utils";
import { PortalOrderForm, type PortalRouteOption } from "../dat-don/order-form";
import { PORTAL_STATUS_TONE } from "../status-tone";

type Filter = { tab?: PortalTab; q: string; from?: string; to?: string; route?: string; iso2?: string; sort?: string; dir?: "asc" | "desc" };
type Opened = { row: PortalOrderRow; editable: boolean; values: Record<string, string>; packages: { lengthCm: string; widthCm: string; heightCm: string; actualWeight: string }[] };

const rowKey = (o: PortalOrderRow) => `${o.kind}-${o.id}`;

const dtVi = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Saigon", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : "–";

export function PortalOrdersView(props: {
  rows: PortalOrderRow[];
  total: number;
  counts: Record<string, number>;
  totals: { orders: number; pieces: number; billed: number; amount: number } | null;
  filter: Filter;
  page: number;
  pageSize: number;
  routes: PortalRouteOption[];
  viewAs: boolean;
  /** Gợi ý lọc nhanh: tuyến, điểm đến khách đã dùng */
  quick: { routes: [string, string][]; iso2: [string, string][] };
  /** Tìm nhiều mã: các mã không có trong đơn của khách */
  notFound: string[];
}) {
  const router = useRouter();
  const { filter } = props;
  const [opened, setOpened] = useState<Opened | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [cancelState, cancelAction, cancelling] = useActionState(cancelPortalDraft, null);
  useEffect(() => {
    if (!cancelState) return;
    setNotice(cancelState.ok ? { tone: "success", text: cancelState.message ?? "Đã hủy đơn." } : { tone: "danger", text: cancelState.error });
    if (cancelState.ok) {
      setOpened(null);
      router.refresh();
    }
  }, [cancelState, router]);

  const qs = (patch: Partial<Filter>) => {
    const f = { ...filter, ...patch };
    const p = new URLSearchParams();
    if (f.tab) p.set("tab", f.tab);
    if (f.q) p.set("q", f.q);
    if (f.from) p.set("from", f.from);
    if (f.to) p.set("to", f.to);
    if (f.route) p.set("route", f.route);
    if (f.iso2) p.set("iso2", f.iso2);
    if (f.sort) p.set("sort", f.sort);
    if (f.sort && f.dir === "asc") p.set("dir", "asc");
    if (props.pageSize !== 100) p.set("size", String(props.pageSize));
    const s = p.toString();
    return s ? `?${s}` : "";
  };
  const isDraftTab = filter.tab === "CHO_XAC_NHAN" || filter.tab === "DA_LOAI";

  // ---- Chọn dòng (giữ qua các trang) + hộp công cụ sao chép — giống hệt bản nội bộ
  const [selected, setSelected] = useState<RowSelectionState>({});
  const [picked, setPicked] = useState<Record<string, PortalOrderRow>>({});
  const onSelect = (s: RowSelectionState) => {
    setPicked((prev) => {
      const next: Record<string, PortalOrderRow> = {};
      for (const k of Object.keys(s)) if (s[k]) next[k] = props.rows.find((r) => rowKey(r) === k) ?? prev[k];
      return next;
    });
    setSelected(s);
  };
  const clearSelection = () => (setSelected({}), setPicked({}));
  // Dòng đã chọn: theo thứ tự đang hiển thị, rồi các dòng đã chọn ở trang khác
  const pickedRows = useMemo(() => {
    const keys = Object.keys(selected).filter((k) => selected[k]);
    const onPage = props.rows.filter((r) => keys.includes(rowKey(r)));
    return [...onPage, ...keys.filter((k) => !onPage.some((r) => rowKey(r) === k)).map((k) => picked[k]).filter(Boolean)];
  }, [selected, picked, props.rows]);
  const [box, setBox] = useState<CopyBoxState<PortalOrderRow> | null>(null);
  const closeBox = useCallback(() => setBox(null), []);
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice({ tone: "success", text: `Đã sao chép ${what}.` });
    } catch {
      setNotice({ tone: "danger", text: "Trình duyệt chặn sao chép — hãy cho phép quyền clipboard." });
    }
  };
  /** Cột sao chép được — khóa trùng với id cột của bảng; chỉ trường khách được thấy */
  const copyCols = useMemo<CopyColumns<PortalOrderRow>>(
    () => ({
      bill: { label: "Mã vận đơn", get: (o) => o.billCode },
      tracking: { label: "Tracking", get: (o) => o.trackingNumber },
      route: { label: "Tuyến", get: (o) => o.routeCode },
      iso2: { label: "Điểm đến", get: (o) => o.destinationIso2 },
      status: { label: "Trạng thái", get: (o) => o.status },
      date: { label: isDraftTab ? "Ngày gửi đơn" : "Ngày gửi hàng", get: (o) => (o.kind === "draft" ? dtVi(o.date) : viDate(o.date)) },
      receiver: { label: "Người nhận", get: (o) => o.receiverName },
      pkgs: { label: "Số kiện", get: (o) => o.packageCount },
      actual: { label: "Cân thực", get: (o) => formatKg(o.actualWeight) },
      vol: { label: "Cân quy đổi", get: (o) => formatKg(o.volumetricWeight) },
      billed: { label: "Cân tính phí", get: (o) => formatKg(o.billedWeight) },
      amount: { label: "Thành tiền", get: (o) => (o.totalAmount === null ? "" : formatMoney(o.totalAmount)) },
      debt: { label: "Công nợ", get: (o) => o.debtStatus },
      note: { label: "Lý do", get: (o) => o.note },
    }),
    [isDraftTab],
  );

  const open = useCallback(async (row: PortalOrderRow) => {
    setLoading(`${row.kind}-${row.id}`);
    const r = await getPortalOrderAction(row.kind, row.id);
    setLoading(null);
    if (!r.ok) return setNotice({ tone: "danger", text: r.error });
    setOpened({ row, editable: r.editable, values: r.values, packages: r.packages });
  }, []);

  const columns = useMemo<ColumnDef<PortalOrderRow, unknown>[]>(
    () => [
      {
        id: "bill",
        header: "Mã vận đơn",
        meta: { width: 130, sortKey: "bill" },
        cell: ({ row: { original: o } }) => (
          <button type="button" onClick={() => open(o)} className="text-left font-medium text-primary hover:underline" disabled={loading !== null}>
            {o.billCode}
          </button>
        ),
      },
      { id: "tracking", header: "Tracking", meta: { sortKey: "tracking" }, cell: ({ row: { original: o } }) => <span className="font-mono text-xs whitespace-nowrap">{o.trackingNumber ?? ""}</span> },
      { id: "route", header: "Tuyến", meta: { sortKey: "route" }, accessorKey: "routeCode" },
      { id: "iso2", header: "Điểm đến", meta: { sortKey: "iso2" }, accessorKey: "destinationIso2" },
      { id: "status", header: "Trạng thái", meta: isDraftTab ? undefined : { sortKey: "status" }, cell: ({ row: { original: o } }) => <Badge tone={PORTAL_STATUS_TONE[o.status] ?? "muted"}>{o.status}</Badge> },
      {
        id: "date",
        header: isDraftTab ? "Ngày gửi đơn" : "Ngày gửi hàng",
        meta: { sortKey: "date" },
        cell: ({ row: { original: o } }) => <span className="whitespace-nowrap tabular-nums">{o.kind === "draft" ? dtVi(o.date) : viDate(o.date)}</span>,
      },
      { id: "receiver", header: "Người nhận", meta: { sortKey: "receiver" }, cell: ({ row: { original: o } }) => <span className="block max-w-40 truncate">{o.receiverName ?? "–"}</span> },
      { id: "pkgs", header: "Số kiện", meta: { align: "right", sortKey: "pkgs" }, cell: ({ row: { original: o } }) => <span className="tabular-nums">{o.packageCount}</span> },
      { id: "actual", header: "Cân thực", meta: { align: "right", sortKey: isDraftTab ? undefined : "actual" }, cell: ({ row: { original: o } }) => <span className="tabular-nums">{formatKg(o.actualWeight)}</span> },
      ...(isDraftTab
        ? [
            {
              header: filter.tab === "DA_LOAI" ? "Lý do" : "",
              id: "note",
              cell: ({ row: { original: o } }: { row: { original: PortalOrderRow } }) =>
                o.note ? <span className="text-xs text-muted-foreground">{o.note}</span> : o.editable ? <span className="text-xs text-muted-foreground">Sửa được</span> : null,
            } satisfies ColumnDef<PortalOrderRow, unknown>,
          ]
        : ([
            { id: "vol", header: "Quy đổi", meta: { align: "right", sortKey: "vol" }, cell: ({ row: { original: o } }) => <span className="tabular-nums">{formatKg(o.volumetricWeight)}</span> },
            { id: "billed", header: "Tính phí", meta: { align: "right", sortKey: "billed" }, cell: ({ row: { original: o } }) => <span className="font-medium tabular-nums">{formatKg(o.billedWeight)}</span> },
            { id: "amount", header: "Thành tiền", meta: { align: "right", sortKey: "amount" }, cell: ({ row: { original: o } }) => <span className="font-semibold tabular-nums">{formatMoney(o.totalAmount)}</span> },
            { id: "debt", header: "Công nợ", meta: { sortKey: "debt" }, cell: ({ row: { original: o } }) => <span className="whitespace-nowrap text-xs">{o.debtStatus}</span> },
          ] satisfies ColumnDef<PortalOrderRow, unknown>[])),
      {
        id: "edit",
        meta: { width: 44 },
        cell: ({ row: { original: o } }) =>
          o.editable && !props.viewAs ? (
            <Button variant="ghost" size="icon" onClick={() => open(o)} aria-label={`Sửa ${o.billCode}`} title="Sửa đơn">
              <Pencil />
            </Button>
          ) : null,
      },
    ],
    [isDraftTab, filter.tab, open, loading, props.viewAs],
  );

  const tabs: (PortalTab | undefined)[] = [undefined, ...PORTAL_TABS];
  const exportHref = `/api/portal/van-don${qs({})}`;

  return (
    <>
      <StatusTabs
        className="mb-3"
        items={tabs.map((t) => ({
          key: t ?? "all",
          label: t ? PORTAL_TAB_LABEL[t] : "Tất cả vận đơn",
          count: (t ? props.counts[t] : props.counts.ALL) ?? 0,
          tone: !t ? "all" : t === "CHO_XAC_NHAN" ? "warning" : t === "DA_LOAI" ? "danger" : STATUS_TONE[t],
          href: `/portal/van-don${qs({ tab: t })}`,
          active: filter.tab === t,
        }))}
      />

      <form className="mb-3 flex flex-wrap items-end gap-2" role="search">
        {filter.tab && <input type="hidden" name="tab" value={filter.tab} />}
        {filter.route && <input type="hidden" name="route" value={filter.route} />}
        {filter.iso2 && <input type="hidden" name="iso2" value={filter.iso2} />}
        {filter.sort && <input type="hidden" name="sort" value={filter.sort} />}
        {filter.sort && filter.dir === "asc" && <input type="hidden" name="dir" value="asc" />}
        {props.pageSize !== 100 && <input type="hidden" name="size" value={props.pageSize} />}
        <label className="grid gap-1 text-xs text-muted-foreground">
          Tìm mã vận đơn / tracking (nhiều mã: mỗi dòng 1 mã)
          <Textarea name="q" defaultValue={filter.q} rows={1} className="min-h-9 w-72 resize-y py-1.5 text-sm" placeholder="VD: SKL001" />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          {isDraftTab ? "Gửi đơn từ" : "Ngày gửi từ"}
          <Input type="date" name="from" defaultValue={filter.from} className="w-40" />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          đến
          <Input type="date" name="to" defaultValue={filter.to} className="w-40" />
        </label>
        <Button type="submit" variant="outline">
          <Search /> Lọc
        </Button>
        <ComboFilter key={`r-${filter.route ?? ""}`} label="Tuyến" value={filter.route} options={props.quick.routes} width={170} onChange={(v) => router.push(`/portal/van-don${qs({ route: v })}`)} />
        <ComboFilter key={`i-${filter.iso2 ?? ""}`} label="Điểm đến" value={filter.iso2} options={props.quick.iso2} width={140} onChange={(v) => router.push(`/portal/van-don${qs({ iso2: v })}`)} />
        {(filter.q || filter.from || filter.to || filter.route || filter.iso2) && (
          <Link href={`/portal/van-don${qs({ q: "", from: undefined, to: undefined, route: undefined, iso2: undefined })}`} className="inline-flex h-9 items-center gap-1 px-2 text-sm text-muted-foreground hover:underline">
            <X className="size-4" /> Bỏ lọc
          </Link>
        )}
        <div className="flex-1" />
        {pickedRows.length > 0 && (
          <span className="inline-flex h-9 items-center gap-2 text-sm text-muted-foreground">
            Đã chọn <b className="text-foreground">{pickedRows.length}</b>
            <Button type="button" variant="ghost" size="sm" onClick={clearSelection}>
              Bỏ chọn
            </Button>
          </span>
        )}
        <Button
          type="button"
          variant="outline"
          title="Hoặc nhấp chuột phải vào một ô"
          onClick={(e) => {
            e.stopPropagation();
            const r = e.currentTarget.getBoundingClientRect();
            setBox(boxAt<PortalOrderRow>(r.left, r.bottom + 4, null, "bill"));
          }}
        >
          <Copy /> Sao chép <ChevronDown />
        </Button>
        {!isDraftTab && (
          <a href={exportHref} className="inline-flex h-9 items-center gap-1 rounded-md border px-3 text-sm hover:bg-accent" title="Tải các vận đơn theo bộ lọc đang xem">
            <Download className="size-4" /> Tải Excel
          </a>
        )}
      </form>

      {props.notFound.length > 0 && (
        <Alert tone="warning" className="mb-3">
          Không tìm thấy {props.notFound.length} mã: <span className="font-mono text-xs">{props.notFound.slice(0, 50).join(", ")}{props.notFound.length > 50 ? "…" : ""}</span>
        </Alert>
      )}
      {notice && (
        <Alert tone={notice.tone} className="mb-3">
          {notice.text}
        </Alert>
      )}

      <DataTable
        columns={columns}
        data={props.rows}
        total={props.total}
        page={props.page}
        pageSize={props.pageSize}
        empty={isDraftTab ? "Không có đơn." : "Chưa có vận đơn phù hợp."}
        freeze={1}
        sizeable
        selection={{ getRowId: rowKey, selected, onChange: onSelect }}
        onRowContextMenu={(row, e) => {
          e.preventDefault();
          setBox(boxAt(e.clientX, e.clientY, row, colFromEvent(e)));
        }}
        footer={
          props.totals && props.totals.orders > 0 ? (
            <span className="text-sm">
              Tổng {props.totals.orders.toLocaleString("vi-VN")} đơn · {props.totals.pieces.toLocaleString("vi-VN")} kiện · {formatKg(props.totals.billed)} kg tính phí ·{" "}
              <b>{formatMoney(props.totals.amount)} đ</b>
            </span>
          ) : undefined
        }
      />

      <p className="mt-2 text-xs text-muted-foreground">
        Nhấp chuột phải vào một ô để sao chép giá trị cột đó (dòng này / các dòng đã chọn / mã đơn &amp; tracking) · tích ô đầu dòng để chọn nhiều đơn.
      </p>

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

      <Dialog
        open={opened !== null}
        onOpenChange={(o) => !o && setOpened(null)}
        title={opened ? `${opened.editable ? "Sửa" : "Chi tiết"} ${opened.row.kind === "draft" ? "đơn" : "vận đơn"} ${opened.row.billCode}` : ""}
        description={opened ? `Trạng thái: ${opened.row.status}` : undefined}
        className="max-w-4xl"
      >
        {opened && (
          <div className="grid gap-3">
            <PortalOrderForm
              key={`${opened.row.kind}-${opened.row.id}`}
              routes={props.routes}
              mode={opened.row.kind}
              id={opened.row.id}
              initial={{ values: opened.values, packages: opened.packages }}
              readOnly={opened.editable ? false : props.viewAs ? "Bạn đang xem cổng với tư cách khách hàng — chỉ xem." : true}
              onDone={(msg) => {
                setOpened(null);
                if (msg) {
                  setNotice({ tone: "success", text: msg });
                  router.refresh();
                }
              }}
            />
            {opened.row.kind === "draft" && opened.editable && (
              <form
                action={cancelAction}
                onSubmit={(e) => {
                  if (!confirm(`Hủy đơn ${opened.row.billCode}? Đơn sẽ không được gửi cho SkyLane nữa.`)) e.preventDefault();
                }}
                className="border-t pt-3"
              >
                <input type="hidden" name="id" value={opened.row.id} />
                <Button type="submit" variant="destructive" size="sm" disabled={cancelling}>
                  {cancelling ? "Đang hủy…" : "Hủy đơn này"}
                </Button>
              </form>
            )}
          </div>
        )}
      </Dialog>
    </>
  );
}
