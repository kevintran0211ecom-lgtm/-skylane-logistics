import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { receiveAccounts } from "@/drizzle/schema";
import { normalizeAccountName } from "./format";
import { ReceiptError } from "./service";

/** Tài khoản nhận đang dùng, theo thứ tự hiển thị */
export async function listReceiveAccounts(): Promise<string[]> {
  const rows = await db
    .select({ name: receiveAccounts.name })
    .from(receiveAccounts)
    .where(eq(receiveAccounts.isActive, true))
    .orderBy(asc(receiveAccounts.sortOrder), asc(receiveAccounts.name));
  return rows.map((r) => r.name);
}

/** Thêm tài khoản nhận; trùng tên (không phân biệt hoa/thường) → trả về tên đã có và bật lại nếu đang ẩn */
export async function addReceiveAccount(raw: string): Promise<{ name: string; existed: boolean }> {
  const name = normalizeAccountName(raw);
  if (!name) throw new ReceiptError("Nhập tên tài khoản nhận.");
  if (name.length > 80) throw new ReceiptError("Tên tài khoản nhận tối đa 80 ký tự.");
  return db.transaction(async (tx) => {
    const [found] = await tx
      .update(receiveAccounts)
      .set({ isActive: true })
      .where(sql`lower(btrim(${receiveAccounts.name})) = lower(${name})`)
      .returning({ name: receiveAccounts.name });
    if (found) return { name: found.name, existed: true };
    await tx.insert(receiveAccounts).values({ name }).onConflictDoNothing();
    return { name, existed: false };
  });
}
