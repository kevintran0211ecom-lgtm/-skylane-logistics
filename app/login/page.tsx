import Image from "next/image";
import { LoginBackdrop } from "@/components/login-backdrop";
import bg from "@/assets/login/login-noi-bo.webp";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { LoginForm } from "./login-form";
import { IdleReset } from "@/components/idle-logout";

export const metadata = { title: "Đăng nhập — SkyLane" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; "het-han"?: string }> }) {
  if (await getSessionUser()) redirect("/");
  const sp = await searchParams;
  const next = sp.next;
  return (
    <LoginBackdrop image={bg}>
      <div className="mb-6 flex flex-col items-center gap-2">
        <Image src="/logo.png" alt="SkyLane Logistics" width={72} height={68} priority />
        <h1 className="text-lg font-semibold">Đăng nhập hệ thống</h1>
        <p className="text-sm text-muted-foreground">Quản lý vận hành & tài chính SkyLane</p>
      </div>
      <IdleReset scope="staff" />
      {sp["het-han"] && (
        <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">Phiên đã hết hạn do không hoạt động quá lâu. Vui lòng đăng nhập lại.</p>
      )}
      <LoginForm next={next ?? ""} />
    </LoginBackdrop>
  );
}
