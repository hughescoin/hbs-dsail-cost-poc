"use client"

import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import type { PassSummary } from "@/lib/ledger"
import { formatInt, formatMoney, formatMoneyExact } from "@/lib/format"
import { TooltipRow } from "./chart-parts"

const config = {
  full: { label: "Full run", color: "var(--chart-1)" },
  partial: { label: "Partial run", color: "var(--chart-2)" },
} satisfies ChartConfig

export function RunsChart({ summary }: { summary: PassSummary }) {
  const rows = summary.buildRuns.map((run) => ({
    id: run.id,
    costUsd: run.costUsd,
    calls: run.modelCalls,
    kind: run.fullRun ? ("full" as const) : ("partial" as const),
    fill: run.fullRun ? config.full.color : config.partial.color,
    label: formatMoney(run.costUsd),
  }))
  const max = Math.max(0, ...rows.map((r) => r.costUsd))
  const description = rows
    .map((r) => `${r.id} ${r.label}${r.kind === "full" ? " (full run)" : ""}`)
    .join(", ")

  return (
    <figure className="rounded-md border border-border bg-card p-4 md:p-6">
      <figcaption className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between">
        <span className="text-xl font-semibold">Cost per test run</span>
        <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {(Object.keys(config) as (keyof typeof config)[]).map((key) => (
            <span key={key} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-2.5 rounded-[2px]"
                style={{ background: config[key].color }}
              />
              {config[key].label}
            </span>
          ))}
        </span>
      </figcaption>
      <ChartContainer
        config={config}
        role="img"
        aria-label={`Cost of each local test run: ${description}.`}
        className="aspect-auto h-64 w-full"
      >
        <BarChart data={rows} margin={{ top: 22, right: 4, bottom: 0, left: 4 }}>
          <XAxis dataKey="id" tickLine={false} axisLine={false} tickMargin={8} fontSize={12} />
          <YAxis hide domain={[0, max > 0 ? max * 1.1 : 1]} />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.5 }}
            content={
              <ChartTooltipContent
                hideIndicator
                labelFormatter={(_, payload) => {
                  const row = payload?.[0]?.payload
                  return row ? `${row.id} · ${config[row.kind as keyof typeof config].label}` : ""
                }}
                formatter={(value, _name, item) => (
                  <div className="flex w-full flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <TooltipRow
                        color={item.payload.fill}
                        label="Cost"
                        value={formatMoneyExact(Number(value))}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="size-2.5 shrink-0" aria-hidden />
                      <span className="text-muted-foreground">Model calls</span>
                      <span className="ml-auto pl-4 font-medium tabular-nums text-foreground">
                        {formatInt(item.payload.calls)}
                      </span>
                    </div>
                  </div>
                )}
              />
            }
          />
          <Bar dataKey="costUsd" radius={[2, 2, 0, 0]} maxBarSize={56}>
            {rows.map((row) => (
              <Cell key={row.id} fill={row.fill} />
            ))}
            <LabelList
              dataKey="label"
              position="top"
              offset={6}
              fontSize={12}
              fontWeight={600}
              style={{ fill: "var(--foreground)" }}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
    </figure>
  )
}
