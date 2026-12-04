import Image from "next/image";
import { LoginBackdrop } from "@/components/login-backdrop";
import bg from "@/assets/login/login-cong-khach.webp";
import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/portal/session";
import { PortalLoginForm } from "./login-form";
import { IdleReset } from "@/components/idle-logout";

export const metadata = { title: "Đăng nhập — Cổng khách hàng SkyLane" };

export default async function PortalLoginPage({ searchParams }: { searchParams: Promise<{ "het-han"?: string }> }) {
  const s = await getPortalSession();
  if (s && !s.viewAs) redirect(s.mustChangePassword ? "/portal/doi-mat-khau" : "/portal");
  return (
    <LoginBackdrop image={bg}>
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <Image src="/logo.png" alt="SkyLane Logistics" width={72} height={68} priority />
        <h1 className="text-lg font-semibold">Cổng khách hàng SkyLane</h1>
        <p className="text-sm text-muted-foreground">Đặt đơn, theo dõi vận đơn và công nợ</p>
      </div>
      <IdleReset scope="portal" />
      {(await searchParams)["het-han"] && (
        <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">Phiên đã hết hạn do không hoạt động quá lâu. Vui lòng đăng nhập lại.</p>
      )}
      <PortalLoginForm />
      <p className="mt-4 text-center text-xs text-muted-foreground">Chưa có tài khoản hoặc quên mật khẩu? Liên hệ nhân viên SkyLane phụ trách để được cấp lại.</p>
    </LoginBackdrop>
  );
}
