import { PHASED_PHASES, PHASES, type Phase } from "@/lib/ledger"

/** Sequential crimson ramp for phased work, ochre for one-shot, indigo for anything unexpected. */
function slot(phase: Phase): string {
  const index = (PHASED_PHASES as readonly string[]).indexOf(phase)
  if (index >= 0) return `phase-${index + 1}`
  return phase === "oneshot" ? "phase-oneshot" : "phase-other"
}

export function phaseColor(phase: Phase): string {
  return `var(--${slot(phase)})`
}

/** Text colour that stays readable on top of `phaseColor`. */
export function phaseTextColor(phase: Phase): string {
  return `var(--${slot(phase)}-fg)`
}

/** Known phases first in display order, anything else after, in first-seen order. */
export function sortPhases(phases: Phase[]): Phase[] {
  const rank = (phase: Phase) => {
    const i = PHASES.indexOf(phase)
    return i === -1 ? PHASES.length : i
  }
  return [...phases].sort((a, b) => rank(a) - rank(b))
}
