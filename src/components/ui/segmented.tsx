import type { KeyboardEvent } from 'react'
import { haptic } from '@/lib/haptics'
import { smooth } from '@/lib/motion'
import { cn } from '@/lib/utils'

export interface SegmentOption<T extends string | number> {
  value: T
  label: string
  /** Longer name for assistive tech when the visible label is terse. */
  ariaLabel?: string
}

interface BaseProps<T extends string | number> {
  options: readonly SegmentOption<T>[]
  label: string
  size?: 'md' | 'sm'
  className?: string
}

interface RequiredProps<T extends string | number> extends BaseProps<T> {
  value: T
  onChange: (value: T) => void
  optional?: false
}

interface OptionalProps<T extends string | number> extends BaseProps<T> {
  value: T | null
  onChange: (value: T | null) => void
  /** Tapping the selected segment clears it. */
  optional: true
}

/**
 * Segmented control with a sliding thumb. The thumb moves on a transform driven by a
 * spring curve, so it stays smooth and can be retargeted mid-flight.
 */
export function Segmented<T extends string | number>(props: RequiredProps<T> | OptionalProps<T>) {
  const { options, value, label, size = 'md', className } = props
  const index = options.findIndex((o) => o.value === value)
  const count = options.length

  const select = (next: T) => {
    if (props.optional) {
      props.onChange(next === value ? null : next)
    } else if (next !== value) {
      props.onChange(next)
    } else {
      return
    }
    haptic('select')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0
    if (delta === 0) return
    event.preventDefault()
    const from = index < 0 ? (delta > 0 ? -1 : 0) : index
    const next = options[(from + delta + count) % count]
    if (!next) return
    select(next.value)
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button')
    buttons[(from + delta + count) % count]?.focus()
  }

  return (
    <div
      role={props.optional ? 'group' : 'radiogroup'}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn('relative grid rounded-control bg-fg/[0.06] p-1', className)}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-1 left-1 rounded-chip bg-fg/[0.14]"
        style={{
          width: `calc((100% - 0.5rem) / ${count})`,
          transform: `translateX(${Math.max(index, 0) * 100}%)`,
          opacity: index < 0 ? 0 : 1,
          transition: `transform ${smooth.css}, opacity 160ms ease-out`,
        }}
      />
      {options.map((option, i) => {
        const selected = i === index
        return (
          <button
            key={String(option.value)}
            type="button"
            {...(props.optional
              ? { 'aria-pressed': selected }
              : { role: 'radio', 'aria-checked': selected })}
            aria-label={option.ariaLabel}
            tabIndex={selected || (index < 0 && i === 0) ? 0 : -1}
            onClick={() => select(option.value)}
            className={cn(
              'relative z-10 rounded-chip font-semibold tabular-nums transition-colors duration-150',
              size === 'md' ? 'h-10 text-subhead' : 'h-9 text-footnote',
              selected ? 'text-fg' : 'text-fg-subtle',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
