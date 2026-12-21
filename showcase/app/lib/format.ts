const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

/** $2.63 style; no decimals from $1,000 up. */
export function formatMoney(n: number): string {
  const whole = Math.abs(n) >= 1000
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(n)
}

/** Four-decimal dollars for tooltips, where small run costs need to be exact. */
export function formatMoneyExact(n: number): string {
  if (Math.abs(n) >= 1000) return formatMoney(n)
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(n)
}

export function formatMoneyRange(min: number, max: number): string {
  return formatMoney(min) === formatMoney(max)
    ? formatMoney(min)
    : `${formatMoney(min)} to ${formatMoney(max)}`
}

export function formatInt(n: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n)
}

/** 4.28B, 54.9M, 165K, 45.7K, 207. */
export function formatTokens(n: number): string {
  const abs = Math.abs(n)
  if (abs >= 1e9) return `${(n / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  if (abs >= 1e5) return `${Math.round(n / 1e3)}K`
  if (abs >= 1e3) return `${(n / 1e3).toFixed(1)}K`
  return formatInt(n)
}

/** Percentage from a 0 to 100 value, up to one decimal. */
export function formatPercent(value: number): string {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value)}%`
}

/** Percentage from a 0 to 1 fraction, whole number. */
export function formatShare(fraction: number): string {
  return `${Math.round(fraction * 100)}%`
}

/** "2026-12-16" to "Dec 16". Parsed by hand so the day never shifts with time zone. */
export function formatShortDate(isoDate: string): string {
  const [, month, day] = isoDate.split("-").map(Number)
  if (!month || !day) return isoDate
  return `${MONTHS[month - 1]} ${day}`
}

/** "Dec 17, 2026 1:07 PM CT". */
export function formatGeneratedAt(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(new Date(iso))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  return `${get("month")} ${get("day")}, ${get("year")} ${get("hour")}:${get("minute")} ${get("dayPeriod")} CT`
}

export function plural(n: number, singular: string, pluralForm?: string): string {
  return `${formatInt(n)} ${n === 1 ? singular : (pluralForm ?? `${singular}s`)}`
}

/** "customer" to "Customer"; "one-shot" to "One-shot". */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatTokenRange(min: number, max: number): string {
  return formatTokens(min) === formatTokens(max)
    ? formatTokens(min)
    : `${formatTokens(min)} to ${formatTokens(max)}`
}

/** "$0.53 per 1M tokens"; "–" when there are no tokens. */
export function formatPerMillion(value: number | null): string {
  return value === null ? "–" : `${formatMoney(value)} per 1M tokens`
}
