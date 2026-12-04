import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { TabBar } from "@/components/tab-bar";
import { NAV_ITEMS, navAllowed } from "@/components/nav";
import { requirePage } from "@/lib/auth/session";
import { idleSignOut } from "@/lib/auth/actions";
import { IdleLogout } from "@/components/idle-logout";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePage();
  const allowed = NAV_ITEMS.filter((it) => navAllowed(user.role, it.href)).map((it) => it.href);
  return (
    <div className="flex min-h-screen bg-background">
      <AppSidebar user={{ fullName: user.fullName, email: user.email, role: user.role }} />
      <main className="min-w-0 flex-1 px-4 pb-6 md:px-8">
        <Suspense fallback={<div className="h-4" />}>
          <TabBar allowed={allowed} />
        </Suspense>
        {children}
      </main>
      <IdleLogout scope="staff" signOut={idleSignOut} />
    </div>
  );
}
