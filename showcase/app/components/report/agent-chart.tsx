"use client"

import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import type { AgentBreakdown } from "@/lib/ledger"
import { capitalize, formatInt, formatMoney, formatMoneyExact, formatShare, plural } from "@/lib/format"
import { TooltipRow } from "./chart-parts"

const config = {
  costUsd: { label: "Cost", color: "var(--chart-1)" },
} satisfies ChartConfig

const ROW_HEIGHT = 44

export function AgentChart({ breakdown }: { breakdown: AgentBreakdown }) {
  const rows = breakdown.agents.map((a) => ({
    agent: capitalize(a.agent),
    costUsd: a.costUsd,
    calls: a.calls,
    label: `${plural(a.calls, "call")} · ${formatMoney(a.costUsd)}`,
  }))
  const max = Math.max(0, ...rows.map((r) => r.costUsd))
  const description = rows.map((r) => `${r.agent} ${r.label}`).join(", ")
  const { topTwo } = breakdown

  return (
    <figure className="rounded-md border border-border bg-card p-4 md:p-6">
      <figcaption className="mb-4 flex flex-col gap-1">
        <span className="text-xl font-semibold">One full run, by agent</span>
        <span className="text-sm text-muted-foreground">
          Latest full run, {breakdown.run.id}: {plural(breakdown.run.modelCalls, "model call")},{" "}
          {formatMoney(breakdown.run.costUsd)}.
        </span>
      </figcaption>
      <ChartContainer
        config={config}
        role="img"
        aria-label={`One full run by agent: ${description}.`}
        className="aspect-auto w-full"
        style={{ height: rows.length * ROW_HEIGHT + 8 }}
      >
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 4, right: 4, bottom: 4, left: 0 }}
          barCategoryGap="24%"
        >
          <XAxis type="number" hide domain={[0, max > 0 ? max * 1.85 : 1]} />
          <YAxis
            type="category"
            dataKey="agent"
            width={92}
            tickLine={false}
            axisLine={false}
            fontSize={13}
          />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.5 }}
            content={
              <ChartTooltipContent
                hideIndicator
                labelFormatter={(_, payload) => payload?.[0]?.payload?.agent}
                formatter={(value, _name, item) => (
                  <div className="flex w-full flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <TooltipRow
                        color="var(--chart-1)"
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
          <Bar dataKey="costUsd" fill="var(--color-costUsd)" radius={[0, 2, 2, 0]}>
            <LabelList
              dataKey="label"
              position="right"
              offset={8}
              fontSize={12}
              style={{ fill: "var(--foreground)" }}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
      {topTwo ? (
        <p className="mt-4 max-w-2xl text-pretty leading-relaxed">
          {topTwo.costShare > 0.5 ? "Most of a run\u2019s cost is the conversations: " : "The two busiest agents: "}
          the {topTwo.names[0]} and {topTwo.names[1]} agents make {formatShare(topTwo.callShare)} of
          the calls and {formatShare(topTwo.costShare)} of the cost.
        </p>
      ) : null}
    </figure>
  )
}
