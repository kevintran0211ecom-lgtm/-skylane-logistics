import type { OrderStatus } from "./schemas";

/** Màu trạng thái vận đơn (huy hiệu, tab) — giống bản chạy thử */
export const STATUS_TONE: Record<OrderStatus, "muted" | "info" | "warning" | "success" | "danger"> = {
  "Phát sinh": "muted",
  "Đã nhận kho": "info",
  "Đã xuất hàng": "warning",
  "Đã giao hàng": "success",
  Hoàn: "danger",
};
