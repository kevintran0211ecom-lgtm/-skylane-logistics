import { getStatement } from "@/lib/statements/service";
import { buildStatementXlsx } from "@/lib/statements/excel";
import { authorize } from "@/lib/auth/session";
import { createZip, uniqueFileNames } from "@/lib/zip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const MAX = 200;

/** Tải hàng loạt bảng kê: POST ids=1,2,3 → 1 file .zip gồm từng bảng kê .xlsx (đúng mẫu tải lẻ) */
export async function POST(req: Request) {
  let user;
  try {
    user = await authorize("statements.view");
  } catch {
    return new Response("Không có quyền", { status: 403 });
  }
  const raw = String((await req.formData()).get("ids") ?? "");
  const ids = [...new Set(raw.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) return new Response("Chưa chọn bảng kê nào.", { status: 400 });
  if (ids.length > MAX) return new Response(`Tối đa ${MAX} bảng kê mỗi lần tải.`, { status: 400 });

  const files: { name: string; data: Uint8Array }[] = [];
  for (const id of ids) {
    // tuần tự để không giữ quá nhiều workbook trong bộ nhớ cùng lúc
    const st = await getStatement(id);
    if (!st || (user.saleScope && st.saleUserId !== user.saleScope)) continue;
    files.push({ name: `${st.name}.xlsx`, data: new Uint8Array(await buildStatementXlsx(st)) });
  }
  if (files.length === 0) return new Response("Không tìm thấy bảng kê", { status: 404 });
  const names = uniqueFileNames(files.map((f) => f.name));
  const zip = createZip(files.map((f, i) => ({ name: names[i], data: f.data })));
  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Saigon" }).format(new Date());
  return new Response(zip.buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="Bang-ke-${stamp}-${files.length}.zip"`,
      "Cache-Control": "no-store",
      "X-File-Count": String(files.length),
    },
  });
}
