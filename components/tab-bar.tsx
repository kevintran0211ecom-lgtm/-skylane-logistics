"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { NAV_ITEMS, navItemFor } from "./nav";
import { cn } from "@/lib/utils";
import { MAX_TABS, upsertTab, type Tab } from "@/lib/ui/tabs";

const KEY = "skylane-tabs";


function load(allowed: string[]): Tab[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((t): t is Tab => typeof t?.href === "string" && typeof t?.url === "string" && allowed.includes(t.href)) : [];
  } catch {
    return [];
  }
}
const save = (tabs: Tab[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(tabs));
  } catch {}
};

/**
 * Thanh tab các mục đang mở (giống bản chạy thử): mỗi mục menu một tab, nhớ đường dẫn + bộ lọc
 * lần cuối của mục đó; đóng từng tab, "Đóng tab khác"; lưu trong trình duyệt khi tải lại trang.
 */
export function TabBar({ allowed }: { allowed: string[] }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const [tabs, setTabs] = useState<Tab[]>([]);
  const current = navItemFor(pathname);

  useEffect(() => {
    const url = `${pathname}${search.size ? `?${search}` : ""}`;
    setTabs((prev) => {
      const base = prev.length ? prev : load(allowed);
      const next = current && allowed.includes(current.href) ? upsertTab(base, current.href, url) : base;
      save(next);
      return next;
    });
  }, [pathname, search, current, allowed]);

  const close = (href: string) => {
    if (tabs.length < 2) return;
    const i = tabs.findIndex((t) => t.href === href);
    const next = tabs.filter((t) => t.href !== href);
    setTabs(next);
    save(next);
    if (href === current?.href) router.push(next[Math.min(i, next.length - 1)].url);
  };
  const closeOthers = () => {
    const keep = tabs.filter((t) => t.href === current?.href);
    setTabs(keep);
    save(keep);
  };

  if (!tabs.length) return null;
  const many = tabs.length > 1;
  return (
    <div role="tablist" aria-label="Các mục đang mở" className="sticky top-0 z-20 -mx-4 mb-4 flex items-end gap-0.5 overflow-x-auto border-b bg-background px-4 pt-1.5 md:-mx-8 md:px-8">
      {tabs.map((t) => {
        const on = t.href === current?.href;
        const label = NAV_ITEMS.find((it) => it.href === t.href)?.label ?? t.href;
        return (
          <div
            key={t.href}
            role="tab"
            aria-selected={on}
            className={cn(
              "-mb-px flex h-[34px] max-w-56 shrink-0 items-center rounded-t-lg border border-b-0 border-transparent text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
              on && "border-border bg-card font-semibold text-primary shadow-[inset_0_2px_0_var(--link)] hover:bg-card hover:text-primary",
            )}
          >
            <Link href={t.url} className="truncate py-1.5 pr-1 pl-3" title={label}>
              {label}
            </Link>
            {many ? (
              <button type="button" onClick={() => close(t.href)} className="mr-1.5 grid size-[22px] place-items-center rounded opacity-55 hover:bg-muted-foreground/15 hover:opacity-100" aria-label={`Đóng tab ${label}`} title="Đóng tab">
                <X className="size-3.5" />
              </button>
            ) : (
              <span className="w-2.5" />
            )}
          </div>
        );
      })}
      {many && (
        <button type="button" onClick={closeOthers} className="mb-1 ml-auto shrink-0 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted" title="Chỉ giữ tab đang xem">
          Đóng tab khác
        </button>
      )}
    </div>
  );
}
