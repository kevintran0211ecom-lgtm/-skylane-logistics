"use client";

import { useActionState, useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { CancelButton } from "@/components/cancel-button";
import { ActiveBadge } from "@/components/active-badge";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, Pencil, Plus, UserRound } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, NativeSelect, Textarea } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { submitWithoutReset } from "@/lib/form-submit";
import { saveCustomer } from "@/lib/catalog/actions";
import type { CustomerRow } from "@/lib/catalog/queries";
import { SYNC_SOURCES } from "@/lib/labels";
import { startViewAs } from "@/lib/portal/actions";
import { AccountPanel, accountBadge } from "./account-panel";

type Option = { code: string; name: string; adjustPct: string };
type User = { id: string; fullName: string };

export function CustomersView(props: {
  rows: CustomerRow[];
  total: number;
  page: number;
  pageSize: number;
  groups: Option[];
  users: User[];
  canManage: boolean;
  canAccounts: boolean;
  portalUrl: string | null;
}) {
  const [editing, setEditing] = useState<CustomerRow | "new" | null>(null);
  const [account, setAccount] = useState<CustomerRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewing, startView] = useTransition();
  const [origin, setOrigin] = useState(props.portalUrl ?? "");
  useEffect(() => {
    if (!props.portalUrl) setOrigin(window.location.origin);
  }, [props.portalUrl]);
  const loginUrl = `${origin}/portal/dang-nhap`;
  const closeAccount = useCallback((msg?: string) => {
    setAccount(null);
    if (msg) setNotice(msg);
  }, []);

  const columns = useMemo<ColumnDef<CustomerRow, unknown>[]>(
    () => [
      { header: "Mã KH", accessorKey: "customerCode", cell: ({ row }) => <span className="font-medium">{row.original.customerCode}</span> },
      { header: "Tên khách hàng", accessorKey: "name" },
      { header: "Sale phụ trách", cell: ({ row }) => row.original.saleName ?? <span className="text-muted-foreground">—</span> },
      {
        header: "Nhóm giá",
        cell: ({ row }) => (row.original.priceGroupCode ? <Badge tone="info">{row.original.priceGroupCode}</Badge> : <span className="text-muted-foreground">Chung</span>),
      },
      {
        header: "Điều chỉnh",
        cell: ({ row }) => {
          const n = Number(row.original.priceAdjustPct);
          return n === 0 ? "0%" : <span className={n < 0 ? "text-emerald-700" : "text-amber-700"}>{n > 0 ? "+" : ""}{n.toLocaleString("vi-VN")}%</span>;
        },
      },
      { header: "Tiền tệ", accessorKey: "currency" },
      {
        header: "Đồng bộ",
        cell: ({ row }) =>
          row.original.syncEnabled ? (
            <Badge tone="success">{SYNC_SOURCES.find((s) => s.value === row.original.syncSourceType)?.label}</Badge>
          ) : (
            <span className="text-muted-foreground">Tắt</span>
          ),
      },
      {
        header: "Tài khoản cổng",
        cell: ({ row: { original: r } }) =>
          r.accountId ? (
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="max-w-48 truncate" title={r.accountEmail ?? ""}>
                {r.accountEmail}
              </span>
              {accountBadge(r)}
            </span>
          ) : (
            <span className="text-muted-foreground">Chưa có</span>
          ),
      },
      { header: "Trạng thái", cell: ({ row }) => <ActiveBadge active={row.original.isActive} reason={row.original.inactiveReason} at={row.original.inactiveAt} /> },
      {
        id: "actions",
        header: "",
        cell: ({ row: { original: r } }) => (
          <div className="flex justify-end gap-1 whitespace-nowrap">
            {props.canAccounts && (
              <Button variant="ghost" size="sm" onClick={() => setAccount(r)} title="Tài khoản cổng khách">
                <UserRound /> Tài khoản
              </Button>
            )}
            <Button variant="ghost" size="sm" disabled={viewing || !r.isActive} onClick={() => startView(() => startViewAs(r.customerCode))} title="Mở cổng khách hàng đúng như khách thấy (chỉ xem)">
              <Eye /> Xem như khách
            </Button>
            {props.canManage && r.isActive && (
              <Button variant="ghost" size="icon" onClick={() => setEditing(r)} aria-label={`Sửa ${r.customerCode}`}>
                <Pencil />
              </Button>
            )}
            {props.canManage && <CancelButton kind="customer" id={r.customerCode} active={r.isActive} />}
          </div>
        ),
      },
    ],
    [props.canManage, props.canAccounts, viewing],
  );

  return (
    <>
      {props.canManage && (
        <div className="mb-3 flex justify-end">
          <Button onClick={() => setEditing("new")}>
            <Plus /> Thêm khách hàng
          </Button>
        </div>
      )}
      {notice && (
        <Alert tone="success" className="mb-3">
          {notice}
        </Alert>
      )}
      <DataTable columns={columns} data={props.rows} total={props.total} page={props.page} pageSize={props.pageSize} empty="Chưa có khách hàng." />
      <Dialog open={account !== null} onOpenChange={(o) => !o && setAccount(null)} title={account ? `Tài khoản cổng khách — ${account.customerCode} · ${account.name}` : ""} className="max-w-xl">
        {account && <AccountPanel key={account.customerCode} row={account} loginUrl={loginUrl} onDone={closeAccount} />}
      </Dialog>
      <Dialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Thêm khách hàng" : `Sửa khách hàng ${editing?.customerCode ?? ""}`}
        className="max-w-2xl"
      >
        {editing !== null && (
          <CustomerForm
            key={editing === "new" ? "new" : editing.customerCode}
            row={editing === "new" ? null : editing}
            groups={props.groups}
            users={props.users}
            onDone={(msg) => {
              setEditing(null);
              if (msg) setNotice(msg);
            }}
          />
        )}
      </Dialog>
    </>
  );
}

function CustomerForm({ row, groups, users, onDone }: { row: CustomerRow | null; groups: Option[]; users: User[]; onDone: (message?: string) => void }) {
  const [state, action, pending] = useActionState(saveCustomer, null);
  const [syncSource, setSyncSource] = useState<string>(row?.syncSourceType ?? "NONE");
  useEffect(() => {
    if (state?.ok) onDone(state.message);
  }, [state, onDone]);
  const err = state && !state.ok ? state.fieldErrors ?? {} : {};

  return (
    <form onSubmit={submitWithoutReset(action)} className="grid gap-4">
      <input type="hidden" name="mode" value={row ? "edit" : "create"} />
      {state && !state.ok && <Alert tone="danger">{state.error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Mã khách hàng *" htmlFor="customerCode" error={err.customerCode} hint={row ? "Không đổi được mã" : "VD: SKL116 (tự viết hoa)"}>
          <Input id="customerCode" name="customerCode" defaultValue={row?.customerCode} readOnly={!!row} required autoFocus={!row} />
        </Field>
        <Field label="Tên khách hàng *" htmlFor="name" error={err.name} className="sm:col-span-2">
          <Input id="name" name="name" defaultValue={row?.name} required />
        </Field>
        <Field label="Điện thoại" htmlFor="phone" error={err.phone}>
          <Input id="phone" name="phone" defaultValue={row?.phone ?? ""} />
        </Field>
        <Field label="Email" htmlFor="email" error={err.email}>
          <Input id="email" name="email" type="email" defaultValue={row?.email ?? ""} />
        </Field>
        <Field label="Sale phụ trách" htmlFor="saleUserId" error={err.saleUserId} hint={users.length === 0 ? "Chưa có tài khoản Sale" : undefined}>
          <NativeSelect id="saleUserId" name="saleUserId" defaultValue={row?.saleUserId ?? ""}>
            <option value="">— Chưa gán —</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Địa chỉ" htmlFor="address" className="sm:col-span-3">
          <Input id="address" name="address" defaultValue={row?.address ?? ""} />
        </Field>
      </div>

      <fieldset className="grid gap-4 rounded-lg border p-4 sm:grid-cols-3">
        <legend className="px-1 text-sm font-medium">Giá bán</legend>
        <Field label="Nhóm giá" htmlFor="priceGroupCode" error={err.priceGroupCode} hint="Quản lý nhóm & % ở mục Nhóm giá">
          <NativeSelect id="priceGroupCode" name="priceGroupCode" defaultValue={row?.priceGroupCode ?? ""}>
            <option value="">Bảng giá chung</option>
            {groups.map((g) => (
              <option key={g.code} value={g.code}>
                {g.name} ({g.code}){Number(g.adjustPct) ? ` · ${Number(g.adjustPct) > 0 ? "+" : ""}${Number(g.adjustPct)}%` : ""}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="% điều chỉnh giá" htmlFor="priceAdjustPct" error={err.priceAdjustPct} hint="% riêng của khách, áp thêm trên giá nhóm / giá chung. VD: -5 = giảm 5%">
          <Input id="priceAdjustPct" name="priceAdjustPct" inputMode="decimal" defaultValue={row ? Number(row.priceAdjustPct).toString() : "0"} />
        </Field>
        <Field label="Tiền tệ" htmlFor="currency">
          <NativeSelect id="currency" name="currency" defaultValue={row?.currency ?? "VND"}>
            <option value="VND">VND</option>
            <option value="USD">USD</option>
          </NativeSelect>
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 rounded-lg border p-4 sm:grid-cols-3">
        <legend className="px-1 text-sm font-medium">Đồng bộ nguồn đơn</legend>
        <Field label="Nguồn" htmlFor="syncSourceType" error={err.syncSourceType}>
          <NativeSelect id="syncSourceType" name="syncSourceType" value={syncSource} onChange={(e) => setSyncSource(e.target.value)}>
            {SYNC_SOURCES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {syncSource === "GOOGLE_SHEET" && (
          <>
            <Field label="Link Google Sheet" htmlFor="syncUrl" error={err.syncUrl}>
              <Input id="syncUrl" name="syncUrl" type="url" defaultValue={row?.syncConfig?.url ?? ""} placeholder="https://docs.google.com/spreadsheets/d/…" />
            </Field>
            <Field label="Tab nhập đơn" htmlFor="syncSheet">
              <Input id="syncSheet" name="syncSheet" defaultValue={row?.syncConfig?.sheet ?? "DON"} />
            </Field>
          </>
        )}
        <label className="flex items-center gap-2 text-sm sm:col-span-3">
          <Checkbox name="syncEnabled" defaultChecked={row?.syncEnabled ?? false} disabled={syncSource === "NONE"} />
          Bật đồng bộ
        </label>
      </fieldset>

      <Field label="Ghi chú" htmlFor="note">
        <Textarea id="note" name="note" defaultValue={row?.note ?? ""} />
      </Field>
      <div className="flex items-center justify-end gap-3">
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => onDone()}>
            Hủy
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Đang lưu…" : "Lưu"}
          </Button>
        </div>
      </div>
    </form>
  );
}
