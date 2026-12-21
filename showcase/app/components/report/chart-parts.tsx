import type { ReactElement, ReactNode } from "react"

export const NOT_STARTED = "Not started"

type Box = {
  x?: number | string
  y?: number | string
  width?: number | string
  height?: number | string
  value?: number | string | null
}

const n = (v: unknown) => Number(v ?? 0)

/** Label centred inside a bar segment; hidden when the segment is too narrow. */
export function segmentLabel(fill: string, minWidth = 52) {
  return function SegmentLabel(props: Box) {
    const w = n(props.width)
    if (!props.value || w < minWidth) return <g />
    return (
      <text
        x={n(props.x) + w / 2}
        y={n(props.y) + n(props.height) / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={12}
        fontWeight={600}
        style={{ fill }}
      >
        {props.value}
      </text>
    )
  }
}

/** Label placed just past the end of a bar (or its stack). */
export function EndLabel(props: Box) {
  if (!props.value) return <g />
  const muted = props.value === NOT_STARTED
  return (
    <text
      x={n(props.x) + n(props.width) + 8}
      y={n(props.y) + n(props.height) / 2}
      dominantBaseline="central"
      fontSize={13}
      fontWeight={muted ? 400 : 600}
      fontStyle={muted ? "italic" : "normal"}
      style={{ fill: muted ? "var(--muted-foreground)" : "var(--foreground)" }}
    >
      {props.value}
    </text>
  )
}

interface PassTickLabel {
  eyebrow: string
  name: string
}

/** Two-line category tick: the student tier over the pass name. */
export function passTick(labels: Record<string, PassTickLabel>) {
  return function PassTick(props: {
    x?: number
    y?: number
    payload?: { value: string }
  }): ReactElement<SVGElement> {
    const label = props.payload ? labels[props.payload.value] : undefined
    if (!label) return <g />
    return (
      <g transform={`translate(${props.x ?? 0},${props.y ?? 0})`}>
        <text
          x={-8}
          y={-3}
          textAnchor="end"
          fontSize={13}
          fontWeight={600}
          style={{ fill: "var(--foreground)" }}
        >
          {label.eyebrow}
        </text>
        <text
          x={-8}
          y={13}
          textAnchor="end"
          fontSize={12}
          style={{ fill: "var(--muted-foreground)" }}
        >
          {label.name}
        </text>
      </g>
    )
  }
}

/** One row inside a chart tooltip: swatch, label, value. */
export function TooltipRow({
  color,
  label,
  value,
}: {
  color: string
  label: ReactNode
  value: ReactNode
}) {
  return (
    <>
      <span
        aria-hidden
        className="size-2.5 shrink-0 rounded-[2px]"
        style={{ background: color }}
      />
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto pl-4 font-medium tabular-nums text-foreground">
        {value}
      </span>
    </>
  )
}
