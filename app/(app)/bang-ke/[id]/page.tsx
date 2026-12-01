import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Alert, Badge, Card, PageHeader } from "@/components/ui/misc";
import { getStatement } from "@/lib/statements/service";
import QRCode from "qrcode";
import { BANK, BANK_QR_PAYLOAD } from "@/lib/statements/format";
import { STATEMENT_HEADERS, STATEMENT_NOTES } from "@/lib/statements/excel-layout";
import { viDate } from "@/lib/pricing/versioning";
import { formatKg } from "@/lib/labels";
import { formatMoney } from "@/lib/utils";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { CancelStatement } from "./cancel-statement";
import { getRouteAliases } from "@/lib/catalog/route-alias-server";

export default async function StatementDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("statements.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [st, aliases] = await Promise.all([getStatement(id), getRouteAliases()]);
  if (!st || (user.saleScope && st.saleUserId !== user.saleScope)) notFound();
  const cur = st.currency === "USD" ? "USD" : "VND";
  const cancelled = st.status === "CANCELLED";
  const qrSvg = cancelled ? "" : await QRCode.toString(BANK_QR_PAYLOAD, { type: "svg", margin: 1, errorCorrectionLevel: "M" });

  return (
    <>
      <Link href="/bang-ke" className={buttonVariants({ variant: "link", className: "mb-2 h-auto px-0" })}>
        <ArrowLeft /> Bảng kê
      </Link>
      <PageHeader
        title={st.statementNo}
        description={st.name}
        actions={
          <>
            <a href={`/api/bang-ke/${st.id}/xlsx`} className={buttonVariants()}>
              <Download /> Tải Excel (.xlsx)
            </a>
            {!cancelled && can(user.role, "statements.manage") && <CancelStatement id={st.id} disabled={Number(st.paidAmount) > 0} />}
          </>
        }
      />
      {cancelled && (
        <Alert tone="danger" className="mb-4" title={`Đã hủy lúc ${new Date(st.cancelledAt!).toLocaleString("vi-VN", { timeZone: "Asia/Saigon" })}`}>
          {st.cancelReason ?? "Không ghi lý do."} Các đơn không thuộc bảng kê hiệu lực khác đã về “Chưa thanh toán”.
        </Alert>
      )}

      <Card className="mb-4 grid grid-cols-2 gap-x-6 gap-y-3 p-4 text-sm sm:grid-cols-4">
        <Info label="Khách hàng">
          {st.customerName} ({st.customerCode})
        </Info>
        <Info label="Kỳ (ngày gửi)">
          {st.periodFrom || st.periodTo ? `${st.periodFrom ? viDate(st.periodFrom) : "…"} → ${st.periodTo ? viDate(st.periodTo) : "…"}` : "—"}
        </Info>
        <Info label="Trạng thái">{cancelled ? <Badge tone="danger">Đã hủy</Badge> : <Badge tone="success">Đang hiệu lực</Badge>}</Info>
        <Info label="Công nợ">
          <Badge tone="info">{st.debtStatus}</Badge>
        </Info>
        <Info label="Tổng tiền">
          <span className="text-base text-primary">{formatMoney(st.totalAmount, cur)} {cur}</span>
        </Info>
        <Info label="Đã thu">{formatMoney(st.paidAmount, cur)}</Info>
        <Info label="Còn lại">{formatMoney(st.balanceAmount, cur)}</Info>
        <Info label="Tài khoản nhận">
          {BANK.bankName} {BANK.accountNo} — {BANK.accountName}
        </Info>
        {st.note && <p className="col-span-full text-xs text-muted-foreground">{st.note}</p>}
      </Card>

      <p className="mb-2 text-xs text-muted-foreground">
        Xem trước bảng kê (bố cục mẫu SkyLane). Bấm “Tải Excel (.xlsx)” để tải file có logo và mã QR chuyển khoản MSB. Chi tiết là bản chụp lúc tạo bảng kê — không đổi khi đơn gốc được sửa sau này.
      </p>
      <div className="overflow-auto rounded-lg border">
        {/* Giấy trắng chữ đen như bản in, kể cả ở chế độ tối */}
        <div className="relative min-w-[980px] bg-white p-6 text-[14px] text-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={64} height={60} className="absolute top-3.5 left-[18px]" />
          <p className="mt-1.5 mb-0.5 text-center text-2xl font-bold">CÔNG TY TNHH SKYLANE LOGISTICS</p>
          <p className="mb-2 text-center text-[26px] font-bold">BẢNG KÊ CHI TIẾT CƯỚC VẬN CHUYỂN</p>
          <p className="mb-1.5 text-[15px] font-bold">
            <span className="inline-block w-[150px] text-center">Tên khách hàng:</span>
            {st.customerName}
          </p>
          <table className="w-full border-collapse [&_td]:border [&_td]:border-black [&_td]:px-1.5 [&_td]:py-1 [&_th]:border [&_th]:border-black [&_th]:px-1.5 [&_th]:py-1">
            <thead>
              <tr>
                {STATEMENT_HEADERS.map((h) => (
                  <th key={h} className="font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {st.items.map((it) => (
                <tr key={it.id} className={it.isActive ? undefined : "text-neutral-400"}>
                  <td className="text-center tabular-nums">{it.lineNo}</td>
                  <td className="text-center whitespace-nowrap tabular-nums">{viDate(it.shippedDate)}</td>
                  <td>{it.billCode}</td>
                  <td>{it.snapshot?.trackingNumber}</td>
                  <td className="text-center">{it.destinationIso2}</td>
                  <td>{it.receiverName}</td>
                  <td className="text-center tabular-nums">{it.packageCount}</td>
                  <td className="text-center tabular-nums">{formatKg(it.billedWeight)}</td>
                  <td className="text-center" title={aliases.label(it.routeCode) !== it.routeCode ? `Mã tuyến thật: ${it.routeCode}` : undefined}>
                    {aliases.label(it.routeCode)}
                  </td>
                  <td className="text-right tabular-nums">{formatMoney(it.totalAmount, cur)}</td>
                  <td>{it.snapshot?.note}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={8} className="!border-0" />
                <td className="text-center font-bold">TỔNG</td>
                <td className="text-right font-bold tabular-nums">{formatMoney(st.totalAmount, cur)}</td>
                <td className="text-center font-bold">{cur}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-[22px] mb-1 font-bold">&nbsp;&nbsp;LƯU Ý:</p>
          {STATEMENT_NOTES.map((n) => (
            <p key={n} className="mb-1">
              {n}
            </p>
          ))}
          <div className="mt-5 flex items-start gap-8">
            <div className="leading-[1.7]">
              <p>Quý công ty vui lòng thanh toán theo tài khoản dưới đây:</p>
              <p className="font-bold">TÀI KHOẢN NHẬN TIỀN:</p>
              <p>Tên người nhận: {BANK.accountName}</p>
              <p>Ngân hàng: {BANK.bankName}</p>
              <p>Số tài khoản: {BANK.accountNo}</p>
              <p>Nội dung chuyển khoản: {st.statementNo}</p>
            </div>
            {cancelled ? (
              <b className="text-lg text-[#c00000]">BẢNG KÊ ĐÃ HỦY</b>
            ) : (
              <div className="w-[150px] text-center">
                {/* QR mặc định của ngân hàng MSB (cố định) */}
                <div className="size-[150px] [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                <i className="text-xs">Quét mã để chuyển khoản</i>
              </div>
            )}
          </div>
        </div>
      </div>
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
