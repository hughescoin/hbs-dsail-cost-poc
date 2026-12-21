"use client"

import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { passTag, passesWithData, phaseLabel } from "@/lib/ledger"
import { phaseColor, phaseTextColor, sortPhases } from "@/lib/phase-style"
import { formatMoney, formatMoneyExact } from "@/lib/format"
import { EndLabel, passTick, segmentLabel, TooltipRow } from "./chart-parts"

const ROW_HEIGHT = 72

export function PhaseChart() {
  const activePhases = sortPhases([
    ...new Set(
      passesWithData.flatMap((s) => s.phaseCosts.filter((p) => p.cost > 0).map((p) => p.phase)),
    ),
  ])
  const hasLocalRuns = passesWithData.some((s) => s.localRunCost > 0)

  const config: ChartConfig = {
    ...Object.fromEntries(
      activePhases.map((phase) => [phase, { label: phaseLabel(phase), color: phaseColor(phase) }]),
    ),
    localRuns: { label: "Local test runs", color: "var(--local-runs)" },
  }

  const rows = passesWithData.map((s) => {
    const row: Record<string, string | number> = {
      key: s.pass.id,
      title: `${passTag(s.pass)} · ${s.pass.name}`,
      localRuns: s.localRunCost,
      localRunsLabel: s.localRunCost > 0 ? formatMoney(s.localRunCost) : "",
      totalLabel: formatMoney(s.buildCost),
    }
    for (const phase of activePhases) {
      const cost = s.phaseCosts.find((p) => p.phase === phase)?.cost ?? 0
      row[phase] = cost
      row[`${phase}Label`] = cost > 0 ? formatMoney(cost) : ""
    }
    return row
  })

  const tickLabels = Object.fromEntries(
    passesWithData.map((s) => [
      s.pass.id,
      { eyebrow: passTag(s.pass), name: s.pass.name },
    ]),
  )
  const maxTotal = Math.max(0, ...passesWithData.map((s) => s.buildCost))
  const summary = passesWithData
    .map((s) => {
      const parts = s.phaseCosts
        .filter((p) => p.cost > 0)
        .map((p) => `${phaseLabel(p.phase)} ${formatMoney(p.cost)}`)
      if (s.localRunCost > 0) parts.push(`local test runs ${formatMoney(s.localRunCost)}`)
      return `${passTag(s.pass)}, ${formatMoney(s.buildCost)} in total: ${parts.join(", ")}`
    })
    .join(". ")

  const stackKeys = [...activePhases, ...(hasLocalRuns ? ["localRuns"] : [])]

  return (
    <figure className="rounded-md border border-border bg-card p-4 md:p-6">
      <figcaption className="mb-4 flex flex-col gap-3">
        <span className="text-xl font-semibold">Build cost by phase</span>
        <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {stackKeys.map((key) => (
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
        aria-label={`Build cost split by phase. ${summary}.`}
        className="aspect-auto w-full"
        style={{ height: rows.length * ROW_HEIGHT + 8 }}
      >
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 4, right: 8, bottom: 4, left: 0 }}
          barCategoryGap="22%"
        >
          <XAxis type="number" hide domain={[0, maxTotal > 0 ? maxTotal * 1.3 : 1]} />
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
                formatter={(value, _name, item) => {
                  const key = String(item.dataKey)
                  if (!Number(value)) return null
                  return (
                    <TooltipRow
                      color={config[key]?.color ?? "var(--chart-1)"}
                      label={config[key]?.label}
                      value={formatMoneyExact(Number(value))}
                    />
                  )
                }}
              />
            }
          />
          {stackKeys.map((key, i) => {
            const isLast = i === stackKeys.length - 1
            const fg = key === "localRuns" ? "var(--local-runs-fg)" : phaseTextColor(key)
            return (
              <Bar
                key={key}
                dataKey={key}
                stackId="cost"
                fill={`var(--color-${key})`}
                stroke="var(--card)"
              >
                <LabelList dataKey={`${key}Label`} content={segmentLabel(fg)} />
                {isLast ? <LabelList dataKey="totalLabel" content={EndLabel} /> : null}
              </Bar>
            )
          })}
        </BarChart>
      </ChartContainer>
    </figure>
  )
}
