"use server";

import { validateRouteName } from "./route-name";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { dbErrorMessage } from "@/lib/db/errors";
import { formToObject, zodFieldErrors, type ActionState } from "@/lib/action-state";
import { customers, priceGroups, routes, suppliers } from "@/drizzle/schema";
import { customerSchema, priceGroupSchema, routeSchema } from "./schemas";
import { validateCustomerRouteName } from "./route-alias";
import { repriceMessage, repriceOpenOrdersOfCustomers } from "@/lib/orders/reprice";
import { createGroupOwnTable, getPriceGroupDetail, GroupTableError, setCustomerGroup, type PriceGroupDetail } from "@/lib/pricing/group-service";
import { isIsoDate, viDate } from "@/lib/pricing/versioning";
import { guard } from "@/lib/auth/session";

// =============================================================================
// Khách hàng
// =============================================================================
export async function saveCustomer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const g = await guard("catalog.manage");
  if (!g.ok) return g;
  const parsed = customerSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Vui lòng kiểm tra lại thông tin.", fieldErrors: zodFieldErrors(parsed.error.issues) };
  }
  const d = parsed.data;
  if (d.syncEnabled && d.syncSourceType === "NONE") {
    return { ok: false, error: "Chọn nguồn đồng bộ trước khi bật đồng bộ.", fieldErrors: { syncSourceType: "Chọn nguồn đồng bộ" } };
  }
  if (d.syncSourceType === "GOOGLE_SHEET" && d.syncEnabled && !d.syncUrl) {
    return { ok: false, error: "Nhập link Google Sheet nguồn.", fieldErrors: { syncUrl: "Nhập link Google Sheet" } };
  }
  const values = {
    name: d.name,
    phone: d.phone,
    email: d.email?.toLowerCase() ?? null,
    address: d.address,
    saleUserId: d.saleUserId,
    priceGroupCode: d.priceGroupCode,
    priceAdjustPct: d.priceAdjustPct,
    currency: d.currency,
    syncSourceType: d.syncSourceType,
    syncEnabled: d.syncEnabled,
    syncConfig: d.syncSourceType === "NONE" ? {} : { url: d.syncUrl ?? undefined, sheet: d.syncSheet ?? undefined },
    note: d.note,
  };
  let extra = "";
  try {
    await db.transaction(async (tx) => {
      if (d.priceGroupCode) {
        const [grp] = await tx.select({ code: priceGroups.code }).from(priceGroups).where(eq(priceGroups.code, d.priceGroupCode));
        if (!grp) throw new Error("NO_GROUP");
      }
      if (d.mode === "create") {
        await tx.insert(customers).values({ customerCode: d.customerCode, ...values });
      } else {
        const [old] = await tx
          .select({ g: customers.priceGroupCode, p: customers.priceAdjustPct })
          .from(customers)
          .where(eq(customers.customerCode, d.customerCode))
          .for("update");
        if (!old) throw new Error("NOT_FOUND");
        await tx.update(customers).set(values).where(eq(customers.customerCode, d.customerCode));
        // Đổi nhóm giá / % điều chỉnh → tính lại giá bán các đơn chưa khóa giá
        if (old.g !== d.priceGroupCode || Number(old.p) !== Number(d.priceAdjustPct)) {
          extra = repriceMessage(await repriceOpenOrdersOfCustomers(tx, [d.customerCode]));
        }
      }
    });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") return { ok: false, error: `Không tìm thấy khách hàng ${d.customerCode}.` };
    if (e instanceof Error && e.message === "NO_GROUP") {
      return { ok: false, error: `Nhóm giá ${d.priceGroupCode} chưa có — tạo ở mục Nhóm giá.`, fieldErrors: { priceGroupCode: "Nhóm giá chưa có" } };
    }
    return { ok: false, error: dbErrorMessage(e) };
  }
  revalidatePath("/khach-hang");
  revalidatePath("/don-hang");
  return {
    ok: true,
    message: `${d.mode === "create" ? `Đã thêm khách hàng ${d.customerCode}` : `Đã cập nhật ${d.customerCode}`}${extra ? `; ${extra}` : ""}.`,
  };
}

// =============================================================================
// Nhóm giá — % so với bảng giá chung (bảng giá riêng của nhóm nhập ở Kho bảng giá)
// =============================================================================
export async function savePriceGroup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const g = await guard("catalog.manage");
  if (!g.ok) return g;
  const parsed = priceGroupSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Vui lòng kiểm tra lại thông tin.", fieldErrors: zodFieldErrors(parsed.error.issues) };
  }
  const d = parsed.data;
  const values = { name: d.name, adjustPct: d.adjustPct, note: d.note };
  let extra = "";
  try {
    await db.transaction(async (tx) => {
      if (d.mode === "create") {
        await tx.insert(priceGroups).values({ code: d.code, ...values });
        return;
      }
      const [old] = await tx.select({ pct: priceGroups.adjustPct }).from(priceGroups).where(eq(priceGroups.code, d.code)).for("update");
      if (!old) throw new Error("NOT_FOUND");
      await tx.update(priceGroups).set(values).where(eq(priceGroups.code, d.code));
      if (Number(old.pct) !== Number(d.adjustPct)) {
        const members = await tx.select({ c: customers.customerCode }).from(customers).where(eq(customers.priceGroupCode, d.code));
        extra = repriceMessage(await repriceOpenOrdersOfCustomers(tx, members.map((m) => m.c)));
      }
    });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") return { ok: false, error: `Không tìm thấy nhóm giá ${d.code}.` };
    return { ok: false, error: dbErrorMessage(e) };
  }
  revalidatePath("/nhom-gia");
  revalidatePath("/khach-hang");
  return { ok: true, message: `${d.mode === "create" ? "Đã thêm" : "Đã cập nhật"} nhóm giá ${d.code}${extra ? `; ${extra}` : ""}.` };
}

// =============================================================================
// Tuyến vận chuyển
// =============================================================================
export async function saveRoute(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const g = await guard("catalog.manage");
  if (!g.ok) return g;
  const parsed = routeSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { ok: false, error: "Vui lòng kiểm tra lại thông tin.", fieldErrors: zodFieldErrors(parsed.error.issues) };
  }
  const d = parsed.data;
  const aliasErr = await customerNameError(d.customerName, d.routeCode);
  if (aliasErr) return { ok: false, error: aliasErr, fieldErrors: { customerName: aliasErr } };
  // Tên tuyến là thứ hiển thị khắp hệ thống nội bộ → không được trùng tên / mã tuyến khác
  const nameErr = validateRouteName(d.name, d.routeCode, await db.select({ routeCode: routes.routeCode, name: routes.name }).from(routes));
  if (nameErr) return { ok: false, error: nameErr, fieldErrors: { name: nameErr } };
  const values = {
    name: d.name.trim().replace(/\s+/g, " "),
    customerName: d.customerName?.trim().replace(/\s+/g, " ") || null,
    supplierCode: d.supplierCode,
    serviceType: d.serviceType,
    weightCalcMode: d.weightCalcMode,
    dimDivisor: d.dimDivisor,
    note: d.note,
  };
  try {
    await db.transaction(async (tx) => {
      if (d.supplierCode) {
        await tx.insert(suppliers).values({ supplierCode: d.supplierCode, name: d.supplierCode }).onConflictDoNothing();
      }
      if (d.mode === "create") {
        await tx.insert(routes).values({ routeCode: d.routeCode, ...values });
      } else {
        const res = await tx.update(routes).set(values).where(eq(routes.routeCode, d.routeCode)).returning({ code: routes.routeCode });
        if (res.length === 0) throw new Error("NOT_FOUND");
      }
    });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_FOUND") return { ok: false, error: `Không tìm thấy tuyến ${d.routeCode}.` };
    return { ok: false, error: dbErrorMessage(e) };
  }
  // Tên tuyến hiện ở mọi trang nội bộ → làm mới toàn bộ
  revalidatePath("/", "layout");
  return { ok: true, message: d.mode === "create" ? `Đã thêm tuyến ${d.routeCode}.` : `Đã cập nhật tuyến ${d.routeCode}.` };
}

async function customerNameError(name: string | null | undefined, routeCode: string) {
  if (!name?.trim()) return null;
  const rows = await db.select({ routeCode: routes.routeCode, customerName: routes.customerName }).from(routes);
  return validateCustomerRouteName(name, routeCode, rows);
}

/** Đặt / đổi tên tuyến hiển thị cho khách (từ Kho bảng giá) — trống = khách thấy mã tuyến */
export async function setRouteCustomerNameAction(routeCode: string, name: string): Promise<ActionState> {
  const g = await guard("pricing.manage");
  if (!g.ok) return g;
  const code = routeCode.trim().toUpperCase();
  const clean = name.trim().replace(/\s+/g, " ");
  const err = await customerNameError(clean, code);
  if (err) return { ok: false, error: err };
  try {
    const res = await db.transaction((tx) => tx.update(routes).set({ customerName: clean || null }).where(eq(routes.routeCode, code)).returning({ code: routes.routeCode }));
    if (res.length === 0) return { ok: false, error: `Không tìm thấy tuyến ${code}.` };
  } catch (e) {
    return { ok: false, error: dbErrorMessage(e) };
  }
  revalidatePath("/tuyen");
  revalidatePath("/bang-gia", "layout");
  return { ok: true, message: clean ? `Khách sẽ thấy tuyến ${code} là “${clean}”.` : `Đã bỏ tên cho khách — khách thấy mã tuyến ${code}.` };
}

// =============================================================================
// Nhóm giá: chi tiết bảng giá theo tuyến, thêm tuyến bảng giá riêng, gán khách
// =============================================================================
export async function getPriceGroupDetailAction(code: string): Promise<{ ok: true; data: PriceGroupDetail } | { ok: false; error: string }> {
  const g = await guard("catalog.view");
  if (!g.ok) return g;
  const d = await getPriceGroupDetail(code);
  return d ? { ok: true, data: d } : { ok: false, error: `Không tìm thấy nhóm giá ${code}.` };
}

export async function addGroupOwnTableAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const g = await guard("pricing.manage");
  if (!g.ok) return g;
  const groupCode = String(fd.get("groupCode") ?? "").trim().toUpperCase();
  const routeCode = String(fd.get("routeCode") ?? "").trim().toUpperCase();
  const effectiveFrom = String(fd.get("effectiveFrom") ?? "");
  if (!routeCode) return { ok: false, error: "Chọn tuyến.", fieldErrors: { routeCode: "Chọn tuyến" } };
  if (!isIsoDate(effectiveFrom)) return { ok: false, error: "Chọn ngày hiệu lực.", fieldErrors: { effectiveFrom: "Chọn ngày hiệu lực" } };
  try {
    const r = await createGroupOwnTable(groupCode, routeCode, effectiveFrom);
    revalidatePath("/nhom-gia");
    revalidatePath("/bang-gia");
    const extra = repriceMessage(r.reprice);
    return { ok: true, message: `Đã tạo bảng giá bán riêng tuyến ${routeCode} cho nhóm ${groupCode} từ ${viDate(effectiveFrom)}${r.result.closed.length ? ` (chốt ${r.result.closed.length} phiên bản riêng cũ)` : ""}${extra ? `; ${extra}` : ""}.` };
  } catch (e) {
    if (e instanceof GroupTableError) return { ok: false, error: e.message };
    return { ok: false, error: e instanceof Error && /Trùng|chồng/i.test(e.message) ? e.message : dbErrorMessage(e, "Không tạo được bảng giá riêng.") };
  }
}

export async function setCustomerGroupAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const g = await guard("catalog.manage");
  if (!g.ok) return g;
  const customerCode = String(fd.get("customerCode") ?? "").trim().toUpperCase();
  const groupCode = String(fd.get("groupCode") ?? "").trim().toUpperCase() || null;
  if (!customerCode) return { ok: false, error: "Chọn khách hàng." };
  try {
    const extra = repriceMessage(await setCustomerGroup(customerCode, groupCode));
    revalidatePath("/nhom-gia");
    revalidatePath("/khach-hang");
    return { ok: true, message: `${groupCode ? `Đã chuyển ${customerCode} vào nhóm ${groupCode}` : `Đã bỏ ${customerCode} khỏi nhóm (dùng giá chung)`}${extra ? `; ${extra}` : ""}.` };
  } catch (e) {
    if (e instanceof GroupTableError) return { ok: false, error: e.message };
    return { ok: false, error: dbErrorMessage(e) };
  }
}
