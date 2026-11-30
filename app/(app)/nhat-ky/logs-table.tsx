"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/misc";
import { describeChanges, tableLabel } from "@/lib/audit/labels";
import type { AuditRow } from "@/lib/audit/queries";

const TONE = { Thêm: "success", Sửa: "info", Xóa: "danger", "Đăng nhập": "muted", "Đăng xuất": "muted" } as const;
const vnTime = (s: string) =>
  new Date(s).toLocaleString("vi-VN", {
    timeZone: "Asia/Saigon",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/** Mã định danh → mở nhanh màn hình tương ứng */
const LINK: Record<string, (key: string) => string> = {
  orders: (k) => `/don-hang?q=${encodeURIComponent(k)}`,
  order_drafts: (k) => `/don-du-bao?q=${encodeURIComponent(k)}`,
  statements: (k) => `/bang-ke?q=${encodeURIComponent(k)}`,
};

function Changes({ row }: { row: AuditRow }) {
  if (row.action === "Thêm") return <span className="text-muted-foreground">Tạo mới</span>;
  if (row.action === "Đăng nhập" || row.action === "Đăng xuất") return <span className="text-muted-foreground">—</span>;
  const lines = describeChanges(row.action, row.changes);
  if (row.action === "Xóa")
    return <span className="text-muted-foreground">Đã xóa{lines.length ? ` — ${lines.map((l) => `${l.label}: ${l.from}`).join("; ")}` : ""}</span>;
  return (
    <ul className="grid gap-0.5">
      {lines.map((l) => (
        <li key={l.field}>
          <span className="text-muted-foreground">{l.label}:</span> <span className="rounded bg-muted px-1 line-through decoration-muted-foreground/50">{l.from}</span> →{" "}
          <span className="rounded bg-primary/10 px-1 font-medium">{l.to}</span>
        </li>
      ))}
    </ul>
  );
}

export function LogsTable({ rows, total, page, pageSize, filtered }: { rows: AuditRow[]; total: number; page: number; pageSize: number; filtered: boolean }) {
  const columns = useMemo<ColumnDef<AuditRow, unknown>[]>(
    () => [
      {
        id: "time",
        header: "Thời gian",
        meta: { width: 150 },
        cell: ({ row: { original: r } }) => <span className="whitespace-nowrap tabular-nums">{vnTime(r.createdAt)}</span>,
      },
      {
        id: "key",
        header: "Mã định danh",
        meta: { width: 150 },
        cell: ({ row: { original: r } }) =>
          r.entityKey && LINK[r.entityType] ? (
            <Link href={LINK[r.entityType](r.entityKey)} className="font-medium text-primary hover:underline">
              {r.entityKey}
            </Link>
          ) : (
            <span className="font-medium">{r.entityKey}</span>
          ),
      },
      { id: "table", header: "Bảng dữ liệu", cell: ({ row: { original: r } }) => <span className="whitespace-nowrap">{tableLabel(r.entityType)}</span> },
      { id: "cmd", header: "Lệnh", cell: ({ row: { original: r } }) => <Badge tone={TONE[r.action as keyof typeof TONE] ?? "muted"}>{r.action}</Badge> },
      {
        id: "changes",
        header: "Nội dung thay đổi",
        cell: ({ row: { original: r } }) => (
          <div className="min-w-80 max-w-[640px] text-xs break-words whitespace-normal">
            <Changes row={r} />
          </div>
        ),
      },
      { id: "actor", header: "Người thao tác", cell: ({ row: { original: r } }) => <span className="whitespace-nowrap">{r.actorName ?? "Hệ thống"}</span> },
      { id: "role", header: "Vai trò", cell: ({ row: { original: r } }) => <span className="text-xs whitespace-nowrap text-muted-foreground">{r.actorRole ?? ""}</span> },
    ],
    [],
  );
  return (
    <DataTable
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={pageSize}
      freeze={2}
      empty={
        filtered
          ? "Không có dòng nào khớp bộ lọc."
          : "Chưa có thao tác nào được ghi. Mọi thay đổi từ bây giờ (sửa vận đơn, thêm khách, tạo bảng kê, phiếu thu, đăng nhập…) sẽ hiện ở đây."
      }
    />
  );
}
