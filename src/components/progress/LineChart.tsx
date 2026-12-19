import { motion, useReducedMotion } from 'motion/react'
import {
  type KeyboardEvent,
  type PointerEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { monotonePath, niceScale } from '@/lib/chart'
import { daysBetween, formatShortDay } from '@/lib/date'
import { formatNumber } from '@/lib/format'
import { haptic } from '@/lib/haptics'
import { EASE_OUT } from '@/lib/motion'

export interface ChartPoint {
  id: string
  date: string
  value: number
}

const HEIGHT = 196
const PAD = { top: 14, right: 40, bottom: 26, left: 6 }

/**
 * A single-series line chart. One hue, a 2px line, a faint wash beneath it and a
 * recessive grid. Drag (or use the arrow keys) to scrub: the crosshair snaps to the
 * nearest session and the parent shows its details. Every value is also listed in the
 * history below the chart, so nothing depends on the scrub.
 */
export function LineChart({
  points,
  label,
  today,
  active,
  onActiveChange,
}: {
  points: readonly ChartPoint[]
  /** Accessible summary of what is plotted. */
  label: string
  today: string
  active: number | null
  onActiveChange: (index: number | null) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const gradientId = useId()
  const reduceMotion = useReducedMotion()

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    setWidth(element.clientWidth)
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const geometry = useMemo(() => {
    if (width === 0 || points.length === 0) return null
    const innerW = width - PAD.left - PAD.right
    const innerH = HEIGHT - PAD.top - PAD.bottom
    const first = points[0]!
    const last = points[points.length - 1]!
    const span = Math.max(daysBetween(first.date, last.date), 0)
    const values = points.map((p) => p.value)
    const scale = niceScale(Math.min(...values), Math.max(...values))

    let previousX = -Infinity
    const coords = points.map((p) => {
      // Time on the x-axis: a two-week break looks like a two-week break.
      const t = span === 0 ? 0.5 : daysBetween(first.date, p.date) / span
      let x = PAD.left + t * innerW
      // Two entries on the same day still need distinct positions.
      if (x <= previousX) x = previousX + 1
      previousX = x
      const y = PAD.top + (1 - (p.value - scale.min) / (scale.max - scale.min)) * innerH
      return { x, y }
    })

    const line = monotonePath(coords)
    const baseline = PAD.top + innerH
    const area =
      coords.length > 1
        ? `${line}L${coords[coords.length - 1]!.x},${baseline}L${coords[0]!.x},${baseline}Z`
        : ''
    const ticks = scale.ticks.map((value) => ({
      value,
      y: PAD.top + (1 - (value - scale.min) / (scale.max - scale.min)) * innerH,
    }))
    return { coords, line, area, ticks, innerW, baseline, span }
  }, [points, width])

  const nearest = (clientX: number): number | null => {
    if (!geometry || !ref.current) return null
    const x = clientX - ref.current.getBoundingClientRect().left
    let best = 0
    let bestDistance = Infinity
    geometry.coords.forEach((c, i) => {
      const distance = Math.abs(c.x - x)
      if (distance < bestDistance) {
        best = i
        bestDistance = distance
      }
    })
    return best
  }

  const scrub = (index: number | null) => {
    if (index === active) return
    if (index != null) haptic('tick')
    onActiveChange(index)
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') event.currentTarget.setPointerCapture(event.pointerId)
    scrub(nearest(event.clientX))
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' || event.currentTarget.hasPointerCapture(event.pointerId)) {
      scrub(nearest(event.clientX))
    }
  }
  const release = () => scrub(null)

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (points.length === 0) return
    const lastIndex = points.length - 1
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      onActiveChange(Math.max(0, (active ?? points.length) - 1))
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      onActiveChange(Math.min(lastIndex, (active ?? -1) + 1))
    } else if (event.key === 'Home') {
      event.preventDefault()
      onActiveChange(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      onActiveChange(lastIndex)
    } else if (event.key === 'Escape') {
      onActiveChange(null)
    }
  }

  const activeCoord = active != null ? geometry?.coords[active] : undefined
  const endCoord = geometry?.coords[geometry.coords.length - 1]
  const showDots = points.length <= 40

  return (
    <div
      ref={ref}
      role="group"
      tabIndex={0}
      aria-label={`${label}. ${points.length} sessions. Use the left and right arrow keys to step through them.`}
      className="relative w-full touch-pan-y select-none rounded-control outline-offset-4"
      style={{ height: HEIGHT }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') release()
      }}
      onKeyDown={onKeyDown}
      onBlur={() => onActiveChange(null)}
    >
      {geometry ? (
        <svg width={width} height={HEIGHT} className="block overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.16} />
              <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0} />
            </linearGradient>
          </defs>

          {geometry.ticks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={PAD.left}
                x2={PAD.left + geometry.innerW}
                y1={tick.y}
                y2={tick.y}
                stroke="var(--color-line)"
                strokeWidth={1}
              />
              <text
                x={width}
                y={tick.y}
                dy="0.32em"
                textAnchor="end"
                className="fill-fg-subtle text-caption tabular-nums"
              >
                {formatNumber(tick.value, 1)}
              </text>
            </g>
          ))}

          {geometry.area ? (
            <motion.path
              d={geometry.area}
              fill={`url(#${gradientId})`}
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.25 }}
            />
          ) : null}

          <motion.path
            // Re-drawn when the series changes shape, not on every scrub.
            key={geometry.line}
            d={geometry.line}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduceMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.7, ease: EASE_OUT }}
          />

          {showDots
            ? geometry.coords.slice(0, -1).map((c, i) => (
                <circle
                  key={points[i]!.id}
                  cx={c.x}
                  cy={c.y}
                  r={2.25}
                  fill="var(--color-accent)"
                  stroke="var(--color-bg)"
                  strokeWidth={1.5}
                />
              ))
            : null}

          {endCoord ? (
            <circle
              cx={endCoord.x}
              cy={endCoord.y}
              r={4.5}
              fill="var(--color-accent)"
              stroke="var(--color-bg)"
              strokeWidth={2}
            />
          ) : null}

          {activeCoord ? (
            <g>
              <line
                x1={activeCoord.x}
                x2={activeCoord.x}
                y1={PAD.top - 6}
                y2={geometry.baseline}
                stroke="var(--color-line-strong)"
                strokeWidth={1}
              />
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r={6}
                fill="var(--color-fg)"
                stroke="var(--color-bg)"
                strokeWidth={2.5}
              />
            </g>
          ) : null}

          <text
            x={PAD.left}
            y={HEIGHT - 4}
            className="fill-fg-subtle text-caption tabular-nums"
          >
            {formatShortDay(points[0]!.date, today)}
          </text>
          {geometry.span > 0 ? (
            <text
              x={PAD.left + geometry.innerW}
              y={HEIGHT - 4}
              textAnchor="end"
              className="fill-fg-subtle text-caption tabular-nums"
            >
              {formatShortDay(points[points.length - 1]!.date, today)}
            </text>
          ) : null}
        </svg>
      ) : null}
    </div>
  )
}
