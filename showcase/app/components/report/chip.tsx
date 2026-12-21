import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type Tone = "primary" | "muted" | "sage" | "ochre" | "plain"

const dotClass: Record<Tone, string> = {
  primary: "bg-primary",
  muted: "bg-muted-foreground",
  sage: "bg-chart-5",
  ochre: "bg-chart-4",
  plain: "",
}

interface ChipProps {
  tone?: Tone
  children: ReactNode
  className?: string
}

/** Outlined crimson pill for sessions whose totals come live from the AI Gateway. */
export function LiveChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-primary px-2.5 py-0.5 text-sm font-medium leading-6 text-primary",
        className,
      )}
    >
      <span aria-hidden className="size-2 rounded-full bg-primary motion-safe:animate-pulse" />
      Live
    </span>
  )
}

/** Small status pill: neutral text with a colored dot, so contrast never depends on the tint. */
export function Chip({ tone = "plain", children, className }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-sm font-medium leading-6 text-foreground",
        className,
      )}
    >
      {tone !== "plain" ? (
        <span aria-hidden className={cn("size-2 rounded-full", dotClass[tone])} />
      ) : null}
      {children}
    </span>
  )
}
