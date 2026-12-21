import { Fragment } from "react"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { passTag, cacheInsight, passLabel, passesWithData, phaseLabel, type PassSummary } from "@/lib/ledger"
import { phaseColor } from "@/lib/phase-style"
import { formatInt, formatMoney, formatShare, formatTokens } from "@/lib/format"
import { PhaseChart } from "./phase-chart"
import { Section } from "./section"
import { SessionsTable } from "./sessions-table"

function Swatch({ color }: { color: string }) {
  return (
    <span aria-hidden className="size-2.5 shrink-0 rounded-[2px]" style={{ background: color }} />
  )
}

function LegendTable({ summaries }: { summaries: PassSummary[] }) {
  const many = summaries.length > 1
  return (
    <div className="rounded-md border border-border bg-card">
      <Table>
        <caption className="sr-only">
          Build cost by phase, with each phase&apos;s share of its pass&apos;s build cost.
        </caption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {many ? <TableHead scope="col">Pass</TableHead> : null}
            <TableHead scope="col">Phase</TableHead>
            <TableHead scope="col" className="text-right">
              Sessions
            </TableHead>
            <TableHead scope="col" className="text-right">
              Cost
            </TableHead>
            <TableHead scope="col" className="text-right">
              Share
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {summaries.map((s) => (
            <Fragment key={s.pass.id}>
              {s.phaseCosts
                .filter((p) => p.sessions > 0)
                .map((p) => (
                  <TableRow key={`${s.pass.id}-${p.phase}`}>
                    {many ? (
                      <TableCell className="whitespace-nowrap">{passTag(s.pass)}</TableCell>
                    ) : null}
                    <TableCell>
                      <span className="inline-flex items-center gap-2">
                        <Swatch color={phaseColor(p.phase)} />
                        {phaseLabel(p.phase)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">{formatInt(p.sessions)}</TableCell>
                    <TableCell className="text-right">{formatMoney(p.cost)}</TableCell>
                    <TableCell className="text-right">{formatShare(p.share)}</TableCell>
                  </TableRow>
                ))}
              {s.runCount > 0 ? (
                <TableRow>
                  {many ? (
                    <TableCell className="whitespace-nowrap">{passTag(s.pass)}</TableCell>
                  ) : null}
                  <TableCell>
                    <span className="inline-flex items-center gap-2">
                      <Swatch color="var(--local-runs)" />
                      Local test runs
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {formatInt(s.runCount)} runs
                  </TableCell>
                  <TableCell className="text-right">{formatMoney(s.localRunCost)}</TableCell>
                  <TableCell className="text-right">{formatShare(s.localRunShare)}</TableCell>
                </TableRow>
              ) : null}
            </Fragment>
          ))}
        </TableBody>
        <TableFooter>
          {summaries.map((s) => (
            <TableRow key={s.pass.id} className="hover:bg-transparent">
              <TableCell colSpan={many ? 3 : 2} className="font-medium">
                {many ? `${passTag(s.pass)} build cost` : "Build cost"}
              </TableCell>
              <TableCell className="text-right font-semibold">{formatMoney(s.buildCost)}</TableCell>
              <TableCell className="text-right">{formatShare(1)}</TableCell>
            </TableRow>
          ))}
        </TableFooter>
      </Table>
    </div>
  )
}

function CacheCallout() {
  const insight = cacheInsight()
  if (!insight) return null
  const { largest } = insight
  return (
    <aside
      aria-label="Prompt caching note"
      className="rounded-md border border-border bg-secondary p-5 md:p-6"
    >
      <p className="max-w-3xl text-pretty font-serif text-lg leading-relaxed">
        About {formatShare(insight.cacheShare)} of all session tokens were cache reads. Claude Code
        re-reads the project on every request. Prompt caching makes those reads cheap, which is
        why {passLabel(largest.pass)}&apos;s {phaseLabel(largest.phase).toLowerCase()} session&apos;s{" "}
        {formatTokens(insight.largestTokens)} tokens cost {formatMoney(largest.costUsd)}.
      </p>
    </aside>
  )
}

export function BreakdownSection() {
  const many = passesWithData.length > 1
  const withSessions = passesWithData.filter((s) => s.sessions.length > 0)

  return (
    <Section
      id="breakdown"
      eyebrow="Build cost"
      title="Where the build cost went"
      intro="Phased passes split into ideation, planning, building and quality sessions; a one-shot pass is a single session. Local test runs are the app's own model calls while it was being built."
    >
      {passesWithData.length === 0 ? (
        <Empty className="rounded-md border border-border bg-card">
          <EmptyHeader>
            <EmptyTitle>Not started</EmptyTitle>
            <EmptyDescription>No sessions or test runs have been logged yet.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className={many ? "flex flex-col gap-6" : "grid gap-6 lg:grid-cols-5"}>
            <div className={many ? undefined : "lg:col-span-3"}>
              <PhaseChart />
            </div>
            <div className={many ? undefined : "lg:col-span-2"}>
              <LegendTable summaries={passesWithData} />
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <h3 className="text-xl font-semibold">Sessions</h3>
            {withSessions.length > 0 ? (
              <>
                <CacheCallout />
                <SessionsTable summaries={withSessions} />
              </>
            ) : (
              <p className="text-muted-foreground">No Claude Code sessions logged yet.</p>
            )}
          </div>
        </>
      )}
    </Section>
  )
}
