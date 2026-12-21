"use client"

import { useId, useState } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { passTag, ESTIMATOR, ledger, passesWithFullRun, projectCustom } from "@/lib/ledger"
import { formatInt, formatMoney, plural } from "@/lib/format"

export function Estimator() {
  const baseId = useId()
  const [passId, setPassId] = useState(passesWithFullRun[0]?.pass.id ?? "")
  const [runs, setRuns] = useState<number>(ESTIMATOR.defaultRuns)
  const [studentsText, setStudentsText] = useState(String(ledger.students))

  const selected = passesWithFullRun.find((s) => s.pass.id === passId) ?? passesWithFullRun[0]
  if (!selected || !selected.fullRun) {
    return (
      <p className="rounded-md border border-border bg-card p-5 text-muted-foreground">
        The estimator appears once a pass has a measured full run.
      </p>
    )
  }

  const costPerRun = selected.fullRun.costUsd
  const parsed = Number.parseInt(studentsText, 10)
  const students = Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  const { perStudent, cohort } = projectCustom(runs, students, costPerRun)

  return (
    <div className="rounded-md border border-border bg-card p-5 md:p-6">
      <h3 className="text-xl font-semibold">Estimate your own scenario</h3>
      <div className="mt-5 grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          {passesWithFullRun.length > 1 ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${baseId}-pass`}>Pass</Label>
              <Select value={selected.pass.id} onValueChange={setPassId}>
                <SelectTrigger id={`${baseId}-pass`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {passesWithFullRun.map((s) => (
                    <SelectItem key={s.pass.id} value={s.pass.id}>
                      {passTag(s.pass)} · {s.pass.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {passTag(selected.pass)} · {selected.pass.name}, at {formatMoney(costPerRun)} per
              full run.
            </p>
          )}

          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-4">
              <Label htmlFor={`${baseId}-runs`}>Runs per student</Label>
              <span className="font-serif text-2xl font-semibold">{runs}</span>
            </div>
            <Slider
              id={`${baseId}-runs`}
              min={ESTIMATOR.minRuns}
              max={ESTIMATOR.maxRuns}
              step={1}
              value={[runs]}
              onValueChange={([v]) => setRuns(v)}
              aria-label="Runs per student"
            />
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>{ESTIMATOR.minRuns}</span>
              <span>{ESTIMATOR.maxRuns}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor={`${baseId}-students`}>Students</Label>
            <Input
              id={`${baseId}-students`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={studentsText}
              onChange={(e) => setStudentsText(e.target.value)}
              className="max-w-40 tabular-nums"
            />
          </div>
        </div>

        <output
          aria-live="polite"
          className="flex flex-col justify-center gap-6 rounded-md bg-secondary p-5 md:p-6"
        >
          <div>
            <p className="eyebrow">Per student</p>
            <p className="font-serif text-4xl font-semibold leading-tight text-primary md:text-5xl">
              {formatMoney(perStudent)}
            </p>
          </div>
          <div>
            <p className="eyebrow">Cohort of {plural(students, "student")}</p>
            <p className="font-serif text-4xl font-semibold leading-tight md:text-5xl">
              {formatMoney(cohort)}
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            {plural(runs, "run")} × {formatMoney(costPerRun)} per run
            {students > 0 ? `, × ${formatInt(students)} students` : ""}
          </p>
        </output>
      </div>
      {selected.fullRun.source === "local" ? (
        <p className="mt-5 text-sm text-muted-foreground">
          {selected.fullRun.preliminary
            ? "Preliminary: from local full runs. Production runs will be added."
            : "From full local runs: this pass had no production run."}
        </p>
      ) : null}
    </div>
  )
}
