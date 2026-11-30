export const MAX_TABS = 10;
export type Tab = { href: string; url: string };

/** Mở tab mới / cập nhật tab hiện tại (module thuần — giữ tối đa MAX_TABS, bỏ tab cũ nhất không phải tab đang xem) */
export function upsertTab(tabs: Tab[], href: string, url: string, max = MAX_TABS): Tab[] {
  const next = tabs.some((t) => t.href === href) ? tabs.map((t) => (t.href === href ? { href, url } : t)) : [...tabs, { href, url }];
  while (next.length > max) next.splice(next.findIndex((t) => t.href !== href), 1);
  return next;
}
