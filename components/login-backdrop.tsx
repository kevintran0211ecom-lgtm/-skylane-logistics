import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";

/**
 * Khung trang đăng nhập có ảnh nền toàn màn hình.
 * Ảnh import tĩnh → phục vụ qua /_next/static (không bị middleware chặn khi chưa đăng nhập).
 */
export function LoginBackdrop({ image, children }: { image: StaticImageData; children: ReactNode }) {
  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden p-4">
      <Image src={image} alt="" fill priority placeholder="blur" sizes="100vw" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-slate-950/35" aria-hidden />
      <div className="w-full max-w-sm rounded-xl border border-white/30 bg-card/90 p-8 shadow-2xl backdrop-blur-md">{children}</div>
    </main>
  );
}
