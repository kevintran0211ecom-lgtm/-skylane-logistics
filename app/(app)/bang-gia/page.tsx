import Link from "next/link";
import { Download, Upload } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/misc";
import { listRoutes } from "@/lib/catalog/queries";
import { listVersions } from "@/lib/pricing/queries";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { VersionsTable } from "./versions-table";

export const metadata = { title: "Kho bảng giá — SkyLane" };
const PAGE_SIZE = 50;

type SP = { route?: string; kind?: string; status?: string; from?: string; to?: string; page?: string };
const isDate = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);

export default async function PricingPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requirePage("pricing.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const kind = sp.kind === "COST" || sp.kind === "SELL" ? sp.kind : undefined;
  const status = sp.status === "DRAFT" || sp.status === "ACTIVE" || sp.status === "ARCHIVED" ? sp.status : undefined;
  // Lọc thời gian: phiên bản có hiệu lực giao với khoảng chọn (chọn 1 ngày = bảng giá áp dụng tại ngày đó)
  let from = isDate(sp.from);
  let to = isDate(sp.to);
  if (from && to && from > to) [from, to] = [to, from];
  const [{ rows, total }, routes] = await Promise.all([
    listVersions({ routeCode: sp.route || undefined, kind, status, from, to, page, pageSize: PAGE_SIZE }),
    listRoutes(),
  ]);

  return (
    <>
      <PageHeader
        title="Kho bảng giá"
        description="Mỗi lần nhập bảng giá tạo một phiên bản theo ngày hiệu lực; phiên bản cũ được giữ nguyên để tính đúng đơn quá khứ."
        actions={
          <>
            <a href="/api/bang-gia/mau-xlsx" className={buttonVariants({ variant: "outline" })}>
              <Download /> File mẫu
            </a>
            {can(user.role, "pricing.manage") && (
              <Link href="/bang-gia/import" className={buttonVariants()}>
                <Upload /> Import Excel
              </Link>
            )}
          </>
        }
      />
      <form className="mb-4 flex flex-wrap items-center gap-2">
        <NativeSelect name="route" defaultValue={sp.route ?? ""} className="w-48" aria-label="Tuyến">
          <option value="">Tất cả tuyến</option>
          {routes.map((r) => (
            <option key={r.routeCode} value={r.routeCode}>
              {r.name || r.routeCode}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="kind" defaultValue={kind ?? ""} className="w-36" aria-label="Loại giá">
          <option value="">Giá gốc & bán</option>
          <option value="COST">Giá gốc</option>
          <option value="SELL">Giá bán</option>
        </NativeSelect>
        <NativeSelect name="status" defaultValue={status ?? ""} className="w-40" aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          <option value="ACTIVE">Đang áp dụng</option>
          <option value="DRAFT">Nháp</option>
          <option value="ARCHIVED">Lưu trữ</option>
        </NativeSelect>
        <span className="flex items-center gap-1 text-sm text-muted-foreground" title="Bảng giá có hiệu lực trong khoảng này">
          Hiệu lực
          <Input type="date" name="from" defaultValue={from ?? ""} className="w-40" aria-label="Hiệu lực từ ngày" />
          →
          <Input type="date" name="to" defaultValue={to ?? ""} className="w-40" aria-label="Hiệu lực đến ngày" />
        </span>
        <button type="submit" className={buttonVariants({ variant: "outline" })}>
          Lọc
        </button>
        {(sp.route || kind || status || from || to) && (
          <Link href="/bang-gia" className={buttonVariants({ variant: "ghost" })}>
            ✕ Xóa lọc
          </Link>
        )}
      </form>
      <VersionsTable rows={rows} total={total} page={page} pageSize={PAGE_SIZE} />
    </>
  );
}
