import Link from "next/link";
import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/misc";
import { requirePage } from "@/lib/auth/session";
import { auditFilterOptions, listAuditLogs } from "@/lib/audit/queries";
import { AUDIT_COMMANDS, tableLabel } from "@/lib/audit/labels";
import { LogsTable } from "./logs-table";

export const metadata = { title: "Nhật ký thao tác — SkyLane" };
const PAGE_SIZE = 100;

type SP = { q?: string; from?: string; to?: string; actor?: string; table?: string; cmd?: string; page?: string };

export default async function AuditLogPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("logs.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const filter = { q: sp.q, from: sp.from, to: sp.to, actor: sp.actor, table: sp.table, cmd: sp.cmd };
  const [{ rows, total }, opts] = await Promise.all([listAuditLogs({ ...filter, page, pageSize: PAGE_SIZE }), auditFilterOptions()]);
  const filtered = Object.values(filter).some(Boolean);
  const qs = new URLSearchParams(Object.entries(filter).filter((e): e is [string, string] => !!e[1])).toString();

  return (
    <>
      <PageHeader
        title="Nhật ký thao tác"
        description="Tự động ghi mọi thay đổi dữ liệu quan trọng: ai, lúc nào, bảng nào, đổi giá trị gì (cũ → mới), kèm đăng nhập / đăng xuất. Chỉ Admin xem được."
        actions={
          total > 0 ? (
            <a href={`/api/nhat-ky/xuat-excel${qs ? `?${qs}` : ""}`} className={buttonVariants({ variant: "outline" })}>
              <Download /> Xuất Excel ({Math.min(total, 20_000).toLocaleString("vi-VN")})
            </a>
          ) : undefined
        }
      />
      <form className="mb-4 flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <label htmlFor="q" className="text-xs text-muted-foreground">
            Mã định danh / nội dung — dán nhiều mã, mỗi dòng 1 mã
          </label>
          <Textarea
            id="q"
            name="q"
            defaultValue={sp.q}
            rows={sp.q?.includes("\n") ? Math.min(6, sp.q.split("\n").length) : 1}
            placeholder={"#AP3004\nSKL116"}
            className="min-h-9 w-64 resize-y py-1.5 font-mono text-xs focus:min-h-28"
          />
        </div>
        <Filter label="Từ ngày">
          <Input type="date" name="from" defaultValue={sp.from} className="w-40" />
        </Filter>
        <Filter label="Đến ngày">
          <Input type="date" name="to" defaultValue={sp.to} className="w-40" />
        </Filter>
        <Filter label="Người thao tác">
          <NativeSelect name="actor" defaultValue={sp.actor ?? ""} className="w-48">
            <option value="">Tất cả</option>
            {opts.actors.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </NativeSelect>
        </Filter>
        <Filter label="Bảng dữ liệu">
          <NativeSelect name="table" defaultValue={sp.table ?? ""} className="w-44">
            <option value="">Tất cả</option>
            {opts.tables.map((t) => (
              <option key={t} value={t}>
                {tableLabel(t)}
              </option>
            ))}
          </NativeSelect>
        </Filter>
        <Filter label="Lệnh">
          <NativeSelect name="cmd" defaultValue={sp.cmd ?? ""} className="w-32">
            <option value="">Tất cả</option>
            {AUDIT_COMMANDS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </NativeSelect>
        </Filter>
        <button type="submit" className={buttonVariants({ variant: "outline" })}>
          Lọc
        </button>
        {filtered && (
          <Link href="/nhat-ky" className={buttonVariants({ variant: "ghost" })}>
            Xóa lọc
          </Link>
        )}
      </form>
      <LogsTable rows={rows} total={total} page={page} pageSize={PAGE_SIZE} filtered={filtered} />
    </>
  );
}

function Filter({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
