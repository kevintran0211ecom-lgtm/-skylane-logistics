"use client";
/** Tài khoản cổng khách của 1 khách hàng — tối đa 1 tài khoản (email = tên đăng nhập) */
import { useActionState, useEffect, useState } from "react";
import { KeyRound, Lock, LockOpen, Mail, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { createCustomerAccount, updateCustomerAccount } from "@/lib/portal/account-actions";
import { submitWithoutReset } from "@/lib/form-submit";
import type { CustomerRow } from "@/lib/catalog/queries";

export const accountBadge = (r: CustomerRow) =>
  !r.accountId ? null : !r.accountActive ? <Badge tone="muted">Đã khóa</Badge> : r.accountMustChange ? <Badge tone="warning">Chờ đổi MK</Badge> : <Badge tone="success">Hoạt động</Badge>;

export const dtVi = (s: string | null) =>
  s ? new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Saigon", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : "Chưa đăng nhập";

export function AccountPanel({ row, loginUrl, onDone }: { row: CustomerRow; loginUrl: string; onDone: (msg?: string) => void }) {
  const [created, createAction, creating] = useActionState(createCustomerAccount, null);
  const [updated, updateAction, updating] = useActionState(updateCustomerAccount, null);
  const [editEmail, setEditEmail] = useState(false);
  useEffect(() => {
    if (created?.ok) onDone(created.message);
  }, [created, onDone]);
  useEffect(() => {
    if (updated?.ok) onDone(updated.message);
  }, [updated, onDone]);
  const err = (created && !created.ok && created) || (updated && !updated.ok && updated) || null;

  return (
    <div className="grid gap-4">
      {err && <Alert tone="danger">{err.error}</Alert>}
      {!row.accountId ? (
        <form onSubmit={submitWithoutReset(createAction)} className="grid gap-2">
          <input type="hidden" name="customerCode" value={row.customerCode} />
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Email khách cung cấp (= tên đăng nhập)" htmlFor="acc-email" className="min-w-72 flex-1" error={created && !created.ok ? created.fieldErrors?.email : undefined}>
              <Input id="acc-email" name="email" type="email" required placeholder="khachhang@congty.com" defaultValue={row.email ?? ""} />
            </Field>
            <Button type="submit" disabled={creating}>
              <UserPlus /> {creating ? "Đang tạo…" : "Tạo tài khoản"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Mỗi khách 1 tài khoản. Mật khẩu mặc định <b>123456</b> — gửi cho khách link {loginUrl}, email và mật khẩu mặc định; khách phải đổi mật khẩu ngay lần đầu.
          </p>
        </form>
      ) : (
        <form onSubmit={submitWithoutReset(updateAction)} className="grid gap-3">
          <input type="hidden" name="id" value={row.accountId} />
          <div className="grid gap-1 rounded-md border p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <b>{row.accountEmail}</b> {accountBadge(row)}
            </div>
            <span className="text-muted-foreground">Đăng nhập gần nhất: {dtVi(row.accountLastLogin ? String(row.accountLastLogin) : null)}</span>
            <span className="text-muted-foreground">Link đăng nhập: <span className="select-all text-foreground">{loginUrl}</span></span>
          </div>
          {editEmail && (
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Email đăng nhập mới" htmlFor="acc-new-email" className="min-w-72 flex-1" error={updated && !updated.ok ? updated.fieldErrors?.email : undefined}>
                <Input id="acc-new-email" name="email" type="email" required defaultValue={row.accountEmail ?? ""} />
              </Field>
              <Button type="submit" name="op" value="email" disabled={updating}>
                Lưu email
              </Button>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {!editEmail && (
              <Button type="button" variant="outline" onClick={() => setEditEmail(true)}>
                <Mail /> Đổi email
              </Button>
            )}
            <Button
              type="submit"
              name="op"
              value="reset"
              variant="outline"
              disabled={updating}
              formNoValidate
              onClick={(e) => {
                if (!confirm(`Đặt lại mật khẩu ${row.accountEmail} về 123456?`)) e.preventDefault();
              }}
            >
              <KeyRound /> Đặt lại mật khẩu
            </Button>
            <Button type="submit" name="op" value={row.accountActive ? "lock" : "unlock"} variant="outline" disabled={updating} formNoValidate>
              {row.accountActive ? (
                <>
                  <Lock /> Khóa
                </>
              ) : (
                <>
                  <LockOpen /> Mở khóa
                </>
              )}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
