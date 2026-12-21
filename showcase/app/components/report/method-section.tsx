import { ledger } from "@/lib/ledger"
import { Chip } from "./chip"
import { Section } from "./section"

const METHOD_LABELS: Record<string, string> = {
  costSource: "Cost source",
  zdr: "Data retention",
  buildCost: "Build cost",
  runCost: "Run cost",
  listPrices: "List prices",
  live: "Live sessions",
  backgroundModels: "Background models",
}

function methodLabel(key: string) {
  return (
    METHOD_LABELS[key] ??
    key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())
  )
}

const CONTROLS = [
  { name: "Passcode on starting runs", status: "Built", tone: "sage" },
  {
    name: "Runaway test: a deliberate loop or over-calling against a per-student budget. AI Gateway returns 402 and the app shows Budget reached",
    status: "To demo",
    tone: "ochre",
  },
  { name: "Pause a project on demand", status: "To demo", tone: "ochre" },
] as const

export function MethodSection() {
  return (
    <Section id="method" eyebrow="Method" title="Method and controls">
      <dl className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        {Object.entries(ledger.method).map(([key, value]) => (
          <div key={key} className="border-t border-border pt-3">
            <dt className="eyebrow">{methodLabel(key)}</dt>
            <dd className="mt-1 text-pretty leading-relaxed">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-3">
        <h3 className="text-xl font-semibold">Controls HBS asked about</h3>
        <ul className="rounded-md border border-border bg-card">
          {CONTROLS.map((control) => (
            <li
              key={control.name}
              className="flex flex-col gap-2 border-b border-border p-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
            >
              <span className="text-pretty">{control.name}</span>
              <Chip tone={control.tone} className="self-start">
                {control.status}
              </Chip>
            </li>
          ))}
        </ul>
      </div>

      {ledger.gatewayNote ? (
        <p className="max-w-3xl text-pretty rounded-md border border-border bg-secondary p-5 leading-relaxed">
          {ledger.gatewayNote}
        </p>
      ) : null}
    </Section>
  )
}
