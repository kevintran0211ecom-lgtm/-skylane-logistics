import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appUsers, auditLogs, customerAccounts } from "@/drizzle/schema";
import { ROLE_LABEL } from "@/lib/auth/permissions";

/**
 * Ghi đăng nhập / đăng xuất vào Nhật ký thao tác (các thay đổi dữ liệu do trigger audit_row tự ghi).
 * Không bao giờ làm hỏng việc đăng nhập: lỗi ghi nhật ký bị bỏ qua.
 */
export async function logAuthEvent(userId: string, command: "Đăng nhập" | "Đăng xuất"): Promise<void> {
  try {
    const [[staff], [acc]] = await Promise.all([
      db
        .select({
          email: appUsers.email,
          fullName: appUsers.fullName,
          role: appUsers.role,
        })
        .from(appUsers)
        .where(eq(appUsers.id, userId)),
      db
        .select({
          email: customerAccounts.email,
          customerCode: customerAccounts.customerCode,
        })
        .from(customerAccounts)
        .where(eq(customerAccounts.id, userId)),
    ]);
    if (!staff && !acc) return;
    await db.insert(auditLogs).values({
      entityType: "auth",
      entityId: userId,
      entityKey: staff?.email ?? acc!.email,
      action: command,
      changes: {},
      actorId: staff ? userId : null,
      actorName: staff ? staff.fullName || staff.email : `${acc!.email} (${acc!.customerCode})`,
      actorRole: staff ? ROLE_LABEL[staff.role] : "Khách hàng",
    });
  } catch {
    // bỏ qua
  }
}
