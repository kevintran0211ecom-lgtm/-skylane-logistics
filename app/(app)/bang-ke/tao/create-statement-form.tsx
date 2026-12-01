"use client";

import { useActionState, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Copy, FileSpreadsheet, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Alert, Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import { createStatementAction } from "@/lib/statements/actions";
import type { UnbilledOrder } from "@/lib/statements/service";
import { submitWithoutReset } from "@/lib/form-submit";
import { viDate } from "@/lib/pricing/versioning";
import { formatKg } from "@/lib/labels";
import { formatMoney } from "@/lib/utils";
import { sumOrders, type OrderTotals } from "@/lib/orders/totals";
import { boxAt, colFromEvent, CopyBox, type CopyBoxState } from "@/components/copy-box";
import type { CopyColumns } from "@/lib/copy-box";
import { routeLabelOf } from "@/lib/catalog/route-alias";

const totalsOf = (list: UnbilledOrder[]) =>
  sumOrders(list.map((o) => ({ packageCount: o.packageCount, actualWeight: "0", billedWeight: o.billedWeight, shippedWeight: "0", costAmount: "0", sellAmount: o.totalAmount ?? "0" })));

/** Thanh tổng hợp: số đơn, kiện, cân tính phí, tổng tiền (+ đơn chưa có giá) */
function SumLine({ label, t, noPrice, strong }: { label: string; t: OrderTotals; noPrice: number; strong?: boolean }) {
  const item = (k: string, v: string, tone = "text-foreground") => (
    <span className="whitespace-nowrap">
      {k}: <b className={`tabular-nums ${tone}`}>{v}</b>
    </span>
  );
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-0.5 ${strong ? "text-sm font-medium" : "text-xs text-muted-foreground"}`}>
      <b className="min-w-20 text-foreground">{label}:</b>
      {item("Số đơn", t.orders.toLocaleString("vi-VN"))}
      {item("Số kiện", t.packages.toLocaleString("vi-VN"))}
      {item("Cân tính phí", `${formatKg(t.billedWeight)} kg`)}
      {item("Tổng tiền", `${formatMoney(t.sellAmount)} VND`, "text-primary")}
      {noPrice > 0 && item("Chưa có giá", String(noPrice), "text-amber-700")}
    </div>
  );
}

export function CreateStatementForm({
  customer,
  names,
  routeLabels,
  orders,
  from,
  to,
  preselectAll = false,
}: {
  /** null = tất cả khách hàng → mỗi khách 1 bảng kê */
  customer: { code: string; name: string } | null;
  names: Record<string, string>;
  /** Tên tuyến khách thấy { mã thật: tên } */
  routeLabels: Record<string, string>;
  orders: UnbilledOrder[];
  from?: string;
  to?: string;
  /** Tra theo mã: chọn sẵn mọi đơn đủ điều kiện (mặc định chỉ chọn đơn đã có giá) */
  preselectAll?: boolean;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(createStatementAction, null);
  const [selected, setSelected] = useState<Set<number>>(() => new Set(orders.filter((o) => preselectAll || Number(o.totalAmount) > 0).map((o) => o.id)));
  useEffect(() => {
    if (state?.ok && state.data) router.push(state.data.id ? `/bang-ke/${state.data.id}` : "/bang-ke");
  }, [state, router]);

  const picked = useMemo(() => orders.filter((o) => selected.has(o.id)), [orders, selected]);
  const pickedTotals = useMemo(() => totalsOf(picked), [picked]);
  // Xem trước các bảng kê sẽ tạo (mỗi khách 1 bảng kê)
  const plan = useMemo(() => {
    const m = new Map<string, UnbilledOrder[]>();
    for (const o of picked) m.set(o.customerCode, [...(m.get(o.customerCode) ?? []), o]);
    return [...m].map(([code, list]) => ({ code, t: totalsOf(list) }));
  }, [picked]);
  const listTotals = useMemo(() => totalsOf(orders), [orders]);
  const noPrice = (list: UnbilledOrder[]) => list.filter((o) => Number(o.totalAmount) === 0).length;
  const allOn = orders.length > 0 && selected.size === orders.length;
  // ---- Hộp công cụ sao chép (giống Vận đơn nội bộ & cổng KH)
  const [box, setBox] = useState<CopyBoxState<UnbilledOrder> | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const closeBox = useCallback(() => setBox(null), []);
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice({ tone: "success", text: `Đã sao chép ${what}.` });
    } catch {
      setNotice({ tone: "danger", text: "Trình duyệt chặn sao chép — hãy cho phép quyền clipboard." });
    }
  };
  const copyCols = useMemo<CopyColumns<UnbilledOrder>>(
    () => ({
      bill: { label: "Mã vận đơn", get: (o) => o.billCode },
      tracking: { label: "Tracking", get: (o) => o.trackingNumber },
      customer: { label: "Mã KH", get: (o) => o.customerCode },
      date: { label: "Ngày gửi", get: (o) => viDate(o.pricingDate) },
      iso2: { label: "Điểm đến", get: (o) => o.destinationIso2 },
      receiver: { label: "Người nhận", get: (o) => o.receiverName },
      pkgs: { label: "Số kiện", get: (o) => o.packageCount },
      billed: { label: "Cân tính phí", get: (o) => formatKg(o.billedWeight) },
      route: { label: "Tuyến", get: (o) => routeLabelOf(routeLabels, o.routeCode) },
      status: { label: "Trạng thái", get: (o) => o.status },
      amount: { label: "Chi phí", get: (o) => (Number(o.totalAmount) ? formatMoney(o.totalAmount) : "") },
    }),
    [routeLabels],
  );
  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  if (orders.length === 0) {
    return <Alert tone="info">Không có vận đơn chưa lên bảng kê{customer ? ` của ${customer.code}` : ""} trong khoảng thời gian đã chọn.</Alert>;
  }

  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-3">
      <input type="hidden" name="customerCode" value={customer?.code ?? ""} />
      <input type="hidden" name="orderIds" value={[...selected].join(",")} />
      <input type="hidden" name="from" value={from ?? ""} />
      <input type="hidden" name="to" value={to ?? ""} />

      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3">
        <div className="grid gap-1">
          <SumLine label="Đã chọn" t={pickedTotals} noPrice={noPrice(picked)} strong />
          <SumLine label="Danh sách" t={listTotals} noPrice={noPrice(orders)} />
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            title="Hoặc nhấp chuột phải vào một ô"
            onClick={(e) => {
              e.stopPropagation();
              const r = e.currentTarget.getBoundingClientRect();
              setBox(boxAt<UnbilledOrder>(r.left, r.bottom + 4, null, "bill"));
            }}
          >
            <Copy /> Sao chép <ChevronDown />
          </Button>
          <Input name="note" placeholder="Ghi chú bảng kê (tuỳ chọn)" className="w-64" />
          <Button type="submit" disabled={pending || picked.length === 0}>
            <FileSpreadsheet />{" "}
            {pending ? "Đang tạo…" : plan.length > 1 ? `Tạo ${plan.length} bảng kê (${picked.length} đơn)` : `Tạo bảng kê (${picked.length})`}
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {plan.length > 1 ? (
          <>
            Sẽ tạo <b>{plan.length} bảng kê</b> (mỗi khách 1 bảng kê):{" "}
            {plan.map((p) => `${p.code} (${p.t.orders} đơn · ${formatMoney(p.t.sellAmount)})`).join(", ")}.
          </>
        ) : (
          <>
            Tên bảng kê:{" "}
            <span className="font-medium">
              {customer?.name ?? names[plan[0]?.code] ?? "Tên khách"} - {customer?.code ?? plan[0]?.code ?? "Mã KH"} - SKLddMMyyXXXX
            </span>
            .
          </>
        )}{" "}
        Sau khi tạo, công nợ các đơn chuyển sang “xuất bảng kê” và giá được khóa cứng.
      </p>
      {state && !state.ok && <Alert tone="danger">{state.error}</Alert>}
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

      <Table stickyHead wrapClassName="max-h-[calc(100vh-260px)] min-h-60">
        <THead>
          <TR className="hover:bg-transparent">
            <TH className="w-9">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                aria-label="Chọn tất cả"
                checked={allOn}
                ref={(el) => {
                  if (el) el.indeterminate = selected.size > 0 && !allOn;
                }}
                onChange={() => setSelected(allOn ? new Set() : new Set(orders.map((o) => o.id)))}
              />
            </TH>
            {!customer && <TH>Khách hàng</TH>}
            <TH>Ngày gửi</TH>
            <TH>Mã vận đơn</TH>
            <TH>Tracking</TH>
            <TH>Đến</TH>
            <TH>Người nhận</TH>
            <TH className="text-right">Kiện</TH>
            <TH className="text-right">Cân tính phí</TH>
            <TH>Tuyến</TH>
            <TH>Trạng thái</TH>
            <TH className="text-right">Chi phí (VND)</TH>
          </TR>
        </THead>
        <TBody>
          {orders.map((o) => (
            <TR
              key={o.id}
              className={selected.has(o.id) ? "bg-primary/5" : undefined}
              onClick={() => toggle(o.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                setBox(boxAt(e.clientX, e.clientY, o, colFromEvent(e)));
              }}
            >
              <TD>
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={selected.has(o.id)}
                  onChange={() => toggle(o.id)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Chọn ${o.billCode}`}
                />
              </TD>
              {!customer && (
                <TD data-col="customer" className="whitespace-nowrap" title={names[o.customerCode]}>
                  <b>{o.customerCode}</b>
                </TD>
              )}
              <TD data-col="date" className="whitespace-nowrap tabular-nums">{viDate(o.pricingDate)}</TD>
              <TD data-col="bill" className="font-medium">
                <span className="flex items-center gap-1">
                  {o.billCode}
                  {o.priceLocked && <Lock className="size-3 text-muted-foreground" />}
                </span>
              </TD>
              <TD data-col="tracking" className="text-muted-foreground">{o.trackingNumber}</TD>
              <TD data-col="iso2">{o.destinationIso2}</TD>
              <TD data-col="receiver" className="max-w-40 truncate">{o.receiverName}</TD>
              <TD data-col="pkgs" className="text-right tabular-nums">{o.packageCount}</TD>
              <TD data-col="billed" className="text-right tabular-nums">{formatKg(o.billedWeight)}</TD>
              <TD data-col="route" title={routeLabels[o.routeCode] ? `Mã tuyến thật: ${o.routeCode}` : undefined}>
                {routeLabelOf(routeLabels, o.routeCode)}
              </TD>
              <TD data-col="status">
                <Badge tone="muted">{o.status}</Badge>
              </TD>
              <TD data-col="amount" className={Number(o.totalAmount) ? "text-right font-medium tabular-nums" : "text-right text-amber-700"}>
                {Number(o.totalAmount) ? formatMoney(o.totalAmount) : "Chưa có giá"}
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
      <p className="text-xs text-muted-foreground">
        Nhấp chuột phải vào một ô để sao chép giá trị cột đó (dòng này / các dòng đã chọn / mã đơn &amp; tracking) · bấm vào dòng để chọn / bỏ chọn.
      </p>
      <CopyBox
        state={box}
        onClose={closeBox}
        columns={copyCols}
        selected={picked}
        billOf={(o) => o.billCode}
        trackingOf={(o) => o.trackingNumber}
        onCopy={copy}
        onClear={() => setSelected(new Set())}
      />
    </form>
  );
}
