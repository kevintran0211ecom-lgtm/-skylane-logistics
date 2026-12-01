"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Alert, Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import type { OrderListFilter } from "@/lib/orders/filters";
import type { ExcelEditPreview } from "@/lib/orders/excel-edit";
import { applyExcelEditAction, previewExcelEditAction } from "@/lib/orders/excel-edit-actions";

type Props = { open: boolean; onOpenChange: (v: boolean) => void; filter: OrderListFilter; total: number; selectedIds: string[] };

/** Sửa hàng loạt bằng Excel: tải file mẫu → sửa → tải lên xem trước (cũ → mới, lỗi) → Áp dụng */
export function ExcelEditDialog({ open, onOpenChange, filter, total, selectedIds }: Props) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ExcelEditPreview | null>(null);
  const [msg, setMsg] = useState<{ tone: "danger" | "success" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();

  const reset = () => {
    setFile(null);
    setPreview(null);
    setMsg(null);
  };
  const close = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const template = async (scope: "selected" | "filter" | "empty") => {
    setBusy(true);
    setMsg(null);
    const fd = new FormData();
    if (scope === "selected") fd.set("ids", selectedIds.join(","));
    if (scope === "empty") fd.set("empty", "1");
    const f: Record<string, string | undefined> = { q: filter.q || undefined, status: filter.status, df: filter.dateField, from: filter.from, to: filter.to, sort: filter.sort, dir: filter.dir, cust: filter.cust, asg: filter.asg, iso2: filter.iso2, sale: filter.sale };
    if (scope === "filter") for (const [k, v] of Object.entries(f)) if (v) fd.set(k, v);
    try {
      const res = await fetch("/api/don-hang/sua-excel", { method: "POST", body: fd });
      if (!res.ok) throw new Error((await res.text()) || `Lỗi ${res.status}`);
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "Sua-van-don.xlsx";
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      const n = Number(res.headers.get("X-Row-Count") ?? 0);
      setMsg({ tone: "info", text: `Đã tải ${name}${scope === "empty" ? "" : ` — ${n.toLocaleString("vi-VN")} đơn`}. Sửa xong thì tải file lên ở bước 2.` });
    } catch (e) {
      setMsg({ tone: "danger", text: e instanceof Error ? e.message : "Không tải được file mẫu." });
    } finally {
      setBusy(false);
    }
  };

  const formOf = (f: File) => {
    const fd = new FormData();
    fd.set("file", f);
    return fd;
  };
  const pick = (f: File | null) => {
    setFile(f);
    setPreview(null);
    setMsg(null);
    if (!f) return;
    start(async () => {
      const r = await previewExcelEditAction(null, formOf(f));
      if (!r) return;
      if (!r.ok) setMsg({ tone: "danger", text: r.error });
      else setPreview(r.data ?? null);
    });
  };
  const apply = () =>
    file &&
    start(async () => {
      const r = await applyExcelEditAction(null, formOf(file));
      if (!r) return;
      if (!r.ok) return setMsg({ tone: "danger", text: r.error });
      setPreview(null);
      setFile(null);
      setMsg({ tone: "success", text: r.message ?? "Đã cập nhật." });
      router.refresh();
    });

  return (
    <Dialog open={open} onOpenChange={close} title="Sửa hàng loạt bằng Excel" description="Bổ sung tracking, đổi tuyến, thông tin người nhận… cho nhiều vận đơn cùng lúc." className="max-w-4xl">
      <div className="grid gap-4">
        <section className="grid gap-2">
          <p className="text-sm font-medium">1. Tải file mẫu (điền sẵn giá trị hiện tại)</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={busy || selectedIds.length === 0} onClick={() => template("selected")}>
              <Download /> Đơn đã chọn ({selectedIds.length.toLocaleString("vi-VN")})
            </Button>
            <Button type="button" variant="outline" disabled={busy || total === 0} onClick={() => template("filter")}>
              <Download /> Theo bộ lọc ({Math.min(total, 5000).toLocaleString("vi-VN")})
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => template("empty")}>
              <FileSpreadsheet /> File trống
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Ô <b>trống = giữ nguyên</b>; nhập <b>-</b> để xóa trống một trường. Có thể xóa bớt cột không cần sửa. Đơn chưa khóa giá đổi tuyến / điểm đến / ngày gửi sẽ tự tính lại giá.
          </p>
        </section>

        <section className="grid gap-2">
          <p className="text-sm font-medium">2. Tải file đã sửa lên để xem trước</p>
          <label className="flex w-fit cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm hover:bg-accent">
            <Upload className="size-4" />
            {file ? file.name : "Chọn file .xlsx"}
            <input type="file" accept=".xlsx" className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} onClick={(e) => ((e.target as HTMLInputElement).value = "")} />
          </label>
          {pending && !preview && <p className="text-sm text-muted-foreground">Đang đọc file…</p>}
        </section>

        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

        {preview && (
          <section className="grid gap-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge tone="success">{preview.changed.toLocaleString("vi-VN")} đơn sẽ cập nhật</Badge>
              {preview.errors > 0 && <Badge tone="danger">{preview.errors} dòng lỗi (bỏ qua)</Badge>}
              <Badge tone="muted">{preview.unchanged} dòng không đổi</Badge>
              <span className="text-xs text-muted-foreground">Cột nhận diện: {preview.columns.join(", ")}</span>
            </div>
            {preview.ignoredColumns.length > 0 && <p className="text-xs text-amber-700">Bỏ qua cột: {preview.ignoredColumns.join(", ")}</p>}
            {preview.rows.length > 0 && (
              <Table stickyHead wrapClassName="max-h-[45vh]">
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH className="w-14">Dòng</TH>
                    <TH>Mã KH</TH>
                    <TH>Mã vận đơn</TH>
                    <TH>Thay đổi (cũ → mới)</TH>
                  </TR>
                </THead>
                <TBody>
                  {preview.rows.map((r) => (
                    <TR key={r.row} className={r.error ? "bg-red-50" : undefined}>
                      <TD className="tabular-nums text-muted-foreground">{r.row}</TD>
                      <TD>{r.customerCode}</TD>
                      <TD className="font-medium">{r.billCode}</TD>
                      <TD className="text-xs">
                        {r.changes.map((c) => (
                          <div key={c.field}>
                            <b>{c.label}:</b> <span className="text-muted-foreground line-through">{c.from || "(trống)"}</span> → <span className="text-emerald-700">{c.to || "(trống)"}</span>
                          </div>
                        ))}
                        {r.error && <div className="font-medium text-red-600">{r.error}</div>}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => close(false)}>
                Đóng
              </Button>
              <Button type="button" disabled={pending || preview.changed === 0} onClick={apply}>
                {pending ? "Đang áp dụng…" : `Áp dụng ${preview.changed.toLocaleString("vi-VN")} đơn`}
              </Button>
            </div>
          </section>
        )}
      </div>
    </Dialog>
  );
}
