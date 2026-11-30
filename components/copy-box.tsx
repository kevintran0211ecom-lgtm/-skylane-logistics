"use client";

import { useEffect } from "react";
import { copyBillAndTracking, copyRowValue, copySelectedValues, lowerLabel, resolveColumn, type CopyColumns } from "@/lib/copy-box";

/** Vị trí + dòng + cột đang trỏ khi mở hộp (row = null khi mở bằng nút "Sao chép") */
export type CopyBoxState<T> = { x: number; y: number; row: T | null; col: string };

/** Lấy cột đang trỏ từ ô bảng (DataTable gắn data-col cho mỗi ô) */
export const colFromEvent = (e: React.MouseEvent) => (e.target as HTMLElement).closest?.("td,th")?.getAttribute("data-col") ?? "bill";

/** Mở hộp ở vị trí chuột, không tràn khỏi màn hình */
export const boxAt = <T,>(x: number, y: number, row: T | null, col: string): CopyBoxState<T> => ({
  x: Math.min(x, window.innerWidth - 330),
  y: Math.min(y, window.innerHeight - 220),
  row,
  col,
});

/**
 * Hộp công cụ sao chép thống nhất — giống hệt nhau ở mọi bảng vận đơn:
 * Sao chép <cột> dòng này · <cột> các dòng đã chọn · mã đơn & tracking các dòng đã chọn · Bỏ chọn tất cả.
 */
export function CopyBox<T>({
  state,
  onClose,
  columns,
  selected,
  billOf,
  trackingOf,
  onCopy,
  onClear,
}: {
  state: CopyBoxState<T> | null;
  onClose: () => void;
  columns: CopyColumns<T>;
  selected: T[];
  billOf: (row: T) => string;
  trackingOf: (row: T) => string | null;
  onCopy: (text: string, what: string) => void;
  onClear: () => void;
}) {
  useEffect(() => {
    if (!state) return;
    const openedAt = Date.now();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onScroll = () => Date.now() - openedAt > 250 && onClose(); // bỏ qua cuộn quán tính ngay lúc mở
    window.addEventListener("click", onClose);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("click", onClose);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [state, onClose]);
  if (!state) return null;

  const col = resolveColumn(columns, state.col);
  const label = columns[col].label;
  const low = lowerLabel(label);
  const cur = state.row ? copyRowValue(columns, col, state.row) : "";
  const n = selected.length;
  const run = (fn: () => void) => () => (onClose(), fn());

  return (
    <div role="menu" className="fixed z-50 w-80 rounded-lg border bg-background p-1 text-sm shadow-xl" style={{ left: state.x, top: state.y }} onClick={(e) => e.stopPropagation()}>
      <p className="px-3 pt-1.5 pb-1 text-xs text-muted-foreground">
        Cột: <b className="text-foreground">{label}</b>
        {state.row && (
          <>
            {" "}
            · dòng <b className="text-foreground">{billOf(state.row)}</b>
          </>
        )}
      </p>
      <Item disabled={!state.row || !cur} onClick={run(() => onCopy(cur, `${low} ${cur}`))}>
        Sao chép {low} dòng này
        <span className="block truncate font-mono text-xs text-muted-foreground">{state.row ? cur || "(ô trống)" : "Nhấp chuột phải vào một dòng để dùng"}</span>
      </Item>
      <Item disabled={!n} onClick={run(() => onCopy(copySelectedValues(columns, col, selected), `${low} của ${n} dòng đã chọn`))}>
        Sao chép {low} các dòng đã chọn ({n})
      </Item>
      <Item disabled={!n} onClick={run(() => onCopy(copyBillAndTracking(selected, billOf, trackingOf), `mã đơn & tracking của ${n} dòng đã chọn`))}>
        Sao chép mã đơn &amp; tracking các dòng đã chọn ({n})
      </Item>
      <hr className="my-1" />
      <Item disabled={!n} onClick={run(onClear)}>
        Bỏ chọn tất cả ({n})
      </Item>
    </div>
  );
}

function Item({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" role="menuitem" disabled={disabled} onClick={onClick} className="block w-full rounded-md px-3 py-1.5 text-left hover:bg-accent disabled:pointer-events-none disabled:opacity-45">
      {children}
    </button>
  );
}
