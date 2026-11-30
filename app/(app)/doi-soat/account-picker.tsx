"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/form";
import { addReceiveAccountAction } from "@/lib/receipts/actions";

/**
 * Chọn Tài khoản nhận (name="receivedAccount") từ danh mục + thêm nhanh tài khoản mới (vd. Tiền mặt).
 * Giá trị cũ không còn trong danh mục vẫn được giữ nguyên để sửa phiếu không làm đổi lịch sử.
 */
export function AccountPicker({ id, accounts, defaultValue, canAdd }: { id: string; accounts: string[]; defaultValue: string; canAdd: boolean }) {
  const [list, setList] = useState(() => (defaultValue && !accounts.includes(defaultValue) ? [...accounts, defaultValue] : accounts));
  const [value, setValue] = useState(defaultValue);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const add = () =>
    start(async () => {
      const r = await addReceiveAccountAction(name);
      if (!r) return;
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      const n = r.data!.name;
      setList((l) => (l.includes(n) ? l : [...l, n]));
      setValue(n);
      setName("");
      setAdding(false);
      setMsg({ ok: true, text: r.message ?? "" });
    });

  return (
    <div className="grid gap-1">
      <div className="flex gap-1">
        <NativeSelect id={id} name="receivedAccount" value={value} onChange={(e) => setValue(e.target.value)} className="flex-1">
          {list.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </NativeSelect>
        {canAdd && (
          <Button type="button" variant="outline" size="icon" title="Thêm tài khoản nhận" aria-label="Thêm tài khoản nhận" onClick={() => setAdding((v) => !v)}>
            <Plus />
          </Button>
        )}
      </div>
      {adding && (
        <div className="flex gap-1">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            placeholder="VD: Tiền mặt, VCB - 0123… (TÊN)"
            maxLength={80}
            autoFocus
            aria-label="Tên tài khoản nhận mới"
          />
          <Button type="button" size="sm" disabled={pending || !name.trim()} onClick={add}>
            {pending ? "Đang lưu…" : "Lưu"}
          </Button>
        </div>
      )}
      {msg && <p className={`text-xs ${msg.ok ? "text-emerald-700" : "text-destructive"}`}>{msg.text}</p>}
    </div>
  );
}
