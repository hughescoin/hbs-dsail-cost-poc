"use client"

import { Fragment, useState } from "react"
import { ChevronRight } from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { passTag, isLiveSession, phaseLabel, type PassSummary, type Session } from "@/lib/ledger"
import {
  formatGeneratedAt,
  formatInt,
  formatMoney,
  formatPercent,
  formatShortDate,
  formatTokens,
} from "@/lib/format"
import { cn } from "@/lib/utils"
import { Chip, LiveChip } from "./chip"

function ModelSplit({ session }: { session: Session }) {
  if (!session.byModel || session.byModel.length === 0) return null
  return (
    <div className="max-w-xl rounded-md border border-border bg-card">
      <Table>
        <caption className="sr-only">Session {session.sessionNo} requests and cost by model.</caption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Model</TableHead>
            <TableHead scope="col" className="text-right">
              Requests
            </TableHead>
            <TableHead scope="col" className="text-right">
              Cost
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {session.byModel.map((m) => (
            <TableRow key={m.model}>
              <TableCell className="font-mono text-sm">{m.model}</TableCell>
              <TableCell className="text-right">{formatInt(m.requests)}</TableCell>
              <TableCell className="text-right">{formatMoney(m.costUsd)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function SessionsTable({ summaries }: { summaries: PassSummary[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const grouped = summaries.length > 1

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const totals = summaries.reduce(
    (acc, s) => ({
      requests: acc.requests + s.requests,
      outputAndReasoning: acc.outputAndReasoning + s.tokens.output + s.tokens.reasoning,
      cacheRead: acc.cacheRead + s.tokens.cacheRead,
      cost: acc.cost + s.sessionCost,
    }),
    { requests: 0, outputAndReasoning: 0, cacheRead: 0, cost: 0 },
  )

  return (
    <div className="rounded-md border border-border bg-card">
      <Table className="min-w-[860px]">
        <caption className="sr-only">
          Claude Code sessions{grouped ? ", grouped by pass" : ""}. Select a session name to read
          its summary and model split.
        </caption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Session</TableHead>
            <TableHead scope="col">Phase</TableHead>
            <TableHead scope="col">Date</TableHead>
            <TableHead scope="col" className="text-right">
              Requests
            </TableHead>
            <TableHead scope="col" className="text-right">
              Output + reasoning
            </TableHead>
            <TableHead scope="col" className="text-right">
              Cache reads
            </TableHead>
            <TableHead scope="col" className="text-right">
              Cache hit
            </TableHead>
            <TableHead scope="col" className="text-right">
              Cost
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {summaries.map((summary) => (
            <Fragment key={summary.pass.id}>
              {grouped ? (
                <TableRow className="bg-secondary/60 hover:bg-secondary/60">
                  <TableHead scope="rowgroup" colSpan={7} className="font-semibold text-foreground">
                    {passTag(summary.pass)} · {summary.pass.name}
                  </TableHead>
                  <TableCell className="text-right font-medium">
                    {formatMoney(summary.sessionCost)}
                  </TableCell>
                </TableRow>
              ) : null}
              {summary.sessions.map((session) => {
                const isOpen = expanded.has(session.id)
                const detailId = `session-${session.id}-detail`
                const live = isLiveSession(session)
                return (
                  <Fragment key={session.id}>
                    <TableRow className={cn(isOpen && "border-b-0")}>
                      <TableCell className="align-top">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={detailId}
                          onClick={() => toggle(session.id)}
                          className="-ml-1 inline-flex min-h-8 items-center gap-1.5 rounded-sm px-1 text-left font-medium hover:text-primary"
                        >
                          <ChevronRight
                            aria-hidden
                            className={cn(
                              "size-4 shrink-0 transition-transform",
                              isOpen && "rotate-90",
                            )}
                          />
                          Session {session.sessionNo}
                        </button>
                        {session.open ? (
                          <div className="mt-1 flex flex-col items-start gap-1 pl-5">
                            <div className="flex flex-wrap gap-1.5">
                              <Chip tone="primary">In progress</Chip>
                              {live ? <LiveChip /> : null}
                            </div>
                            {!live && session.note ? (
                              <p className="max-w-[16rem] text-sm leading-snug text-muted-foreground">
                                {session.note}
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="align-top">{phaseLabel(session.phase)}</TableCell>
                      <TableCell className="align-top whitespace-nowrap">
                        {formatShortDate(session.date)}
                      </TableCell>
                      <TableCell className="text-right align-top">
                        {formatInt(session.requests)}
                      </TableCell>
                      <TableCell className="text-right align-top">
                        {formatTokens(session.outputTokens + session.reasoningTokens)}
                      </TableCell>
                      <TableCell className="text-right align-top">
                        {formatTokens(session.cacheReadTokens)}
                      </TableCell>
                      <TableCell className="text-right align-top">
                        {formatPercent(session.cacheHitPct)}
                      </TableCell>
                      <TableCell className="text-right align-top font-medium">
                        {formatMoney(session.costUsd)}
                      </TableCell>
                    </TableRow>
                    {isOpen ? (
                      <TableRow id={detailId} className="bg-secondary/60 hover:bg-secondary/60">
                        <TableCell colSpan={8} className="whitespace-normal">
                          <div className="flex max-w-3xl flex-col gap-3 py-1">
                            {live && session.note ? (
                              <p className="text-pretty leading-relaxed text-muted-foreground">
                                {session.note}
                              </p>
                            ) : null}
                            <p className="text-pretty leading-relaxed">
                              {session.summary ?? "Summary added when the session is logged."}
                            </p>
                            <ModelSplit session={session} />
                            {!session.byModel?.length && session.model ? (
                              <p className="break-words font-mono text-sm text-muted-foreground">
                                {session.model}
                              </p>
                            ) : null}
                            {live && session.liveAt ? (
                              <p className="text-sm text-muted-foreground">
                                Live as of {formatGeneratedAt(session.liveAt)}
                              </p>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                )
              })}
            </Fragment>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={3} className="font-medium">
              All sessions
            </TableCell>
            <TableCell className="text-right">{formatInt(totals.requests)}</TableCell>
            <TableCell className="text-right">{formatTokens(totals.outputAndReasoning)}</TableCell>
            <TableCell className="text-right">{formatTokens(totals.cacheRead)}</TableCell>
            <TableCell />
            <TableCell className="text-right font-semibold">{formatMoney(totals.cost)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  )
}
