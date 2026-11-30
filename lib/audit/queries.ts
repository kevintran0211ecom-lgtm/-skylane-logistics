import "server-only";
import { and, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs } from "@/drizzle/schema";
import { searchMode } from "@/lib/search";
import { isIsoDate } from "@/lib/pricing/versioning";

export type AuditFilter = {
  q?: string;
  from?: string; // YYYY-MM-DD (giờ VN)
  to?: string;
  actor?: string;
  table?: string;
  cmd?: string;
};

/** Ngày (giờ VN) → mốc thời gian; "đến ngày" lấy hết ngày đó */
const vnStart = (d: string) => sql`(${d}::date)::timestamp AT TIME ZONE 'Asia/Saigon'`;
const vnEnd = (d: string) => sql`(${d}::date + 1)::timestamp AT TIME ZONE 'Asia/Saigon'`;

function where(f: AuditFilter): SQL | undefined {
  const c: (SQL | undefined)[] = [];
  const m = searchMode(f.q);
  if (m.kind === "codes") c.push(inArray(sql`upper(${auditLogs.entityKey})`, m.codes));
  if (m.kind === "like")
    c.push(or(ilike(auditLogs.entityKey, `%${m.term}%`), ilike(auditLogs.actorName, `%${m.term}%`), sql`${auditLogs.changes}::text ilike ${`%${m.term}%`}`));
  if (f.from && isIsoDate(f.from)) c.push(sql`${auditLogs.createdAt} >= ${vnStart(f.from)}`);
  if (f.to && isIsoDate(f.to)) c.push(sql`${auditLogs.createdAt} < ${vnEnd(f.to)}`);
  if (f.actor) c.push(eq(auditLogs.actorName, f.actor));
  if (f.table) c.push(eq(auditLogs.entityType, f.table));
  if (f.cmd) c.push(eq(auditLogs.action, f.cmd));
  return c.length ? and(...c) : undefined;
}

export async function listAuditLogs(f: AuditFilter & { page: number; pageSize: number }) {
  const w = where(f);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .where(w)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(f.pageSize)
      .offset((f.page - 1) * f.pageSize),
    db.select({ total: count() }).from(auditLogs).where(w),
  ]);
  return { rows, total };
}
export type AuditRow = Awaited<ReturnType<typeof listAuditLogs>>["rows"][number];

/** Danh sách người thao tác & bảng dữ liệu đã có (cho ô lọc) */
export async function auditFilterOptions() {
  const [actors, tables] = await Promise.all([
    db.selectDistinct({ v: auditLogs.actorName }).from(auditLogs).orderBy(auditLogs.actorName).limit(300),
    db.selectDistinct({ v: auditLogs.entityType }).from(auditLogs).orderBy(auditLogs.entityType),
  ]);
  return {
    actors: actors.map((a) => a.v).filter((v): v is string => !!v),
    tables: tables.map((t) => t.v),
  };
}

/** Xuất Excel theo bộ lọc (tối đa 20.000 dòng mới nhất) */
export async function exportAuditLogs(f: AuditFilter, limit = 20_000) {
  return db.select().from(auditLogs).where(where(f)).orderBy(desc(auditLogs.createdAt), desc(auditLogs.id)).limit(limit);
}
