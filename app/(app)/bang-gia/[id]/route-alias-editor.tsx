"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { EyeOff, PencilLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { setRouteCustomerNameAction } from "@/lib/catalog/actions";

/** Bảng giá bán: tên tuyến khách thấy (cổng khách hàng, bảng kê) thay cho mã tuyến thật */
export function RouteAliasEditor({ routeCode, customerName, canEdit }: { routeCode: string; customerName: string | null; canEdit: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(customerName ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const r = await setRouteCustomerNameAction(routeCode, value);
      if (!r) return;
      setMsg(r.ok ? { ok: true, text: r.message ?? "Đã lưu." } : { ok: false, text: r.error });
      if (r.ok) {
        setEditing(false);
        router.refresh();
      }
    });

  return (
    <div className="rounded-md border border-sky-200 bg-sky-50/60 p-3 dark:border-sky-900 dark:bg-sky-950/30">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <EyeOff className="size-3.5" /> Tên tuyến khách thấy (cổng khách hàng, đặt đơn, tra giá, file bảng kê) — khách không thấy mã tuyến thật <b>{routeCode}</b>
      </p>
      {!editing ? (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="font-medium">{customerName || <span className="text-muted-foreground">Chưa đặt — khách đang thấy mã {routeCode}</span>}</span>
          {canEdit && (
            <Button size="sm" variant="outline" onClick={() => (setValue(customerName ?? ""), setMsg(null), setEditing(true))}>
              <PencilLine /> {customerName ? "Đổi tên" : "Đặt tên cho khách"}
            </Button>
          )}
        </div>
      ) : (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), save())}
            maxLength={60}
            placeholder="VD: Express US — để trống = hiện mã tuyến"
            className="w-72"
            autoFocus
            aria-label="Tên tuyến khách thấy"
          />
          <Button size="sm" disabled={pending} onClick={save}>
            {pending ? "Đang lưu…" : "Lưu"}
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setEditing(false)}>
            Hủy
          </Button>
        </div>
      )}
      {msg && <p className={`mt-1 text-xs ${msg.ok ? "text-emerald-700" : "text-destructive"}`}>{msg.text}</p>}
      <p className="mt-1 text-xs text-muted-foreground">Áp dụng cho mọi bảng giá bán của tuyến này. Nội bộ (vận đơn, giá gốc, tuyến chỉ định) vẫn dùng mã tuyến thật.</p>
    </div>
  );
}
