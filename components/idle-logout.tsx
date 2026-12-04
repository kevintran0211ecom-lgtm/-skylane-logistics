"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { IDLE_KEY, IDLE_MINUTES, IDLE_WARN_SECONDS, KEEPALIVE_EVERY_MS, KEEPALIVE_PATH, idleSecondsLeft, isIdleExpired, type IdleScope } from "@/lib/auth/idle";

const EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "scroll", "touchstart"] as const;

const read = (k: string): number | null => {
  try {
    const v = Number(localStorage.getItem(k));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
};
const write = (k: string, v: number) => {
  try {
    localStorage.setItem(k, String(v));
  } catch {
    /* trình duyệt chặn lưu trữ: vẫn đếm trong tab này */
  }
};

/** Theo dõi hoạt động, cảnh báo rồi đăng xuất khi quá thời gian không hoạt động (dùng chung mọi tab) */
export function IdleLogout({ scope, signOut }: { scope: IdleScope; signOut: () => Promise<void> }) {
  const key = IDLE_KEY[scope];
  const last = useRef(Date.now());
  const done = useRef(false);
  const [left, setLeft] = useState<number | null>(null); // giây còn lại khi đang cảnh báo

  const logout = useCallback(() => {
    if (done.current) return;
    done.current = true;
    write(`${key}:out`, Date.now()); // báo các tab khác
    signOut().catch(() => window.location.assign(scope === "staff" ? "/login?het-han=1" : "/portal/dang-nhap?het-han=1"));
  }, [key, scope, signOut]);

  useEffect(() => {
    // Mở lại trình duyệt / máy ngủ dậy sau thời hạn → đăng xuất ngay
    const stored = read(key);
    if (isIdleExpired(stored, Date.now())) return logout();
    last.current = Date.now();
    write(key, last.current);

    let lastWrite = last.current;
    let lastPing = last.current; // tải trang = server đã gia hạn
    const loginUrl = scope === "staff" ? "/login?het-han=1" : "/portal/dang-nhap?het-han=1";
    const ping = () => {
      lastPing = Date.now();
      fetch(KEEPALIVE_PATH[scope], { method: "POST", cache: "no-store", credentials: "same-origin" })
        .then((r) => {
          if (r.status === 401 && !done.current) {
            done.current = true;
            window.location.assign(loginUrl);
          }
        })
        .catch(() => undefined);
    };
    const touch = () => {
      const now = Date.now();
      last.current = now;
      if (now - lastWrite > 5_000) {
        lastWrite = now;
        write(key, now);
      }
      // Đang thao tác trên trang (không chuyển trang) → báo server để không bị tính là không hoạt động
      if (now - lastPing > KEEPALIVE_EVERY_MS) ping();
    };
    const check = () => {
      if (done.current) return;
      const now = Date.now();
      const l = Math.max(last.current, read(key) ?? 0);
      last.current = l;
      if (isIdleExpired(l, now)) return logout();
      const s = idleSecondsLeft(l, now);
      setLeft(s <= IDLE_WARN_SECONDS ? s : null);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === `${key}:out` && !done.current) {
        done.current = true;
        window.location.assign(scope === "staff" ? "/login?het-han=1" : "/portal/dang-nhap?het-han=1");
      }
    };
    EVENTS.forEach((ev) => window.addEventListener(ev, touch, { passive: true, capture: true }));
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", check);
    const id = window.setInterval(check, 1_000);
    return () => {
      EVENTS.forEach((ev) => window.removeEventListener(ev, touch, { capture: true }));
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(id);
    };
  }, [key, scope, logout]);

  if (left === null) return null;
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/40 p-4" role="alertdialog" aria-modal="true" aria-labelledby="idle-title">
      <div className="w-full max-w-sm rounded-xl border bg-background p-5 shadow-xl">
        <h2 id="idle-title" className="text-base font-semibold">
          Sắp đăng xuất do không hoạt động
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Bạn đã không thao tác gần {IDLE_MINUTES} phút. Hệ thống sẽ tự đăng xuất sau <b className="tabular-nums text-foreground">{left} giây</b>.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={logout}>
            Đăng xuất
          </Button>
          <Button
            autoFocus
            onClick={() => {
              last.current = Date.now();
              write(key, last.current);
              setLeft(null);
            }}
          >
            Tiếp tục làm việc
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Đặt ở trang đăng nhập: xóa mốc hoạt động cũ để lần đăng nhập mới không bị đăng xuất ngay */
export function IdleReset({ scope }: { scope: IdleScope }) {
  useEffect(() => {
    try {
      localStorage.removeItem(IDLE_KEY[scope]);
      localStorage.removeItem(`${IDLE_KEY[scope]}:out`);
    } catch {
      /* bỏ qua */
    }
  }, [scope]);
  return null;
}
