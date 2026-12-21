import { ledger } from "@/lib/ledger"
import { containerClass } from "./section"

export function SiteHeader() {
  return (
    <header className="border-b-2 border-primary bg-background">
      <div
        className={`${containerClass} flex items-center justify-between gap-4 py-4 text-sm`}
      >
        <p className="font-serif text-base font-medium tracking-wide text-foreground">
          {ledger.preparedFor}
        </p>
        <p className="text-muted-foreground">Prepared by {ledger.preparedBy}</p>
      </div>
    </header>
  )
}
