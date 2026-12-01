"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, PencilLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import { formatKg } from "@/lib/labels";
import { formatMoney } from "@/lib/utils";
import { planPriceEdits, type PriceCell } from "@/lib/pricing/price-edit";
import { updateVersionPricesAction } from "@/lib/pricing/actions";

type Zone = { id: number; zoneCode: string; countries: string[] };
type Matrix = { id: number; zoneId: number; weightMax: string; price: string };
type PerKg = { id: number; zoneId: number; weightMin: string; weightMax: string | null; unitPrice: string };

/**
 * Ma trận & đơn giá/kg của 1 phiên bản. Người có quyền bấm "Sửa giá" để sửa trực tiếp từng ô;
 * lưu → tính lại đơn CHƯA khóa giá trong hiệu lực, đơn đã khóa giá giữ nguyên.
 */
export function PriceTables(props: {
  versionId: number;
  currency: "VND" | "USD";
  mixedMode: boolean;
  zones: Zone[];
  matrix: Matrix[];
  perKg: PerKg[];
  canEdit: boolean;
  impact: { unlocked: number; locked: number };
}) {
  const { zones, matrix, perKg, currency } = props;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const weights = useMemo(() => [...new Set(matrix.map((t) => t.weightMax))].sort((a, b) => Number(a) - Number(b)), [matrix]);
  const matrixAt = useMemo(() => new Map(matrix.map((t) => [`${t.zoneId}|${t.weightMax}`, t])), [matrix]);
  const rangeKey = (t: { weightMin: string; weightMax: string | null }) => `${t.weightMin}|${t.weightMax ?? ""}`;
  const ranges = useMemo(() => [...new Map(perKg.map((t) => [rangeKey(t), t])).values()].sort((a, b) => Number(a.weightMin) - Number(b.weightMin)), [perKg]);
  const perKgAt = useMemo(() => new Map(perKg.map((t) => [`${t.zoneId}|${rangeKey(t)}`, t])), [perKg]);
  const cells = useMemo<PriceCell[]>(
    () => [...matrix.map((t) => ({ key: `m:${t.id}`, label: "", current: t.price })), ...perKg.map((t) => ({ key: `k:${t.id}`, label: "", current: t.unitPrice }))],
    [matrix, perKg],
  );
  const plan = useMemo(() => planPriceEdits(cells, values, currency), [cells, values, currency]);

  const show = (v: string) => (currency === "VND" ? Number(v).toLocaleString("vi-VN") : String(Number(v)));
  const begin = () => {
    setValues(Object.fromEntries(cells.map((c) => [c.key, show(String(c.current))])));
    setMsg(null);
    setEditing(true);
  };
  const save = () =>
    start(async () => {
      const changed = Object.fromEntries(plan.changes.map((c) => [c.key, values[c.key]]));
      const r = await updateVersionPricesAction(props.versionId, changed);
      if (!r) return;
      if (!r.ok) return setMsg({ tone: "danger", text: r.error });
      setMsg({ tone: "success", text: r.message ?? "Đã lưu." });
      setEditing(false);
      router.refresh();
    });

  const cell = (t: { id: number } | undefined, prefix: "m" | "k", current?: string) => {
    if (!t) return <span className="text-muted-foreground">–</span>;
    if (!editing) return formatMoney(current!, currency);
    const key = `${prefix}:${t.id}`;
    const changed = plan.changes.some((c) => c.key === key);
    return (
      <input
        value={values[key] ?? ""}
        onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
        inputMode="decimal"
        aria-label="Giá"
        title={plan.errors[key] ?? (changed ? `Cũ: ${formatMoney(current!, currency)}` : undefined)}
        className={`h-7 w-28 rounded border px-1.5 text-right tabular-nums outline-none focus:ring-2 focus:ring-ring ${plan.errors[key] ? "border-destructive bg-red-50" : changed ? "border-amber-500 bg-amber-50" : "bg-background"}`}
      />
    );
  };

  return (
    <div className="grid gap-3">
      {props.canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          {!editing ? (
            <Button variant="outline" onClick={begin}>
              <PencilLine /> Sửa giá
            </Button>
          ) : (
            <>
              <Button onClick={save} disabled={pending || plan.changes.length === 0 || Object.keys(plan.errors).length > 0}>
                {pending ? "Đang lưu…" : `Lưu ${plan.changes.length} ô thay đổi`}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => setEditing(false)}>
                Hủy sửa
              </Button>
            </>
          )}
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="size-3.5" /> Lưu sẽ tính lại <b className="text-foreground">{props.impact.unlocked.toLocaleString("vi-VN")}</b> đơn chưa khóa giá thuộc phiên bản này;{" "}
            <b className="text-foreground">{props.impact.locked.toLocaleString("vi-VN")}</b> đơn đã khóa giá giữ nguyên.
          </span>
        </div>
      )}
      {editing && Object.keys(plan.errors).length > 0 && <Alert tone="danger">{Object.keys(plan.errors).length} ô giá chưa hợp lệ (viền đỏ) — {currency === "VND" ? "nhập số nguyên VND, vd 250.000" : "nhập số USD, vd 12,5"}.</Alert>}
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      {weights.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">
            Ma trận — giá trọn mốc ({currency}){props.mixedMode && <span className="font-normal text-muted-foreground"> · áp dụng tới 20 kg</span>}
          </h2>
          <Table>
            <THead>
              <TR className="hover:bg-transparent">
                <TH className="sticky left-0 bg-muted">Mốc ≤ kg</TH>
                {zones.map((z) => (
                  <TH key={z.id} className="text-right" title={z.countries.join(", ")}>
                    {z.zoneCode}
                    <span className="block font-normal">{z.countries.length > 3 ? `${z.countries.slice(0, 3).join(", ")}…` : z.countries.join(", ")}</span>
                  </TH>
                ))}
              </TR>
            </THead>
            <TBody>
              {weights.map((w) => (
                <TR key={w}>
                  <TD className="sticky left-0 bg-card font-medium tabular-nums">{formatKg(w)}</TD>
                  {zones.map((z) => {
                    const t = matrixAt.get(`${z.id}|${w}`);
                    return (
                      <TD key={z.id} className="text-right tabular-nums">
                        {cell(t, "m", t?.price)}
                      </TD>
                    );
                  })}
                </TR>
              ))}
            </TBody>
          </Table>
        </section>
      )}

      {ranges.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Theo kg — đơn giá / kg ({currency})</h2>
          <Table>
            <THead>
              <TR className="hover:bg-transparent">
                <TH className="sticky left-0 bg-muted">Khoảng cân</TH>
                {zones.map((z) => (
                  <TH key={z.id} className="text-right">
                    {z.zoneCode}
                  </TH>
                ))}
              </TR>
            </THead>
            <TBody>
              {ranges.map((r) => (
                <TR key={rangeKey(r)}>
                  <TD className="sticky left-0 bg-card font-medium whitespace-nowrap">
                    &gt; {formatKg(r.weightMin)} {r.weightMax ? `– ${formatKg(r.weightMax)}` : "trở lên"} kg
                  </TD>
                  {zones.map((z) => {
                    const t = perKgAt.get(`${z.id}|${rangeKey(r)}`);
                    return (
                      <TD key={z.id} className="text-right tabular-nums">
                        {cell(t, "k", t?.unitPrice)}
                      </TD>
                    );
                  })}
                </TR>
              ))}
            </TBody>
          </Table>
        </section>
      )}
    </div>
  );
}
