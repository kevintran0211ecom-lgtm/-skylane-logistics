"use client";

import { useState } from "react";
import { StickyNote } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

/** Tên tuyến trong kết quả tra giá: có ghi chú tuyến thì bấm được để xem (chỉ nội bộ) */
export function RouteName({ code, label = code, note, title }: { code: string; label?: string; note?: string | null; title?: string }) {
  const [open, setOpen] = useState(false);
  const text = note?.trim();
  if (!text)
    return (
      <span className="font-medium" title={title}>
        {label}
      </span>
    );
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 font-medium underline decoration-dotted underline-offset-4 hover:text-primary"
        title={`Bấm để xem ghi chú tuyến${title ? ` · ${title}` : ""}`}
      >
        {label}
        <StickyNote className="size-3.5 text-amber-600" aria-label="Có ghi chú" />
      </button>
      <Dialog open={open} onOpenChange={setOpen} title={`Ghi chú tuyến ${label}`} className="max-w-lg">
        <p className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-sm">{text}</p>
      </Dialog>
    </>
  );
}
