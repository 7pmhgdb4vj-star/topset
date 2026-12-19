/** A tiny trend line for list rows: the shape of progress, nothing more. */
export function Sparkline({
  values,
  width = 56,
  height = 24,
}: {
  values: readonly number[]
  width?: number
  height?: number
}) {
  if (values.length < 2) {
    return (
      <svg width={width} height={height} aria-hidden>
        <circle cx={width - 4} cy={height / 2} r={2.5} className="fill-accent" />
      </svg>
    )
  }
  const pad = 4
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const points = values.map((v, i) => ({
    x: pad + (i / (values.length - 1)) * (width - pad * 2),
    y: pad + (1 - (v - min) / span) * (height - pad * 2),
  }))
  const last = points[points.length - 1]!
  return (
    <svg width={width} height={height} aria-hidden>
      <polyline
        points={points.map((p) => `${p.x},${p.y}`).join(' ')}
        fill="none"
        className="stroke-fg-faint"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r={2.5} className="fill-accent" />
    </svg>
  )
}
