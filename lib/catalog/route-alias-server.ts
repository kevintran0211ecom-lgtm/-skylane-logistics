import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { routes } from "@/drizzle/schema";
import { buildRouteAliases, type RouteAliases } from "./route-alias";

/** Bảng tên tuyến cho khách (đọc 1 lần mỗi request) */
export const getRouteAliases = cache(async (): Promise<RouteAliases> => {
  const rows = await db.select({ routeCode: routes.routeCode, customerName: routes.customerName }).from(routes);
  return buildRouteAliases(rows);
});
