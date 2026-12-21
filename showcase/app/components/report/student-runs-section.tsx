import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  passTag,
  hostedRuns,
  ledger,
  passLabel,
  passName,
  passesWithFullRun,
  projectLevels,
} from "@/lib/ledger"
import { formatInt, formatMoney, formatMoneyRange, plural } from "@/lib/format"
import { Estimator } from "./estimator"
import { Section } from "./section"

function UsageTable({ summary }: { summary: (typeof passesWithFullRun)[number] }) {
  const fullRun = summary.fullRun!
  const levels = projectLevels(fullRun.costUsd)
  return (
    <div className="flex flex-col gap-2">
      {passesWithFullRun.length > 1 ? (
        <h3 className="text-lg font-semibold">
          {passTag(summary.pass)} · {summary.pass.name}
        </h3>
      ) : null}
      <div className="rounded-md border border-border bg-card">
        <Table className="min-w-[560px]">
          <caption className="sr-only">
            Projected run cost per student and for {formatInt(ledger.students)} students, at{" "}
            {formatMoney(fullRun.costUsd)} per full run.
          </caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col">Runs per student</TableHead>
              <TableHead scope="col" className="text-right">
                Per student
              </TableHead>
              <TableHead scope="col" className="text-right">
                {formatInt(ledger.students)} students
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {levels.map((l) => (
              <TableRow key={l.level.id}>
                <TableCell className="font-medium">{l.level.label}</TableCell>
                <TableCell className="text-right">
                  {formatMoneyRange(l.perStudentMin, l.perStudentMax)}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatMoneyRange(l.cohortMin, l.cohortMax)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-sm text-muted-foreground">
        At {formatMoney(fullRun.costUsd)} per full run, the average of{" "}
        {plural(fullRun.sampleSize, fullRun.source === "local" ? "full local run" : "production run")}.
        {fullRun.preliminary
          ? " Preliminary: from local full runs. Production runs will be added."
          : fullRun.source === "local"
            ? " This pass had no production run."
            : ""}
      </p>
    </div>
  )
}

function VercelUsage() {
  if (ledger.vercelUsage.length === 0) {
    return (
      <p className="rounded-md border border-border bg-card p-5 text-muted-foreground">
        Vercel usage (deployments, build minutes, functions, storage, bandwidth) will be added per
        pass.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xl font-semibold">Vercel usage</h3>
      <div className="rounded-md border border-border bg-card">
        <Table className="min-w-[560px]">
          <caption className="sr-only">Vercel usage by pass.</caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col">Pass</TableHead>
              <TableHead scope="col">Item</TableHead>
              <TableHead scope="col" className="text-right">
                Quantity
              </TableHead>
              <TableHead scope="col" className="text-right">
                Cost
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ledger.vercelUsage.map((row, i) => (
              <TableRow key={`${row.pass}-${row.metric ?? row.label ?? i}-${i}`}>
                <TableCell>{passLabel(row.pass)}</TableCell>
                <TableCell className="whitespace-normal">
                  {row.label ?? row.metric ?? ""}
                  {row.note ? (
                    <span className="block text-sm text-muted-foreground">{row.note}</span>
                  ) : null}
                </TableCell>
                <TableCell className="text-right">
                  {row.quantity != null
                    ? `${typeof row.quantity === "number" ? formatInt(row.quantity) : row.quantity}${row.unit ? ` ${row.unit}` : ""}`
                    : ""}
                </TableCell>
                <TableCell className="text-right">
                  {row.costUsd != null ? formatMoney(row.costUsd) : ""}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function ProductionRuns() {
  if (hostedRuns.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xl font-semibold">Production runs</h3>
      <div className="rounded-md border border-border bg-card">
        <Table className="min-w-[520px]">
          <caption className="sr-only">Runs made on deployed apps.</caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col">Run</TableHead>
              <TableHead scope="col">Pass</TableHead>
              <TableHead scope="col" className="text-right">
                Calls
              </TableHead>
              <TableHead scope="col" className="text-right">
                Cost
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {hostedRuns.map((run) => (
              <TableRow key={`${run.pass}-${run.id}`}>
                <TableCell className="font-medium">{run.id}</TableCell>
                <TableCell>
                  {passLabel(run.pass)} · {passName(run.pass)}
                </TableCell>
                <TableCell className="text-right">{formatInt(run.modelCalls)}</TableCell>
                <TableCell className="text-right">{formatMoney(run.costUsd)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export function StudentRunsSection() {
  return (
    <Section
      id="student-runs"
      eyebrow="Credit limits"
      title="What a student's runs would cost"
      intro="Run cost is what the deployed app spends each time someone clicks Run simulation: 6 market days, 10 negotiations a day, up to 5 turns each. A student on a Claude subscription pays for build tokens outside HBS, so run cost is what HBS's credit limit covers."
    >
      {passesWithFullRun.length === 0 ? (
        <p className="rounded-md border border-border bg-card p-5 text-muted-foreground">
          No full run has been measured yet, so there is nothing to project.
        </p>
      ) : (
        <>
          {passesWithFullRun.map((s) => (
            <UsageTable key={s.pass.id} summary={s} />
          ))}
          <Estimator />
        </>
      )}
      <ProductionRuns />
      <VercelUsage />
    </Section>
  )
}
