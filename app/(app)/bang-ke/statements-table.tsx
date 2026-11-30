"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Download } from "lucide-react";
import { DataTable, type ColumnMeta } from "@/components/data-table";
import { Badge } from "@/components/ui/misc";
import type { StatementRow } from "@/lib/statements/service";
import { formatMoney } from "@/lib/utils";
import { overdueDays, overdueLabel } from "@/lib/statements/format";

const OVERDUE_TONE = { none: "text-muted-foreground", normal: "", warning: "font-medium text-amber-700", danger: "font-semibold text-red-600" } as const;

const dt = (s: string) => new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Saigon", dateStyle: "short", timeStyle: "short" });

type Totals = { active: number; totalAmount: string; paidAmount: string; balanceAmount: string };

export function StatementsTable(props: { rows: StatementRow[]; total: number; page: number; pageSize: number; totals: Totals; filtered: boolean }) {
  const columns = useMemo<ColumnDef<StatementRow, unknown>[]>(
    () => [
      {
        header: "Mã bảng kê",
        meta: { sortKey: "statementNo" } satisfies ColumnMeta,
        cell: ({ row: { original: s } }) => (
          <Link href={`/bang-ke/${s.id}`} className="font-medium text-primary hover:underline">
            {s.statementNo}
          </Link>
        ),
      },
      { header: "Tên bảng kê", meta: { sortKey: "name" } satisfies ColumnMeta, cell: ({ row: { original: s } }) => <span className="max-w-80 truncate">{s.name}</span> },
      { header: "Khách hàng", meta: { sortKey: "customerCode" } satisfies ColumnMeta, accessorKey: "customerCode" },
      { header: "Ngày tạo", meta: { sortKey: "issuedAt" } satisfies ColumnMeta, cell: ({ row: { original: s } }) => <span className="whitespace-nowrap tabular-nums">{dt(s.issuedAt)}</span> },
      {
        id: "overdue",
        header: "Quá hạn",
        meta: { sortKey: "overdue", align: "right" } satisfies ColumnMeta,
        cell: ({ row: { original: s } }) => {
          const o = overdueLabel(overdueDays(s));
          return (
            <span className={`whitespace-nowrap tabular-nums ${OVERDUE_TONE[o.tone]}`} title="Tính từ ngày tạo bảng kê đến hôm nay, khi công nợ còn “xuất bảng kê” hoặc “Thanh toán 1 phần”">
              {o.text}
            </span>
          );
        },
      },
      { header: "Số đơn", meta: { sortKey: "orderCount", align: "right" } satisfies ColumnMeta, cell: ({ row: { original: s } }) => <span className="tabular-nums">{s.orderCount}</span> },
      {
        header: "Tổng tiền",
        meta: { sortKey: "totalAmount", align: "right" } satisfies ColumnMeta,
        cell: ({ row: { original: s } }) => <span className="font-semibold tabular-nums">{formatMoney(s.totalAmount, s.currency === "USD" ? "USD" : "VND")}</span>,
      },
      { header: "Đã thu", meta: { sortKey: "paidAmount", align: "right" } satisfies ColumnMeta, cell: ({ row: { original: s } }) => <span className="tabular-nums text-muted-foreground">{formatMoney(s.paidAmount)}</span> },
      {
        header: "Còn nợ",
        meta: { sortKey: "balanceAmount", align: "right" } satisfies ColumnMeta,
        cell: ({ row: { original: s } }) => <span className="tabular-nums">{formatMoney(s.balanceAmount)}</span>,
      },
      {
        header: "Công nợ",
        meta: { sortKey: "debtStatus" } satisfies ColumnMeta,
        cell: ({ row: { original: s } }) => (
          <Badge tone={s.debtStatus === "Đã thanh toán" ? "success" : s.debtStatus === "Thanh toán 1 phần" ? "warning" : "info"}>{s.debtStatus}</Badge>
        ),
      },
      {
        header: "Trạng thái",
        meta: { sortKey: "status" } satisfies ColumnMeta,
        cell: ({ row: { original: s } }) => (s.status === "ACTIVE" ? <Badge tone="success">Đang hiệu lực</Badge> : <Badge tone="danger">Đã hủy</Badge>),
      },
      {
        id: "xlsx",
        header: "Excel",
        meta: { width: 56 },
        cell: ({ row: { original: s } }) => (
          <a href={`/api/bang-ke/${s.id}/xlsx`} className="inline-flex rounded-md p-1.5 hover:bg-accent" aria-label={`Tải Excel ${s.statementNo}`} title="Tải Excel (.xlsx)">
            <Download className="size-4" />
          </a>
        ),
      },
    ],
    [],
  );
  const t = props.totals;
  const item = (k: string, v: string, tone = "text-foreground") => (
    <span className="whitespace-nowrap">
      {k}: <b className={`tabular-nums ${tone}`}>{v}</b>
    </span>
  );
  return (
    <DataTable
      columns={columns}
      data={props.rows}
      total={props.total}
      page={props.page}
      pageSize={props.pageSize}
      empty={props.filtered ? "Không có bảng kê phù hợp." : "Chưa có bảng kê."}
      footer={
        <div className="flex flex-wrap gap-x-5 gap-y-1 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          <b className="text-foreground">{props.filtered ? "Tổng theo bộ lọc" : "Tổng tất cả"}:</b>
          {item("Số bảng kê", t.active.toLocaleString("vi-VN"))}
          {item("Tổng tiền", formatMoney(t.totalAmount), "text-primary")}
          {item("Đã thu", formatMoney(t.paidAmount), "text-emerald-700 dark:text-emerald-400")}
          {item("Còn nợ", formatMoney(t.balanceAmount), Number(t.balanceAmount) > 0 ? "text-amber-700 dark:text-amber-400" : "text-foreground")}
          <span className="text-muted-foreground/80">(chỉ tính bảng kê còn hiệu lực)</span>
        </div>
      }
    />
  );
}
