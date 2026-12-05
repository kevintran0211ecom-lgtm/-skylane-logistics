"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnDef, RowSelectionState } from "@tanstack/react-table";
import { CheckCheck, ChevronDown, Copy, FilePlus2, Link2, RefreshCw, RotateCcw, Search, Upload, X, XCircle } from "lucide-react";
import { TemplateLinkForm } from "./template-link-form";
import { DataTable } from "@/components/data-table";
import { boxAt, colFromEvent, CopyBox, type CopyBoxState } from "@/components/copy-box";
import type { CopyColumns } from "@/lib/copy-box";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { confirmDraftsAction, rejectDraftsAction, restoreDraftsAction } from "@/lib/orders/draft-actions";
import type { DraftRow, DraftStatus } from "@/lib/orders/drafts-service";
import { submitWithoutReset } from "@/lib/form-submit";
import { formatKg } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { CustomerOption, RouteOption } from "../don-hang/orders-view";
import { CreateOrderForm } from "./create-order-form";
import { ImportOrdersForm } from "./import-orders-form";
import { routeLabelOf } from "@/lib/catalog/route-alias";
import { routeNameOf } from "@/lib/catalog/route-name";

const TABS: { key: DraftStatus; label: string }[] = [
  { key: "CHO_XAC_NHAN", label: "Chờ xác nhận" },
  { key: "DA_XAC_NHAN", label: "Đã xác nhận" },
  { key: "DA_LOAI", label: "Đã loại" },
];
const SOURCE_TONE = { MANUAL: "muted", IMPORT: "info", SYNC: "success", PORTAL: "warning" } as const;
const SOURCE_TEXT = { MANUAL: "Nhập tay", IMPORT: "Excel", SYNC: "Google Sheet", PORTAL: "Cổng KH" } as const;
const dt = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Saigon", dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "–";

export function DraftsView(props: {
  rows: DraftRow[];
  total: number;
  counts: Partial<Record<DraftStatus, number>>;
  status: DraftStatus;
  q: string;
  customerCode: string;
  page: number;
  pageSize: number;
  routes: RouteOption[];
  /** Tên tuyến khách thấy { mã thật: tên } */
  routeLabels: Record<string, string>;
  /** Mã tuyến → tên tuyến nội bộ */
  routeNames: Record<string, string>;
  customers: CustomerOption[];
  masterSheetUrl?: string | null;
  canManage: boolean;
  /** Nhập tay / Import Excel (Sale: chỉ khách mình) */
  canCreate?: boolean;
}) {
  const [selected, setSelected] = useState<RowSelectionState>({});
  const [dialog, setDialog] = useState<"create" | "file" | "sheet" | "reject" | "template" | null>(null);
  const [confirmState, confirmAction, confirming] = useActionState(confirmDraftsAction, null);
  const [restoreState, restoreAction, restoring] = useActionState(restoreDraftsAction, null);
  const [rejectState, rejectAction, rejecting] = useActionState(rejectDraftsAction, null);
  const ids = Object.keys(selected).filter((k) => selected[k]);
  // Dữ liệu các dòng đã chọn (giữ qua các trang) để sao chép
  const [picked, setPicked] = useState<Record<string, DraftRow>>({});
  const onSelect = (s: RowSelectionState) => {
    setPicked((prev) => {
      const next: Record<string, DraftRow> = {};
      for (const k of Object.keys(s)) if (s[k]) next[k] = props.rows.find((r) => String(r.id) === k) ?? prev[k];
      return next;
    });
    setSelected(s);
  };
  const pickedRows = ids.map((k) => picked[k]).filter(Boolean);
  const [box, setBox] = useState<CopyBoxState<DraftRow> | null>(null);
  const [copied, setCopied] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const closeBox = useCallback(() => setBox(null), []);
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied({ tone: "success", text: `Đã sao chép ${what}.` });
    } catch {
      setCopied({ tone: "danger", text: "Trình duyệt chặn sao chép — hãy cho phép quyền clipboard." });
    }
  };
  const copyCols = useMemo<CopyColumns<DraftRow>>(
    () => ({
      bill: { label: "Mã vận đơn", get: (d) => d.billCode },
      tracking: { label: "Tracking", get: (d) => d.data.trackingNumber },
      customer: { label: "Mã KH", get: (d) => d.customerCode },
      route: { label: "Tuyến", get: (d) => routeLabelOf(props.routeLabels, d.data.routeCode) },
      iso2: { label: "Điểm đến", get: (d) => d.data.destinationIso2 },
      receiver: { label: "Người nhận", get: (d) => d.data.receiverName },
      pkgs: { label: "Số kiện", get: (d) => d.data.packages.length },
      actual: { label: "Cân thực", get: (d) => formatKg(d.data.packages.reduce((t, p) => t + Number(p.actualWeight), 0).toFixed(3)) },
      source: { label: "Nguồn", get: (d) => SOURCE_TEXT[d.source] },
      created: { label: "Phát sinh", get: (d) => dt(d.data.createdAt ?? d.createdAt) },
      decided: { label: props.status === "DA_LOAI" ? "Đã loại lúc" : "Xác nhận lúc", get: (d) => dt(d.decidedAt) },
    }),
    [props.status, props.routeLabels],
  );
  const pending = props.status === "CHO_XAC_NHAN";
  const canSelect = props.canManage && props.status !== "DA_XAC_NHAN";

  useEffect(() => onSelect({}), [props.status, props.q, props.customerCode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (confirmState?.ok || restoreState?.ok) onSelect({});
  }, [confirmState, restoreState]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (rejectState?.ok) {
      onSelect({});
      setDialog(null);
    }
  }, [rejectState]);

  const href = (s: DraftStatus) => {
    const q = new URLSearchParams();
    if (s !== "CHO_XAC_NHAN") q.set("status", s);
    if (props.q) q.set("q", props.q);
    if (props.customerCode) q.set("kh", props.customerCode);
    return `/don-du-bao${q.size ? `?${q}` : ""}`;
  };

  const columns = useMemo<ColumnDef<DraftRow, unknown>[]>(
    () => [
      {
        id: "bill", header: "Mã vận đơn",
        meta: { width: 140 },
        cell: ({ row: { original: d } }) => (
          <div className="min-w-28">
            <span className="font-medium">{d.billCode}</span>
            {d.data.trackingNumber && <span className="block text-xs text-muted-foreground">{d.data.trackingNumber}</span>}
          </div>
        ),
      },
      {
        id: "customer", header: "Khách hàng",
        cell: ({ row: { original: d } }) => (
          <div>
            <span className="font-medium">{d.customerCode}</span>
            <span className="block max-w-36 truncate text-xs text-muted-foreground">{d.customerName}</span>
          </div>
        ),
      },
      {
        id: "route", header: "Tuyến vận chuyển",
        cell: ({ row: { original: d } }) => {
          const label = routeLabelOf(props.routeLabels, d.data.routeCode);
          return (
            <span className="whitespace-nowrap" title={label !== routeNameOf(props.routeNames, d.data.routeCode) ? `Tên tuyến nội bộ: ${routeNameOf(props.routeNames, d.data.routeCode)}` : undefined}>
              {label}
            </span>
          );
        },
      },
      {
        id: "assigned", header: "Tuyến chỉ định",
        cell: ({ row: { original: d } }) => {
          const asg = d.data.assignedRouteCode || d.data.routeCode;
          return <span className={`whitespace-nowrap ${asg !== d.data.routeCode ? "font-medium text-amber-700" : ""}`}>{routeNameOf(props.routeNames, asg)}</span>;
        },
      },
      { id: "iso2", header: "Đến", cell: ({ row: { original: d } }) => d.data.destinationIso2 },
      {
        id: "receiver", header: "Người nhận",
        cell: ({ row: { original: d } }) => (
          <div className="max-w-48">
            <span className="block truncate">{d.data.receiverName ?? "–"}</span>
            {d.data.goodsDescription && <span className="block truncate text-xs text-muted-foreground">{d.data.goodsDescription}</span>}
          </div>
        ),
      },
      { id: "pkgs", header: "Kiện", cell: ({ row: { original: d } }) => <span className="tabular-nums">{d.data.packages.length}</span> },
      {
        id: "actual", header: "Cân thực",
        cell: ({ row: { original: d } }) => {
          const kg = d.data.packages.reduce((t, p) => t + Number(p.actualWeight), 0);
          return <span className="tabular-nums">{kg ? formatKg(kg.toFixed(3)) : "–"}</span>;
        },
      },
      {
        id: "source", header: "Nguồn",
        cell: ({ row: { original: d } }) => (
          <span title={d.sourceLabel ?? undefined}>
            <Badge tone={SOURCE_TONE[d.source]}>{SOURCE_TEXT[d.source]}</Badge>
          </span>
        ),
      },
      {
        id: "created", header: "Phát sinh",
        cell: ({ row: { original: d } }) => <span className="whitespace-nowrap tabular-nums">{dt(d.data.createdAt ?? d.createdAt)}</span>,
      },
      ...(props.status === "CHO_XAC_NHAN"
        ? []
        : ([
            {
              id: "decided", header: props.status === "DA_LOAI" ? "Đã loại lúc" : "Xác nhận lúc",
              cell: ({ row: { original: d } }) => (
                <div className="whitespace-nowrap tabular-nums">
                  {dt(d.decidedAt)}
                  {d.rejectReason && <span className="block max-w-48 truncate text-xs text-muted-foreground">{d.rejectReason}</span>}
                </div>
              ),
            },
          ] satisfies ColumnDef<DraftRow, unknown>[])),
    ],
    [props.status, props.routeLabels],
  );

  const flash = [confirmState, restoreState, rejectState].find((s) => s);

  return (
    <>
      <nav className="mb-3 flex flex-wrap gap-1 border-b" aria-label="Lọc theo trạng thái">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={href(t.key)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm transition-colors",
              props.status === t.key ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label} <span className="text-xs tabular-nums">({(props.counts[t.key] ?? 0).toLocaleString("vi-VN")})</span>
          </Link>
        ))}
      </nav>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <form className="flex w-full max-w-xl gap-2" role="search">
          {props.status !== "CHO_XAC_NHAN" && <input type="hidden" name="status" value={props.status} />}
          <NativeSelect name="kh" defaultValue={props.customerCode} aria-label="Khách hàng" className="max-w-48">
            <option value="">Tất cả khách hàng</option>
            {props.customers.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.name}
              </option>
            ))}
          </NativeSelect>
          <Input name="q" defaultValue={props.q} placeholder="Mã vận đơn, mã/tên khách hàng" aria-label="Tìm kiếm" />
          <Button type="submit" variant="outline">
            <Search /> Tìm
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            title="Hoặc nhấp chuột phải vào một ô"
            onClick={(e) => {
              e.stopPropagation();
              const r = e.currentTarget.getBoundingClientRect();
              setBox(boxAt<DraftRow>(r.left, r.bottom + 4, null, "bill"));
            }}
          >
            <Copy /> Sao chép <ChevronDown />
          </Button>
          {props.canManage && (
            <>
              <Button variant="outline" onClick={() => setDialog("template")}>
                <Link2 /> Mẫu nhập đơn cho khách
              </Button>
              <Button variant="outline" onClick={() => setDialog("sheet")}>
                <RefreshCw /> Đồng bộ Google Sheet
              </Button>
            </>
          )}
          {(props.canCreate ?? props.canManage) && (
            <>
              <Button variant="outline" onClick={() => setDialog("file")}>
                <Upload /> Import Excel
              </Button>
              <Button onClick={() => setDialog("create")}>
                <FilePlus2 /> Nhập tay
              </Button>
            </>
          )}
        </div>
      </div>

      {canSelect && ids.length > 0 && (
        <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 shadow-sm">
          <span className="flex items-center gap-1 text-sm">
            Đã chọn <b className="tabular-nums">{ids.length}</b> đơn
            <Button variant="ghost" size="icon" onClick={() => onSelect({})} aria-label="Bỏ chọn">
              <X />
            </Button>
          </span>
          <div className="flex gap-2">
            {pending ? (
              <>
                <Button variant="outline" onClick={() => setDialog("reject")} disabled={confirming}>
                  <XCircle /> Loại
                </Button>
                <form onSubmit={submitWithoutReset(confirmAction)}>
                  <input type="hidden" name="ids" value={ids.join(",")} />
                  <Button type="submit" disabled={confirming}>
                    <CheckCheck /> {confirming ? "Đang chuyển & tính giá…" : `Xác nhận ${ids.length} đơn → Vận đơn`}
                  </Button>
                </form>
              </>
            ) : (
              <form onSubmit={submitWithoutReset(restoreAction)}>
                <input type="hidden" name="ids" value={ids.join(",")} />
                <Button type="submit" variant="outline" disabled={restoring}>
                  <RotateCcw /> Đưa về chờ xác nhận
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
      {copied && (
        <Alert tone={copied.tone} className="mb-3">
          {copied.text}
        </Alert>
      )}
      {flash && <Alert tone={flash.ok ? "success" : "danger"} className="mb-3">{flash.ok ? flash.message : flash.error}</Alert>}
      {confirmState?.ok && confirmState.data && confirmState.data.reprice.failed.length > 0 && (
        <Alert tone="warning" className="mb-3" title="Đã chuyển sang Vận đơn nhưng chưa tra được giá (kiểm tra bảng giá):">
          <ul className="mt-1 list-disc pl-5 text-xs">
            {confirmState.data.reprice.failed.slice(0, 20).map((f) => (
              <li key={f.billCode}>
                {f.billCode}: {f.message}
              </li>
            ))}
          </ul>
        </Alert>
      )}

      <DataTable
        columns={columns}
        data={props.rows}
        total={props.total}
        page={props.page}
        pageSize={props.pageSize}
        empty={pending ? "Không có đơn chờ xác nhận." : "Không có đơn."}
        freeze={1}
        selection={canSelect ? { getRowId: (r) => String(r.id), selected, onChange: onSelect } : undefined}
        onRowContextMenu={(row, e) => {
          e.preventDefault();
          setBox(boxAt(e.clientX, e.clientY, row, colFromEvent(e)));
        }}
      />
      <p className="mt-2 text-xs text-muted-foreground">Nhấp chuột phải vào một ô để sao chép giá trị cột đó (dòng này / các dòng đã chọn / mã đơn &amp; tracking).</p>
      <CopyBox
        state={box}
        onClose={closeBox}
        columns={copyCols}
        selected={pickedRows}
        billOf={(d) => d.billCode}
        trackingOf={(d) => d.data.trackingNumber ?? null}
        onCopy={copy}
        onClear={() => onSelect({})}
      />

      <Dialog open={dialog === "create"} onOpenChange={(o) => !o && setDialog(null)} title="Nhập tay đơn nội bộ" className="max-w-3xl">
        <CreateOrderForm routes={props.routes} customers={props.customers} onDone={() => setDialog(null)} />
      </Dialog>
      <Dialog
        open={dialog === "template"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Mẫu nhập đơn cho khách"
        description="File Excel mẫu riêng của khách, link mẫu Google Sheet và lưu link khách gửi lại để đồng bộ."
        className="max-w-2xl"
      >
        {dialog === "template" && <TemplateLinkForm customers={props.customers} masterSheetUrl={props.masterSheetUrl ?? null} onDone={() => setDialog(null)} />}
      </Dialog>
      <Dialog
        open={dialog === "file" || dialog === "sheet"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={dialog === "sheet" ? "Đồng bộ đơn từ Google Sheet của khách" : "Import đơn từ file Excel"}
        description="Đơn hợp lệ vào mục Chờ xác nhận; đơn trùng order_key (Mã KH|Mã vận đơn) tự động bị chặn."
        className="max-w-4xl"
      >
        {dialog && dialog !== "create" && dialog !== "reject" && (
          <ImportOrdersForm key={dialog} initialSource={dialog === "sheet" ? "SHEET" : "FILE"} customers={props.customers} onDone={() => setDialog(null)} />
        )}
      </Dialog>
      <Dialog open={dialog === "reject"} onOpenChange={(o) => !o && setDialog(null)} title={`Loại ${ids.length} đơn`} className="max-w-lg">
        <form onSubmit={submitWithoutReset(rejectAction)} className="grid gap-3">
          <input type="hidden" name="ids" value={ids.join(",")} />
          <p className="text-sm text-muted-foreground">Đơn bị loại không chuyển sang Vận đơn và không bị đồng bộ lại. Có thể đưa về chờ xác nhận ở tab “Đã loại”.</p>
          <Field label="Lý do" htmlFor="reason">
            <Textarea id="reason" name="reason" rows={3} placeholder="VD: khách hủy, nhập trùng…" />
          </Field>
          {rejectState && !rejectState.ok && <Alert tone="danger">{rejectState.error}</Alert>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialog(null)}>
              Không
            </Button>
            <Button type="submit" variant="destructive" disabled={rejecting}>
              Loại đơn
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
