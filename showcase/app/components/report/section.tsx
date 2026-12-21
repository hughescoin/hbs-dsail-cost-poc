import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export const containerClass = "mx-auto w-full max-w-6xl px-4 md:px-8"

interface SectionProps {
  id: string
  eyebrow: string
  title: string
  intro?: ReactNode
  children: ReactNode
}

export function Section({ id, eyebrow, title, intro, children }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-16 border-t border-border py-12 md:py-16"
    >
      <div className={containerClass}>
        <p className="eyebrow">{eyebrow}</p>
        <h2
          id={`${id}-title`}
          className="mt-1 max-w-3xl text-balance text-3xl font-semibold leading-tight md:text-4xl"
        >
          {title}
        </h2>
        {intro ? (
          <p className="mt-3 max-w-2xl text-pretty leading-relaxed text-muted-foreground">
            {intro}
          </p>
        ) : null}
        <div className="mt-8 flex flex-col gap-8">{children}</div>
      </div>
    </section>
  )
}

export function Panel({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn("rounded-md border border-border bg-card", className)}>
      {children}
    </div>
  )
}

export function PanelTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-xl font-semibold leading-snug">{children}</h3>
}
