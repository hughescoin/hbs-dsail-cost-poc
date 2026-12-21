import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { passTag, latestFullRunBreakdown, passesWithData, runDescription } from "@/lib/ledger"
import { formatInt, formatMoney } from "@/lib/format"
import { AgentChart } from "./agent-chart"
import { RunsChart } from "./runs-chart"
import { Section } from "./section"

export function TestRunsSection() {
  const withRuns = passesWithData.filter((s) => s.buildRuns.length > 0)
  const many = withRuns.length > 1

  return (
    <Section
      id="test-runs"
      eyebrow="Build cost, continued"
      title="Test runs while building"
      intro="While building, the app was run locally to check each slice. These runs call the app's own models, so they count toward build cost. Full runs play every market day; partial runs play fewer."
    >
      {withRuns.length === 0 ? (
        <p className="text-muted-foreground">No test runs logged yet.</p>
      ) : (
        withRuns.map((summary) => {
          const breakdown = latestFullRunBreakdown(summary)
          return (
            <div key={summary.pass.id} className="flex flex-col gap-6">
              {many ? (
                <h3 className="text-xl font-semibold">
                  {passTag(summary.pass)} · {summary.pass.name}
                </h3>
              ) : null}
              <div className="grid gap-6 lg:grid-cols-2">
                <RunsChart summary={summary} />
                <div className="rounded-md border border-border bg-card">
                  <Table className="min-w-[520px]">
                    <caption className="sr-only">
                      Local test runs made while building the {passTag(summary.pass)} app.
                    </caption>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead scope="col">Run</TableHead>
                        <TableHead scope="col">What</TableHead>
                        <TableHead scope="col" className="text-right">
                          Calls
                        </TableHead>
                        <TableHead scope="col" className="text-right">
                          Cost
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {summary.buildRuns.map((run) => (
                        <TableRow key={run.id}>
                          <TableCell className="align-top">
                            <span className="font-medium">{run.id}</span>
                            {run.fullRun ? (
                              <Badge variant="outline" className="ml-2 align-middle">
                                Full
                              </Badge>
                            ) : null}
                          </TableCell>
                          <TableCell className="min-w-[240px] whitespace-normal align-top text-sm leading-snug text-muted-foreground">
                            {runDescription(run)}
                          </TableCell>
                          <TableCell className="text-right align-top">
                            {formatInt(run.modelCalls)}
                          </TableCell>
                          <TableCell className="text-right align-top font-medium">
                            {formatMoney(run.costUsd)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter>
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={2} className="font-medium">
                          All test runs
                        </TableCell>
                        <TableCell className="text-right">
                          {formatInt(summary.buildRuns.reduce((a, r) => a + r.modelCalls, 0))}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatMoney(summary.localRunCost)}
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              </div>
              {breakdown ? <AgentChart breakdown={breakdown} /> : null}
            </div>
          )
        })
      )}
    </Section>
  )
}
