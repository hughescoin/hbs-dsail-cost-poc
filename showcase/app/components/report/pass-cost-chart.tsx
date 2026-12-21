"use client"

import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { passTag, passSummaries, passesWithData } from "@/lib/ledger"
import { formatMoney, formatMoneyExact } from "@/lib/format"
import { EndLabel, NOT_STARTED, passTick, segmentLabel, TooltipRow } from "./chart-parts"

const config = {
  sessions: { label: "Claude Code sessions", color: "var(--chart-1)" },
  localRuns: { label: "Local test runs", color: "var(--chart-2)" },
} satisfies ChartConfig

const ROW_HEIGHT = 68

export function PassCostChart() {
  const rows = passSummaries.map((s) => ({
    key: s.pass.id,
    title: `${passTag(s.pass)} · ${s.pass.name}`,
    sessions: s.hasData ? s.sessionCost : 0,
    localRuns: s.hasData ? s.localRunCost : 0,
    total: s.buildCost,
    sessionsLabel: s.hasData && s.sessionCost > 0 ? formatMoney(s.sessionCost) : "",
    localRunsLabel: s.hasData && s.localRunCost > 0 ? formatMoney(s.localRunCost) : "",
    totalLabel: s.hasData ? formatMoney(s.buildCost) : NOT_STARTED,
  }))
  const tickLabels = Object.fromEntries(
    passSummaries.map((s) => [
      s.pass.id,
      { eyebrow: passTag(s.pass), name: s.pass.name },
    ]),
  )
  const maxTotal = Math.max(0, ...rows.map((r) => r.total))
  const summary = passSummaries
    .map((s) =>
      s.hasData
        ? `${passTag(s.pass)}, ${s.pass.name}: ${formatMoney(s.buildCost)} (${formatMoney(s.sessionCost)} sessions, ${formatMoney(s.localRunCost)} local test runs)`
        : `${passTag(s.pass)}, ${s.pass.name}: ${NOT_STARTED}`,
    )
    .join(". ")

  return (
    <figure className="rounded-md border border-border bg-card p-4 md:p-6">
      <figcaption className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between">
        <span className="text-xl font-semibold">
          {passesWithData.length > 1 ? "Build cost by pass" : "Build cost by pass, so far"}
        </span>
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
        aria-label={`Build cost per pass, sessions and local test runs stacked. ${summary}.`}
        className="aspect-auto w-full"
        style={{ height: rows.length * ROW_HEIGHT + 8 }}
      >
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 4, right: 8, bottom: 4, left: 0 }}
          barCategoryGap="22%"
        >
          <XAxis type="number" hide domain={[0, maxTotal > 0 ? maxTotal * 1.35 : 1]} />
          <YAxis
            type="category"
            dataKey="key"
            width={116}
            tickLine={false}
            axisLine={false}
            tick={passTick(tickLabels)}
          />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.5 }}
            content={
              <ChartTooltipContent
                hideIndicator
                labelFormatter={(_, payload) => payload?.[0]?.payload?.title}
                formatter={(value, name, item) => {
                  const key = String(item.dataKey) as keyof typeof config
                  return (
                    <TooltipRow
                      color={config[key]?.color ?? "var(--chart-1)"}
                      label={config[key]?.label ?? name}
                      value={formatMoneyExact(Number(value))}
                    />
                  )
                }}
              />
            }
          />
          <Bar dataKey="sessions" stackId="cost" fill="var(--color-sessions)" stroke="var(--card)">
            <LabelList dataKey="sessionsLabel" content={segmentLabel("var(--primary-foreground)")} />
          </Bar>
          <Bar dataKey="localRuns" stackId="cost" fill="var(--color-localRuns)" stroke="var(--card)">
            <LabelList dataKey="localRunsLabel" content={segmentLabel("var(--local-runs-fg)")} />
            <LabelList dataKey="totalLabel" content={EndLabel} />
          </Bar>
        </BarChart>
      </ChartContainer>
    </figure>
  )
}
