import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Alert, Badge, Card, PageHeader } from "@/components/ui/misc";
import { getVersionDetail } from "@/lib/pricing/queries";
import { viDate } from "@/lib/pricing/versioning";
import { PRICE_KIND_LABEL, PRICING_MODE_LABEL, PRICING_STATUS, scopeLabel } from "@/lib/labels";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { VersionActions } from "./version-actions";
import { PriceTables } from "./price-tables";
import { RouteAliasEditor } from "./route-alias-editor";
import { versionImpact } from "@/lib/pricing/price-edit-service";
import { CancelButton } from "@/components/cancel-button";

export default async function VersionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("pricing.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const detail = await getVersionDetail(id);
  if (!detail) notFound();
  const { version: v, zones, matrix, perKg, history } = detail;
  const currency = v.currency === "USD" ? "USD" : "VND";
  const st = PRICING_STATUS[v.status];

  const impact = await versionImpact({ ...v, priceKind: v.priceKind as "COST" | "SELL" });

  return (
    <>
      <Link href="/bang-gia" className={buttonVariants({ variant: "link", className: "mb-2 h-auto px-0" })}>
        <ArrowLeft /> Kho bảng giá
      </Link>
      <PageHeader title={`#${v.id} · ${v.routeName ?? v.routeCode}`} description={v.name} actions={
          can(user.role, "pricing.manage") ? (
            v.status === "DRAFT" ? <VersionActions id={v.id} status={v.status} /> : <CancelButton kind="version" id={String(v.id)} active={v.status === "ACTIVE"} size="default" />
          ) : undefined
        }
      />
      {v.status === "ARCHIVED" && (v.inactiveAt || v.inactiveReason) && (
        <Alert tone="warning" className="mb-4">
          Bảng giá đã hủy{v.inactiveAt ? ` lúc ${new Date(v.inactiveAt).toLocaleString("vi-VN", { timeZone: "Asia/Saigon" })}` : ""}
          {v.inactiveReason ? ` — lý do: ${v.inactiveReason}` : ""}. Bấm Khôi phục để dùng lại (nếu không trùng hiệu lực).
        </Alert>
      )}

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="grid grid-cols-2 gap-x-6 gap-y-3 p-4 text-sm sm:grid-cols-4">
          <Info label="Loại">
            <Badge tone={v.priceKind === "COST" ? "warning" : "info"}>{PRICE_KIND_LABEL[v.priceKind]}</Badge>
          </Info>
          <Info label="Phạm vi">{scopeLabel(v.customerCode, v.priceGroupCode)}</Info>
          <Info label="Chế độ">{PRICING_MODE_LABEL[v.pricingMode]}</Info>
          <Info label="Trạng thái">
            <Badge tone={st.tone}>{st.label}</Badge>
          </Info>
          <Info label="Hiệu lực từ">{viDate(v.effectiveFrom)}</Info>
          <Info label="Hiệu lực đến">{v.effectiveTo ? viDate(v.effectiveTo) : "Không thời hạn"}</Info>
          <Info label="Dịch vụ">{v.serviceType}</Info>
          {v.routeName && v.routeName !== v.routeCode && <Info label="Mã tuyến">{v.routeCode}</Info>}
          <Info label="Tiền tệ">{currency}</Info>
          {v.priceKind === "SELL" && (
            <div className="col-span-full">
              <RouteAliasEditor routeCode={v.routeCode} customerName={v.routeCustomerName} canEdit={can(user.role, "pricing.manage")} />
            </div>
          )}
          {v.note && <p className="col-span-full text-xs text-muted-foreground">{v.note}</p>}
        </Card>
        <Card className="p-4 text-sm">
          <p className="mb-2 font-medium">Lịch sử phiên bản</p>
          <ol className="space-y-1.5">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-2">
                <Link href={`/bang-gia/${h.id}`} className={h.id === v.id ? "font-semibold" : "text-primary hover:underline"}>
                  #{h.id} · {viDate(h.effectiveFrom)} → {viDate(h.effectiveTo)}
                </Link>
                <Badge tone={PRICING_STATUS[h.status].tone}>{PRICING_STATUS[h.status].label}</Badge>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <h2 className="mb-2 font-semibold">Vùng giá</h2>
      <div className="mb-6 flex flex-wrap gap-2">
        {zones.map((z) => (
          <Card key={z.id} className="px-3 py-2 text-sm">
            <span className="font-medium">{z.zoneCode}</span>
            <span className="ml-2 text-muted-foreground">{z.countries.join(", ")}</span>
          </Card>
        ))}
      </div>

      <PriceTables
        versionId={v.id}
        currency={currency}
        mixedMode={v.pricingMode === "MA_TRAN+THEO_KG"}
        zones={zones}
        matrix={matrix}
        perKg={perKg}
        canEdit={can(user.role, "pricing.manage") && v.status !== "ARCHIVED"}
        impact={impact}
      />
    </>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-0.5 font-medium">{children}</div>
    </div>
  );
}
