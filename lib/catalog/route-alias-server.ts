import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { routes } from "@/drizzle/schema";
import { buildRouteAliases, routeLabelRecord, type RouteAliases } from "./route-alias";

const aliasRows = cache(() => db.select({ routeCode: routes.routeCode, customerName: routes.customerName }).from(routes));

/** Bảng tên tuyến cho khách (đọc 1 lần mỗi request) */
export const getRouteAliases = cache(async (): Promise<RouteAliases> => buildRouteAliases(await aliasRows()));

/** { mã thật: tên khách thấy } chỉ gồm tuyến đã đặt tên — truyền xuống component phía trình duyệt */
export const getRouteLabelRecord = cache(async (): Promise<Record<string, string>> => routeLabelRecord(await aliasRows()));
