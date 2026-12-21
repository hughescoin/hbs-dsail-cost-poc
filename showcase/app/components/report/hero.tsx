import type { ReactNode } from "react"
import { passTag, ledger, leadPass, passesWithData } from "@/lib/ledger"
import { formatInt, formatMoney, plural } from "@/lib/format"
import { Chip, LiveChip } from "./chip"
import { containerClass } from "./section"

function Stat({
  label,
  value,
  caption,
}: {
  label: string
  value: ReactNode
  caption: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1 p-5 md:p-6">
      <dt className="eyebrow">{label}</dt>
      <dd className="flex flex-col gap-1">
        <span className="font-serif text-3xl font-semibold leading-tight">{value}</span>
        <span className="text-sm leading-relaxed text-muted-foreground">{caption}</span>
      </dd>
    </div>
  )
}

export function Hero() {
  const lead = leadPass
  const fullRun = lead?.fullRun ?? null

  return (
    <section id="overview" aria-labelledby="overview-title" className="scroll-mt-16 py-12 md:py-20">
      <div className={containerClass}>
        <p className="eyebrow">Cost report</p>
        <h1
          id="overview-title"
          className="mt-2 max-w-4xl text-balance text-4xl font-semibold leading-[1.1] md:text-6xl"
        >
          {ledger.title}
        </h1>
        <p className="mt-4 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground">
          Every token measured through Vercel AI Gateway, from first idea to deployed app.
        </p>

        {lead ? (
          <h2 className="mt-10 text-xl font-semibold">
            {passTag(lead.pass)} · {lead.pass.name}
          </h2>
        ) : null}
        <div className={lead ? "mt-3 rounded-md border border-border bg-card" : "mt-10 rounded-md border border-border bg-card"}>
          <div className="flex flex-col gap-2 border-b border-border p-5 md:p-8">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="eyebrow">{lead?.pass.status === "complete" ? "Build cost" : "Build cost so far"}</p>
              {lead && lead.openSessionCount > 0 ? <Chip tone="primary">In progress</Chip> : null}
              {lead && lead.liveSessionCount > 0 ? <LiveChip /> : null}
            </div>
            <p className="font-serif text-6xl font-semibold leading-none text-primary md:text-8xl">
              {lead ? formatMoney(lead.buildCost) : "Not started"}
            </p>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              Claude Code sessions plus the local test runs made while building.
              {lead && lead.liveSessionCount > 0 ? " Includes a live session." : ""}
            </p>
          </div>

          <dl className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
            <Stat
              label="Claude Code sessions"
              value={lead ? formatMoney(lead.sessionCost) : "Not started"}
              caption={
                lead
                  ? [
                      plural(lead.sessionCount, "session"),
                      lead.openSessionCount > 0
                        ? `${formatInt(lead.openSessionCount)} still open`
                        : null,
                      lead.liveSessionCount > 0 ? "includes a live session" : null,
                    ]
                      .filter(Boolean)
                      .join(", ")
                  : "No sessions logged yet"
              }
            />
            <Stat
              label="Local test runs"
              value={lead && lead.runCount > 0 ? formatMoney(lead.localRunCost) : "Not started"}
              caption={
                lead && lead.runCount > 0
                  ? `${plural(lead.runCount, "run")}, ${formatInt(lead.fullBuildRunCount)} of them full`
                  : "No runs logged yet"
              }
            />
            <Stat
              label="Cost per full simulation run"
              value={fullRun ? formatMoney(fullRun.costUsd) : "Not measured"}
              caption={
                fullRun
                  ? `${fullRun.preliminary ? "Preliminary, local runs. " : ""}Average of ${plural(fullRun.sampleSize, fullRun.source === "local" ? "full local run" : "production run")}, about ${formatInt(Math.round(fullRun.modelCalls))} model calls each`
                  : "Needs at least one full run"
              }
            />
          </dl>
        </div>

        {passesWithData.length > 1 ? (
          <ul className="mt-4 flex flex-col gap-2">
            {passesWithData
              .filter((s) => s.pass.id !== lead?.pass.id)
              .map((s) => (
                <li
                  key={s.pass.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 text-pretty leading-relaxed"
                >
                  <span>
                    {s.pass.status === "complete" ? "Also complete" : "Also under way"}:{" "}
                    <span className="font-medium">
                      {passTag(s.pass)} · {s.pass.name}
                    </span>
                    , {formatMoney(s.buildCost)} {s.pass.status === "complete" ? "in total" : "so far"}
                  </span>
                  {s.liveSessionCount > 0 ? <LiveChip /> : null}
                </li>
              ))}
          </ul>
        ) : null}
      </div>
    </section>
  )
}
