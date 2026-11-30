"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { submitWithoutReset } from "@/lib/form-submit";
import { cancelAction, getCancelCheckAction, restoreAction } from "@/lib/catalog/cancel-actions";
import type { CancelCheck, CancelKind } from "@/lib/catalog/cancel";

const LABEL: Record<CancelKind, string> = { customer: "khách hàng", route: "tuyến vận chuyển", group: "nhóm giá", version: "bảng giá" };

/**
 * Nút Hủy / Khôi phục (giống bản chạy thử). Hủy: mở cửa sổ kiểm tra — còn mục chặn thì liệt kê để xử lý trước;
 * không còn thì hiện ảnh hưởng + ô lý do + Xác nhận hủy. Khôi phục: dùng lại ngay.
 */
export function CancelButton({ kind, id, active, size = "sm", onDone }: { kind: CancelKind; id: string; active: boolean; size?: "sm" | "default"; onDone?: (msg: string) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [check, setCheck] = useState<CancelCheck | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, startLoad] = useTransition();
  const [restoring, startRestore] = useTransition();
  const [state, action, pending] = useActionState(cancelAction.bind(null, kind, id), null);

  useEffect(() => {
    if (state?.ok) {
      setOpen(false);
      onDone?.(state.message ?? "");
      router.refresh();
    }
  }, [state, onDone, router]);

  const openCheck = () => {
    setOpen(true);
    setCheck(null);
    setErr(null);
    startLoad(async () => {
      const r = await getCancelCheckAction(kind, id);
      if (r.ok) setCheck(r.data);
      else setErr(r.error);
    });
  };

  if (!active)
    return (
      <Button
        type="button"
        variant="ghost"
        size={size}
        className="text-emerald-700 dark:text-emerald-400"
        disabled={restoring}
        onClick={() =>
          startRestore(async () => {
            const r = await restoreAction(kind, id);
            if (r?.ok) {
              onDone?.(r.message ?? "");
              router.refresh();
            } else if (r) alert(r.error);
          })
        }
      >
        {restoring ? "Đang khôi phục…" : "Khôi phục"}
      </Button>
    );

  const blocked = !!check?.blockers.length;
  return (
    <>
      <Button type="button" variant="ghost" size={size} className="text-red-600 dark:text-red-400" onClick={openCheck}>
        Hủy
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title={`Hủy ${LABEL[kind]}${check ? `: ${check.name}` : ""}`} className={blocked ? "max-w-3xl" : "max-w-xl"}>
        {loading || (!check && !err) ? (
          <p className="text-sm text-muted-foreground">Đang kiểm tra dữ liệu đang dùng…</p>
        ) : err ? (
          <Alert tone="danger">{err}</Alert>
        ) : check && blocked ? (
          <div className="grid gap-3 text-sm">
            <p>Chưa hủy được vì còn dữ liệu đang dùng {LABEL[kind]} này. Xử lý các mục dưới đây rồi bấm Hủy lại:</p>
            {check.blockers.map((b) => (
              <div key={b.label} className="rounded-lg border border-red-300 p-3 dark:border-red-900">
                <p className="font-medium text-red-600 dark:text-red-400">⛔ {b.label}</p>
                <p className="mb-2 text-xs text-muted-foreground">{b.hint}</p>
                <div className="grid max-h-56 gap-0.5 overflow-auto font-mono text-xs">
                  {b.items.map((it) => (
                    <div key={it}>{it}</div>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex justify-end">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Đóng
              </Button>
            </div>
          </div>
        ) : check ? (
          <form onSubmit={submitWithoutReset(action)} className="grid gap-3 text-sm">
            <p>
              {LABEL[kind][0].toUpperCase() + LABEL[kind].slice(1)} sẽ chuyển sang <b>Đã hủy</b> (ngừng dùng). Không xóa dữ liệu, có thể <b>Khôi phục</b> bất cứ lúc nào.
            </p>
            <div className="rounded-lg bg-muted p-3">
              <p className="mb-1 font-medium">Ảnh hưởng</p>
              <ul className="grid list-disc gap-1 pl-4">
                {check.impacts.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
            <Field label="Lý do hủy (không bắt buộc)" htmlFor={`cx-${kind}-${id}`}>
              <Input id={`cx-${kind}-${id}`} name="reason" placeholder="VD: khách ngừng hợp tác" />
            </Field>
            {state && !state.ok && <Alert tone="danger">{state.error}</Alert>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Không hủy
              </Button>
              <Button type="submit" variant="destructive" disabled={pending}>
                {pending ? "Đang hủy…" : "Xác nhận hủy"}
              </Button>
            </div>
          </form>
        ) : null}
      </Dialog>
    </>
  );
}
