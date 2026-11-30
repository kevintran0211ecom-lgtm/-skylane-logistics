import Link from "next/link";
import { cn } from "@/lib/utils";

export type TabTone = "all" | "muted" | "info" | "success" | "warning" | "danger";

/**
 * Thanh tab trạng thái có màu (giống bản chạy thử): mỗi trạng thái một màu,
 * tab đang chọn đậm + gạch chân màu đậm. Dùng ở Vận đơn nội bộ và Cổng KH · Vận đơn.
 */
export function StatusTabs({ items, className }: { items: { key: string; label: string; count: number; tone: TabTone; href: string; active: boolean }[]; className?: string }) {
  return (
    <nav className={cn("flex flex-wrap border-b", className)} aria-label="Lọc theo trạng thái">
      {items.map((t) => (
        <Link key={t.key} href={t.href} className={cn("stab", `tone-${t.tone}`)} aria-current={t.active ? "page" : undefined}>
          {t.label} <span className="n tabular-nums">({t.count.toLocaleString("vi-VN")})</span>
        </Link>
      ))}
    </nav>
  );
}
