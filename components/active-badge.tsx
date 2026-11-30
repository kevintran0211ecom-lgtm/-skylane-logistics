import { Badge } from "@/components/ui/misc";

/** Trạng thái danh mục: Hoạt động / Đã hủy (kèm lý do, thời điểm khi rê chuột) */
export function ActiveBadge({ active, reason, at }: { active: boolean; reason?: string | null; at?: string | null }) {
  if (active) return <Badge tone="success">Hoạt động</Badge>;
  const when = at ? new Date(at).toLocaleString("vi-VN", { timeZone: "Asia/Saigon", dateStyle: "short", timeStyle: "short" }) : null;
  return (
    <Badge tone="muted" title={[when && `Hủy lúc ${when}`, reason && `Lý do: ${reason}`].filter(Boolean).join(" · ") || undefined}>
      Đã hủy
    </Badge>
  );
}
