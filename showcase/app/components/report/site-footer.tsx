import { ledger } from "@/lib/ledger"
import { formatGeneratedAt } from "@/lib/format"
import { containerClass } from "./section"

export function SiteFooter() {
  return (
    <footer className="border-t-2 border-primary bg-background">
      <div
        className={`${containerClass} flex flex-col gap-2 py-8 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between`}
      >
        <p>
          Prepared by {ledger.preparedBy} for Harvard Business School. Not an
          official Harvard publication.
        </p>
        <p>
          Data updated{" "}
          <time dateTime={ledger.generatedAt}>
            {formatGeneratedAt(ledger.generatedAt)}
          </time>
        </p>
      </div>
    </footer>
  )
}
