"use client"

import { useEffect, useState } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { containerClass } from "./section"

export const NAV_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "passes", label: "Three ways to build it" },
  { id: "breakdown", label: "Where the cost went" },
  { id: "test-runs", label: "Test runs" },
  { id: "student-runs", label: "Student runs" },
  { id: "tokens", label: "Tokens" },
  { id: "method", label: "Method and controls" },
] as const

export function SectionNav() {
  const [active, setActive] = useState<string>(NAV_ITEMS[0].id)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const targets = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null,
    )
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: "-20% 0px -65% 0px" },
    )
    targets.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  const activeLabel = NAV_ITEMS.find((item) => item.id === active)?.label

  return (
    <nav
      aria-label="Report sections"
      className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur"
    >
      <div className={containerClass}>
        <ul className="hidden items-center gap-6 md:flex">
          {NAV_ITEMS.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={active === item.id ? "location" : undefined}
                className={cn(
                  "-mb-px inline-block border-b-2 py-3 text-sm transition-colors",
                  active === item.id
                    ? "border-primary font-semibold text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="md:hidden">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="mobile-section-list"
            onClick={() => setOpen((v) => !v)}
            className="flex min-h-11 w-full items-center justify-between text-sm"
          >
            <span>
              <span className="text-muted-foreground">Sections: </span>
              <span className="font-semibold">{activeLabel}</span>
            </span>
            <ChevronDown
              aria-hidden
              className={cn("size-4 transition-transform", open && "rotate-180")}
            />
          </button>
          {open ? (
            <ul id="mobile-section-list" className="flex flex-col pb-2">
              {NAV_ITEMS.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={() => setOpen(false)}
                    aria-current={active === item.id ? "location" : undefined}
                    className={cn(
                      "block py-2.5 text-sm",
                      active === item.id
                        ? "font-semibold text-primary"
                        : "text-foreground",
                    )}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </nav>
  )
}
