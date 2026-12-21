import { ArrowUpRight } from "lucide-react"
import { PHASED_PHASES, passSummaries, passTag, tierOf, type PassStatus, type PassSummary } from "@/lib/ledger"
import { formatMoney } from "@/lib/format"
import { Chip, LiveChip } from "./chip"
import { PassCostChart } from "./pass-cost-chart"
import { Section } from "./section"

const STATUS: Record<PassStatus, { label: string; tone: "primary" | "muted" | "sage" }> = {
  building: { label: "In progress", tone: "primary" },
  "not-started": { label: "Not started", tone: "muted" },
  complete: { label: "Complete", tone: "sage" },
}

const ONE_SHOT_NOTE =
  "The same write-up, built in a single session from one prompt, with no separate ideation or planning sessions. Shows what skipping the process costs and saves."

function methodLabel(method: PassSummary["pass"]["method"]) {
  return method === "phased"
    ? `Phased: ${PHASED_PHASES.join(" → ")}`
    : "One-shot: a single prompt"
}

function hostOf(url: string) {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

function PassCard({ summary }: { summary: PassSummary }) {
  const { pass } = summary
  const status = STATUS[pass.status]
  const tier = tierOf(pass)
  const note = pass.note ?? (pass.method === "one-shot" ? ONE_SHOT_NOTE : null)
  const headingId = `pass-${pass.id}-title`

  return (
    <article
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-md border border-border bg-card p-5 md:p-6"
    >
      <header className="flex flex-col gap-1">
        <p className="eyebrow">{passTag(pass)}</p>
        <h3 id={headingId} className="text-2xl font-semibold leading-tight">
          {pass.name}
        </h3>
        {tier ? <p className="text-sm text-muted-foreground">{tier.share}</p> : null}
      </header>

      <div className="flex flex-wrap gap-2">
        <Chip>{methodLabel(pass.method)}</Chip>
        <Chip tone={status.tone}>{status.label}</Chip>
        {summary.liveSessionCount > 0 ? <LiveChip /> : null}
      </div>

      <dl className="flex flex-col gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Builder</dt>
          <dd>{pass.builder}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">App model</dt>
          <dd className="break-words font-mono text-sm">{pass.appModel}</dd>
        </div>
        {pass.appUrl ? (
          <div>
            <dt className="text-muted-foreground">Deployed app</dt>
            <dd>
              <a
                href={pass.appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-sm font-medium text-link underline underline-offset-4 hover:text-emphasis"
              >
                {hostOf(pass.appUrl)}
                <ArrowUpRight aria-hidden className="size-4" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </dd>
          </div>
        ) : null}
      </dl>

      {note ? <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{note}</p> : null}

      <div className="mt-auto border-t border-border pt-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {pass.status === "complete" ? "Build cost" : "Build cost so far"}
          </p>
          {summary.hasData ? (
            <p className="font-serif text-3xl font-semibold leading-tight">
              {formatMoney(summary.buildCost)}
            </p>
          ) : (
            <p className="font-serif text-2xl font-medium italic leading-tight text-muted-foreground">
              Not started
            </p>
          )}
        </div>
      </div>
    </article>
  )
}

export function PassesSection() {
  return (
    <Section
      id="passes"
      eyebrow="The comparison"
      title="Three ways to build it"
      intro={"HBS expects three kinds of student: less technical (about 70% of the class), more technical (about 25%) and power users (1–\u20605%). The same final project is built once for each, so their costs can be compared like for like."}
    >
      <div className="grid gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
        {passSummaries.map((summary) => (
          <PassCard key={summary.pass.id} summary={summary} />
        ))}
      </div>
      <PassCostChart />
    </Section>
  )
}
