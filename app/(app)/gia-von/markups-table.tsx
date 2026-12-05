"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Alert, Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import { markupFor } from "@/lib/pricing/capital";
import { viDate } from "@/lib/pricing/versioning";
import { applyMarkupAction, deleteMarkupAction } from "@/lib/pricing/capital-actions";

type Markup = { id: number; routeCode: string; pct: string; effectiveFrom: string; effectiveTo: string | null };
const pctText = (v: string | number) => `+${Number(v).toLocaleString("vi-VN")}%`;
const pctInput = (v: string | number) => String(Number(v)).replace(".", ",");

/** Giá vốn: % nâng theo tuyến giá gốc, theo khoảng thời gian; lịch sử gọn theo tuyến (mở / thu gọn), sửa / xóa % các mốc cũ */
export function MarkupsTable({ routes, markups, today, canEdit }: { routes: { code: string; name: string; service: string }[]; markups: Markup[]; today: string; canEdit: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<Record<string, { from: string; to: string; pct: string }>>({});

  const run = (fn: () => ReturnType<typeof applyMarkupAction>) =>
    start(async () => {
      const r = await fn();
      if (!r) return;
      setMsg(r.ok ? { ok: true, text: r.message ?? "Đã lưu." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  const toggle = (code: string) => setOpen((s) => (s.has(code) ? (s.delete(code), new Set(s)) : new Set(s).add(code)));
  const allOpen = routes.length > 0 && routes.every((r) => open.has(r.code));
  const status = (m: Markup): [string, "info" | "muted" | "success"] =>
    m.effectiveFrom > today ? ["Sắp áp dụng", "info"] : m.effectiveTo && m.effectiveTo < today ? ["Đã qua", "muted"] : ["Đang áp dụng", "success"];

  return (
    <>
      {msg && <Alert tone={msg.ok ? "success" : "danger"} className="mb-3">{msg.text}</Alert>}
      <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
        <span>{routes.length} tuyến · bấm vào tuyến để xem lịch sử{canEdit && ", sửa % hoặc thêm khoảng áp dụng"}</span>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setOpen(allOpen ? new Set() : new Set(routes.map((r) => r.code)))}>
          {allOpen ? "Thu gọn tất cả" : "Mở tất cả"}
        </Button>
      </div>
      <Table>
        <THead>
          <TR className="hover:bg-transparent">
            <TH>Tuyến giá gốc</TH>
            <TH>Dịch vụ</TH>
            <TH className="text-right">% đang áp dụng</TH>
            <TH>Sắp tới</TH>
            <TH className="text-right">Lịch sử</TH>
          </TR>
        </THead>
        <TBody>
          {routes.map((r) => {
            const hist = markups.filter((m) => m.routeCode === r.code).sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : -1));
            const cur = markupFor(markups, r.code, today);
            const next = [...hist].reverse().find((m) => m.effectiveFrom > today);
            const isOpen = open.has(r.code);
            const d = draft[r.code] ?? { from: today, to: "", pct: "" };
            return (
              <Fragment key={r.code}>
                <TR className={`cursor-pointer ${isOpen ? "bg-muted/50" : ""}`} onClick={() => toggle(r.code)}>
                  <TD>
                    <span className="inline-flex items-center gap-1 font-medium">
                      {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                      <span title={r.name !== r.code ? `Mã tuyến: ${r.code}` : undefined}>{r.name}</span>
                    </span>
                  </TD>
                  <TD>
                    <Badge tone="info">{r.service}</Badge>
                  </TD>
                  <TD className="text-right text-base font-semibold tabular-nums">{cur === null ? <span className="text-sm font-normal text-muted-foreground">Chưa đặt (0%)</span> : pctText(cur)}</TD>
                  <TD className="text-xs">
                    {next ? (
                      <>
                        Từ {viDate(next.effectiveFrom)}: <b>{pctText(next.pct)}</b>
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TD>
                  <TD className="text-right text-xs text-muted-foreground tabular-nums">{hist.length} mốc</TD>
                </TR>
                {isOpen &&
                  hist.map((m) => {
                    const [label, tone] = status(m);
                    const key = String(m.id);
                    return (
                      <TR key={m.id} className="bg-muted/20 text-sm">
                        <TD className="pl-9 tabular-nums">
                          {viDate(m.effectiveFrom)} → {m.effectiveTo ? viDate(m.effectiveTo) : "không thời hạn"}
                        </TD>
                        <TD>
                          <Badge tone={tone}>{label}</Badge>
                        </TD>
                        <TD className="text-right">
                          {canEdit ? (
                            <span className="inline-flex items-center gap-1">
                              <Input
                                value={edits[key] ?? pctInput(m.pct)}
                                onChange={(e) => setEdits((x) => ({ ...x, [key]: e.target.value }))}
                                inputMode="decimal"
                                className="h-8 w-20 text-right"
                                aria-label={`% nâng ${viDate(m.effectiveFrom)}`}
                              />
                              %
                            </span>
                          ) : (
                            <b>{pctText(m.pct)}</b>
                          )}
                        </TD>
                        <TD colSpan={2}>
                          {canEdit && (
                            <span className="flex justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={pending}
                                onClick={() => run(() => applyMarkupAction({ routeCode: r.code, from: m.effectiveFrom, to: m.effectiveTo ?? "", pct: edits[key] ?? pctInput(m.pct) }))}
                              >
                                Lưu %
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={pending}
                                title="Xóa mốc — khoảng này về 0%"
                                onClick={() => confirm(`Xóa mốc ${viDate(m.effectiveFrom)} của ${r.name}? Khoảng này sẽ về 0%.`) && run(() => deleteMarkupAction(m.id))}
                              >
                                Xóa
                              </Button>
                            </span>
                          )}
                        </TD>
                      </TR>
                    );
                  })}
                {isOpen && !hist.length && (
                  <TR className="bg-muted/20">
                    <TD colSpan={5} className="pl-9 text-sm text-muted-foreground">
                      Chưa có mốc nào (đang tính 0%).
                    </TD>
                  </TR>
                )}
                {isOpen && canEdit && (
                  <TR className="bg-primary/5">
                    <TD colSpan={2} className="pl-9">
                      <span className="flex flex-wrap items-center gap-1">
                        <Input type="date" value={d.from} onChange={(e) => setDraft((x) => ({ ...x, [r.code]: { ...d, from: e.target.value } }))} className="h-8 w-36" aria-label="Từ ngày" />
                        →
                        <Input
                          type="date"
                          value={d.to}
                          onChange={(e) => setDraft((x) => ({ ...x, [r.code]: { ...d, to: e.target.value } }))}
                          className="h-8 w-36"
                          aria-label="Đến ngày (trống = không thời hạn)"
                          title="Để trống = không thời hạn"
                        />
                      </span>
                    </TD>
                    <TD className="text-right">
                      <span className="inline-flex items-center gap-1">
                        <Input value={d.pct} placeholder="%" onChange={(e) => setDraft((x) => ({ ...x, [r.code]: { ...d, pct: e.target.value } }))} inputMode="decimal" className="h-8 w-20 text-right" aria-label="% nâng" />%
                      </span>
                    </TD>
                    <TD colSpan={2} className="text-right">
                      <Button size="sm" disabled={pending} onClick={() => run(() => applyMarkupAction({ routeCode: r.code, from: d.from, to: d.to, pct: d.pct }))}>
                        + Áp dụng
                      </Button>
                    </TD>
                  </TR>
                )}
              </Fragment>
            );
          })}
        </TBody>
      </Table>
      {canEdit && <p className="mt-2 text-xs text-muted-foreground">Khoảng mới ghi đè các mốc cũ giao nhau (mốc cũ được cắt ngắn / tách đôi). Để trống “đến ngày” = áp dụng không thời hạn.</p>}
    </>
  );
}
