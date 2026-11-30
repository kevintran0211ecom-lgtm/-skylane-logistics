"use client";

import { useId, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Ô lọc nhanh có gợi ý (giống bản chạy thử): gõ vài ký tự → danh sách gợi ý của trình duyệt;
 * chọn một mục (hoặc gõ đúng mã) là lọc ngay; ✕ để bỏ lọc. Giá trị = mã (TRIM + chữ hoa).
 */
export function ComboFilter({
  label,
  value,
  options,
  onChange,
  width = 180,
}: {
  label: string;
  value?: string;
  /** [mã, nhãn hiển thị] */
  options: [string, string][];
  onChange: (code: string | undefined) => void;
  width?: number;
}) {
  const id = useId();
  const [text, setText] = useState(value ?? "");
  const pick = (raw: string) => {
    const v = raw.trim().toUpperCase();
    if (!v) return value && onChange(undefined);
    // Chọn từ gợi ý ("MÃ — Tên") hoặc gõ đúng mã
    const hit = options.find(([code, lab]) => code.toUpperCase() === v || lab.toUpperCase() === v || v.startsWith(`${code.toUpperCase()} `));
    if (hit && hit[0] !== value) onChange(hit[0]);
  };
  return (
    <span className="relative inline-flex" style={{ width }}>
      <input
        list={id}
        value={text}
        placeholder={label}
        aria-label={label}
        title={label}
        onChange={(e) => {
          setText(e.target.value);
          // Chọn bằng chuột từ danh sách gợi ý → áp dụng ngay
          if ((e.nativeEvent as InputEvent).inputType === undefined || (e.nativeEvent as InputEvent).inputType === "insertReplacementText") pick(e.target.value);
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), pick(text))}
        onBlur={() => pick(text)}
        className={cn(
          "h-9 w-full rounded-md border bg-card pr-7 pl-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring",
          value && "border-primary/60 bg-muted font-medium",
        )}
      />
      <datalist id={id}>
        {options.map(([code, lab]) => (
          <option key={code} value={code}>
            {lab}
          </option>
        ))}
      </datalist>
      {value && (
        <button
          type="button"
          onClick={() => (setText(""), onChange(undefined))}
          className="absolute top-1.5 right-1 grid size-6 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={`Bỏ lọc ${label}`}
        >
          <X className="size-3.5" />
        </button>
      )}
    </span>
  );
}
