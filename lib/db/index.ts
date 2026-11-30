import "server-only";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/drizzle/schema";
import * as relations from "@/drizzle/relations";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Thiếu biến môi trường DATABASE_URL");

// Giữ 1 pool duy nhất khi dev hot-reload
const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };

const client =
  globalForDb.pg ??
  postgres(url, {
    max: 10,
    prepare: false, // bắt buộc khi dùng Supabase transaction pooler (cổng 6543)
    connection: { TimeZone: "Asia/Saigon" },
  });

if (process.env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle(client, { schema: { ...schema, ...relations } });
export type DB = typeof db;
/** Kiểu transaction để truyền vào service (tạo/hủy bảng kê, ghi phiếu thu...) */
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

// =============================================================================
// Nhật ký thao tác: mỗi transaction được gắn "người thao tác" để trigger audit_row
// (sql/migrations/011) ghi vào audit_logs. Ghi ngoài transaction → "Hệ thống".
// =============================================================================
export type Actor = { id: string | null; name: string; role: string };
let actorResolver: (() => Promise<Actor | null>) | null = null;

/** Đăng ký hàm lấy người đang đăng nhập (lib/auth/session.ts) — tránh import vòng */
export function registerActorResolver(fn: () => Promise<Actor | null>) {
  actorResolver = fn;
}

const rawTransaction = db.transaction.bind(db);
db.transaction = (async (fn: (tx: Tx) => Promise<unknown>, config?: Parameters<DB["transaction"]>[1]) => {
  // Ngoài request (script, build) → không có phiên → bỏ qua
  const actor = actorResolver ? await actorResolver().catch(() => null) : null;
  return rawTransaction(async (tx) => {
    if (actor) {
      await tx.execute(
        sql`select set_config('app.actor_id', ${actor.id ?? ""}, true), set_config('app.actor_name', ${actor.name}, true), set_config('app.actor_role', ${actor.role}, true)`,
      );
    }
    return fn(tx);
  }, config);
}) as DB["transaction"];
