"use client";

import { useState } from "react";
import { LineChart } from "@/components/charts/line-chart";
import type { ChartMetric, ChartPoint } from "@/lib/dashboard/queries";
import { cn, formatMoney } from "@/lib/utils";

/** Mỗi loại hình dịch vụ (theo Tuyến vận chuyển báo khách) là một đường */
const SERIES = [
  { key: "EPK", name: "EPK", color: "var(--series-1)" },
  { key: "CPN", name: "CPN", color: "var(--series-2)" },
  { key: "CT", name: "CT", color: "var(--series-3)" },
];

const kgFmt = (v: number) => v.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

const METRICS: { key: ChartMetric; label: string; unit: string; format: (v: number) => string }[] = [
  { key: "revenue", label: "Doanh thu", unit: "VND", format: (v) => `${formatMoney(v)} đ` },
  { key: "weight", label: "Trọng lượng tính phí", unit: "kg", format: (v) => `${kgFmt(v)} kg` },
  { key: "orders", label: "Số đơn", unit: "đơn", format: (v) => `${v.toLocaleString("vi-VN")} đơn` },
];

export function RevenueChart({ chart, granularity }: { chart: Record<ChartMetric, ChartPoint[]>; granularity: "day" | "month" }) {
  const [metric, setMetric] = useState<ChartMetric>("revenue");
  const m = METRICS.find((x) => x.key === metric)!;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <div className="min-w-0 flex-1">
        <LineChart
          title={`${m.label} theo loại hình dịch vụ, theo ${granularity === "month" ? "tháng" : "ngày"} (${m.unit})`}
          data={chart[metric]}
          series={SERIES}
          formatValue={m.format}
          formatBucket={(b) => (granularity === "month" ? `${b.slice(5, 7)}/${b.slice(0, 4)}` : `${b.slice(8, 10)}/${b.slice(5, 7)}`)}
        />
      </div>
      <div role="radiogroup" aria-label="Xem theo" className="flex shrink-0 gap-2 lg:w-48 lg:flex-col lg:border-l lg:pl-4">
        <p className="hidden text-xs text-muted-foreground lg:block">Xem theo</p>
        {METRICS.map((x) => (
          <button
            key={x.key}
            type="button"
            role="radio"
            aria-checked={metric === x.key}
            onClick={() => setMetric(x.key)}
            className={cn(
              "flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted",
              metric === x.key ? "font-medium text-primary" : "text-muted-foreground",
            )}
          >
            <span className={cn("inline-flex size-4 shrink-0 items-center justify-center rounded-full border", metric === x.key ? "border-primary" : "border-muted-foreground/40")}>
              {metric === x.key && <span className="size-2 rounded-full bg-primary" />}
            </span>
            {x.label}
          </button>
        ))}
      </div>
    </div>
  );
}
