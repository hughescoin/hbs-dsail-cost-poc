import { Fragment } from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  passTag,
  TOKEN_CATEGORY_LABELS,
  TOKEN_TYPES,
  costPerMillion,
  ledger,
  modelTokens,
  passTokens,
  passesWithFullRun,
  projectTokenLevels,
  tokenTotals,
  tokensPerFullRun,
  type TokenCategory,
  type TokenCounts,
} from "@/lib/ledger"
import {
  formatInt,
  formatMoney,
  formatPerMillion,
  formatShare,
  formatTokenRange,
  formatTokens,
  plural,
} from "@/lib/format"
import { Section } from "./section"

const NUM = "text-right tabular-nums"

/** Token type cells, in billing order, followed by the total. */
function CountCells({ c, strong = false }: { c: TokenCounts; strong?: boolean }) {
  return (
    <>
      {TOKEN_TYPES.map((t) => (
        <TableCell key={t.key} className={NUM}>
          {formatInt(c[t.key])}
        </TableCell>
      ))}
      <TableCell className={`${NUM} ${strong ? "font-semibold" : "font-medium"}`}>
        {formatInt(c.total)}
      </TableCell>
    </>
  )
}

function CountHeads() {
  return (
    <>
      {TOKEN_TYPES.map((t) => (
        <TableHead key={t.key} scope="col" className="text-right">
          {t.label}
        </TableHead>
      ))}
      <TableHead scope="col" className="text-right">
        Total tokens
      </TableHead>
    </>
  )
}

function Stat({ label, c, note }: { label: string; c: TokenCounts; note?: string }) {
  return (
    <div className="flex flex-col gap-1 p-5 md:p-6">
      <dt className="eyebrow">{label}</dt>
      <dd className="font-serif text-4xl font-semibold leading-none tabular-nums">
        {c.total > 0 ? formatTokens(c.total) : "None yet"}
      </dd>
      <dd className="text-sm leading-relaxed text-muted-foreground">
        {c.total > 0
          ? `${formatMoney(c.costUsd)} · ${formatPerMillion(costPerMillion(c))}`
          : (note ?? "")}
      </dd>
    </div>
  )
}

function Totals() {
  const { all, byCategory } = tokenTotals
  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex flex-col gap-2 border-b border-border p-5 md:p-8">
        <p className="eyebrow">All tokens, every pass</p>
        <p className="font-serif text-5xl font-semibold leading-none text-primary tabular-nums md:text-7xl">
          {formatTokens(all.total)}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {formatInt(all.total)} tokens over {plural(all.requests, "request")}, billed at{" "}
          {formatMoney(all.costUsd)}.
        </p>
      </div>
      <dl className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
        {(Object.keys(TOKEN_CATEGORY_LABELS) as TokenCategory[]).map((category) => (
          <Stat
            key={category}
            label={TOKEN_CATEGORY_LABELS[category]}
            c={byCategory[category]}
            note={category === "deployedRuns" ? "Added after the first deployed run." : undefined}
          />
        ))}
      </dl>
    </div>
  )
}

function Callout() {
  const { sessions } = tokenTotals.byCategory
  const runs = tokenTotals.appRuns
  if (sessions.total === 0 || runs.total === 0) return null
  const runsUncached = 1 - (runs.cacheRead + runs.cacheWrite) / runs.total
  return (
    <aside
      aria-label="Why the price per token differs"
      className="rounded-md border border-border bg-secondary p-5 md:p-6"
    >
      <p className="max-w-3xl text-pretty font-serif text-lg leading-relaxed">
        Claude Code sessions used {formatShare(sessions.total / tokenTotals.all.total)} of all tokens
        at {formatPerMillion(costPerMillion(sessions))}, because{" "}
        {formatShare(sessions.cacheRead / sessions.total)} of them were cache reads. The app&apos;s
        own runs used {formatTokens(runs.total)} tokens at {formatPerMillion(costPerMillion(runs))}:{" "}
        {formatShare(runsUncached)} of theirs were uncached input and output.
      </p>
    </aside>
  )
}

function LineItems() {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xl font-semibold">Tokens by pass and type</h3>
      <div className="rounded-md border border-border bg-card">
        <Table className="min-w-[1080px]">
          <caption className="sr-only">
            Tokens used per pass, split by where they were spent and by token type, with requests
            and cost.
          </caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col">Where</TableHead>
              <TableHead scope="col" className="text-right">
                Requests
              </TableHead>
              <CountHeads />
              <TableHead scope="col" className="text-right">
                Cost
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {passTokens.map((p) => (
              <Fragment key={p.pass.id}>
                <TableRow className="bg-secondary/60 hover:bg-secondary/60">
                  <TableCell colSpan={9} className="font-medium">
                    {passTag(p.pass)} · {p.pass.name}
                  </TableCell>
                </TableRow>
                {p.rows.map((row) => (
                  <TableRow key={`${p.pass.id}-${row.category}`}>
                    <TableCell className="whitespace-nowrap pl-6">
                      {TOKEN_CATEGORY_LABELS[row.category]}
                    </TableCell>
                    <TableCell className={NUM}>{formatInt(row.counts.requests)}</TableCell>
                    <CountCells c={row.counts} />
                    <TableCell className={NUM}>{formatMoney(row.counts.costUsd)}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="hover:bg-transparent">
                  <TableCell className="whitespace-nowrap pl-6 font-medium">
                    {passTag(p.pass)} total
                  </TableCell>
                  <TableCell className={`${NUM} font-medium`}>{formatInt(p.total.requests)}</TableCell>
                  <CountCells c={p.total} />
                  <TableCell className={`${NUM} font-medium`}>{formatMoney(p.total.costUsd)}</TableCell>
                </TableRow>
              </Fragment>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="hover:bg-transparent">
              <TableCell className="font-medium">All passes</TableCell>
              <TableCell className={`${NUM} font-semibold`}>
                {formatInt(tokenTotals.all.requests)}
              </TableCell>
              <CountCells c={tokenTotals.all} strong />
              <TableCell className={`${NUM} font-semibold`}>
                {formatMoney(tokenTotals.all.costUsd)}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </div>
  )
}

function ByModel() {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xl font-semibold">Tokens by model</h3>
      <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">
        Each model has its own price per token type. Claude Code rows include its small background
        requests to a lighter Claude model; App rows are the simulation&apos;s own calls, local and
        deployed.
      </p>
      <div className="rounded-md border border-border bg-card">
        <Table className="min-w-[1080px]">
          <caption className="sr-only">Tokens used per model, by token type, with requests and cost.</caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col">Model</TableHead>
              <TableHead scope="col" className="text-right">
                Requests
              </TableHead>
              <CountHeads />
              <TableHead scope="col" className="text-right">
                Cost
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {modelTokens.map((m) => (
              <TableRow key={`${m.use}-${m.model}`}>
                <TableCell>
                  <span className="block font-mono text-sm">{m.model}</span>
                  <span className="block text-xs text-muted-foreground">{m.use}</span>
                </TableCell>
                <TableCell className={NUM}>{formatInt(m.counts.requests)}</TableCell>
                <CountCells c={m.counts} />
                <TableCell className={NUM}>{formatMoney(m.counts.costUsd)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function PerStudent() {
  const withTokens = passesWithFullRun.flatMap((summary) => {
    const tokens = tokensPerFullRun(summary.pass.id)
    return tokens ? [{ summary, tokens }] : []
  })
  if (withTokens.length === 0) return null
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xl font-semibold">Tokens per student</h3>
      <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">
        The app&apos;s run tokens only, which is what a student&apos;s credit limit covers. A
        student who builds with Claude Code on a Claude subscription spends their build tokens
        outside HBS.
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        {withTokens.map(({ summary, tokens }) => {
          const levels = projectTokenLevels(tokens.counts.total)
          // Round the total and "in" once, then derive "out", so the caption always adds up.
          const totalRounded = Math.round(tokens.counts.total)
          const inRounded = Math.round(tokens.counts.input + tokens.counts.cacheRead + tokens.counts.cacheWrite)
          const outRounded = totalRounded - inRounded
          return (
            <div key={summary.pass.id} className="flex flex-col gap-2">
              <h4 className="font-semibold">
                {passTag(summary.pass)} · {summary.pass.name}
              </h4>
              <div className="rounded-md border border-border bg-card">
                <Table>
                  <caption className="sr-only">
                    Projected run tokens per student and for {formatInt(ledger.students)} students.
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
                        <TableCell className={NUM}>
                          {formatTokenRange(l.perStudentMin, l.perStudentMax)}
                        </TableCell>
                        <TableCell className={`${NUM} font-medium`}>
                          {formatTokenRange(l.cohortMin, l.cohortMax)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                At {formatInt(totalRounded)} tokens per full run ({formatInt(inRounded)} in,{" "}
                {formatInt(outRounded)} out), the average of{" "}
                {tokens.preliminary
                  ? `${plural(tokens.sampleSize, "local full run")}. Preliminary until a production run is logged.`
                  : tokens.local
                    ? `${plural(tokens.sampleSize, "local full run")}. This pass had no production run.`
                    : `${plural(tokens.sampleSize, "production run")}.`}
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function TokensSection() {
  return (
    <Section
      id="tokens"
      eyebrow="Tokens"
      title="Total tokens used"
      intro="AI Gateway bills by the token, priced per model and per token type. These are all the tokens each pass used, split the way they are billed. Each token is counted in exactly one type, so the columns add up to the total."
    >
      {passTokens.length === 0 ? (
        <p className="rounded-md border border-border bg-card p-5 text-muted-foreground">
          No tokens logged yet.
        </p>
      ) : (
        <>
          <Totals />
          <Callout />
          <LineItems />
          <ByModel />
          <PerStudent />
        </>
      )}
    </Section>
  )
}
