import NumberFlow from '@number-flow/react'
import { Minus, Plus } from 'lucide-react'
import { motion } from 'motion/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { clamp, formatNumber, parseNumber, round2 } from '@/lib/format'
import { haptic } from '@/lib/haptics'
import { numberTiming, smooth, snappy } from '@/lib/motion'
import { useHoldRepeat } from '@/lib/useHoldRepeat'
import { cn } from '@/lib/utils'

const NUMBER_FORMAT = { maximumFractionDigits: 2, useGrouping: false } as const

interface StepperProps {
  /** What is being adjusted — "Weight", "Reps". */
  label: string
  /** Spoken step size — "2.5 kilograms", "1 rep". */
  stepLabel: string
  value: number
  step: number
  min: number
  max: number
  onChange: (value: number) => void
  /** hero: the weight. large: the reps. */
  size: 'hero' | 'large'
  /** Whether typing may include a decimal part. */
  decimal?: boolean
  caption?: ReactNode
}

/**
 * The tracker's main control: a very large number flanked by − and +.
 * Tap to step, hold to run, or tap the number itself to type a value.
 */
export function Stepper({
  label,
  stepLabel,
  value,
  step,
  min,
  max,
  onChange,
  size,
  decimal = false,
  caption,
}: StepperProps) {
  const [editing, setEditing] = useState(false)

  const stepBy = (direction: 1 | -1) => {
    const next = clamp(round2(value + direction * step), min, max)
    if (next === value) return
    onChange(next)
    haptic('tick')
  }

  const atMin = value <= min
  const atMax = value >= max

  // Long numbers shrink as a whole (a spring on scale) instead of reflowing the layout.
  // The tier depends on magnitude and step precision, not on the current string, so the
  // size does not flicker while stepping through values like 97.5 → 100 → 102.5.
  const digits = Math.floor(Math.abs(value)).toString().length
  const precise = decimal && (!Number.isInteger(step * 2) || !Number.isInteger(value * 2))
  const scale =
    size === 'hero' ? (digits >= 3 ? (precise ? 0.68 : 0.82) : precise ? 0.84 : 1) : 1

  return (
    <div role="group" aria-label={label}>
      <div className="flex items-center gap-1">
        <StepButton
          direction={-1}
          size={size}
          disabled={atMin}
          label={`Decrease ${label.toLowerCase()} by ${stepLabel}`}
          onStep={() => stepBy(-1)}
        />

        <motion.div
          className={cn(
            'flex min-w-0 flex-1 items-center justify-center font-semibold text-fg',
            size === 'hero'
              ? 'h-[5.25rem] text-display-lg short:h-[4.25rem] short:text-display'
              : 'h-[4rem] text-display short:h-[3.25rem] short:text-display-sm',
          )}
          animate={{ scale }}
          initial={false}
          transition={smooth.transition}
        >
          {editing ? (
            <ValueInput
              label={label}
              initial={value}
              decimal={decimal}
              onCancel={() => setEditing(false)}
              onCommit={(next) => {
                setEditing(false)
                if (next == null) return
                const clamped = clamp(decimal ? round2(next) : Math.round(next), min, max)
                if (clamped !== value) onChange(clamped)
              }}
            />
          ) : (
            <button
              type="button"
              data-vaul-no-drag
              onClick={() => setEditing(true)}
              aria-label={`${label}: ${formatNumber(value)}. Tap to type a value.`}
              className="rounded-control px-2 outline-offset-4"
            >
              <NumberFlow
                value={value}
                format={NUMBER_FORMAT}
                locales="en-US"
                willChange
                transformTiming={numberTiming.transform}
                spinTiming={numberTiming.spin}
                opacityTiming={numberTiming.opacity}
                aria-hidden
              />
            </button>
          )}
        </motion.div>

        <StepButton
          direction={1}
          size={size}
          disabled={atMax}
          label={`Increase ${label.toLowerCase()} by ${stepLabel}`}
          onStep={() => stepBy(1)}
        />
      </div>
      {caption ? (
        <div className="mt-1.5 text-center text-footnote text-fg-subtle short:mt-1">{caption}</div>
      ) : null}
    </div>
  )
}

function StepButton({
  direction,
  size,
  disabled,
  label,
  onStep,
}: {
  direction: 1 | -1
  size: 'hero' | 'large'
  disabled: boolean
  label: string
  onStep: () => void
}) {
  const hold = useHoldRepeat(onStep, disabled)
  const Icon = direction > 0 ? Plus : Minus
  return (
    <motion.button
      type="button"
      data-vaul-no-drag
      aria-label={label}
      aria-disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.88 }}
      transition={snappy.transition}
      className={cn(
        'flex shrink-0 touch-none items-center justify-center rounded-full bg-fg/[0.07] text-fg',
        'transition-[background-color,opacity] duration-150 active:bg-fg/[0.14]',
        'aria-disabled:opacity-30',
        size === 'hero' ? 'size-[4.25rem] short:size-[3.75rem]' : 'size-[3.75rem] short:size-[3.25rem]',
      )}
      {...hold}
    >
      <Icon aria-hidden className="size-7" strokeWidth={2.25} />
    </motion.button>
  )
}

function ValueInput({
  label,
  initial,
  decimal,
  onCommit,
  onCancel,
}: {
  label: string
  initial: number
  decimal: boolean
  onCommit: (value: number | null) => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(formatNumber(initial))
  const done = useRef(false)

  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])

  const commit = () => {
    if (done.current) return
    done.current = true
    onCommit(parseNumber(text))
  }

  return (
    <input
      ref={ref}
      data-vaul-no-drag
      aria-label={label}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      autoComplete="off"
      value={text}
      maxLength={6}
      onChange={(event) => {
        const next = event.target.value
        if ((decimal ? /^\d{0,3}([.,]\d{0,2})?$/ : /^\d{0,3}$/).test(next)) setText(next)
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          commit()
        } else if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          done.current = true
          onCancel()
        }
      }}
      className="w-full rounded-control bg-transparent text-center tabular-nums text-fg caret-accent outline-none [font:inherit] [letter-spacing:inherit]"
    />
  )
}

/** A compact stepper for secondary values: working sets, rep range, increments. */
export function MiniStepper({
  label,
  value,
  display,
  onStep,
  canDecrease,
  canIncrease,
}: {
  label: string
  value: number | null
  /** Text shown for the value (lets "unset" read as a dash). */
  display?: string
  onStep: (direction: 1 | -1) => void
  canDecrease: boolean
  canIncrease: boolean
}) {
  return (
    <div className="flex items-center" role="group" aria-label={label}>
      <MiniButton
        direction={-1}
        label={`Decrease ${label.toLowerCase()}`}
        disabled={!canDecrease}
        onStep={() => onStep(-1)}
      />
      <div
        className={cn(
          'px-1 text-center text-body font-semibold tabular-nums text-fg',
          display ? 'min-w-[4.75rem]' : 'min-w-[2.75rem]',
        )}
        aria-live="polite"
      >
        {display ?? (value == null ? '–' : formatNumber(value))}
      </div>
      <MiniButton
        direction={1}
        label={`Increase ${label.toLowerCase()}`}
        disabled={!canIncrease}
        onStep={() => onStep(1)}
      />
    </div>
  )
}

function MiniButton({
  direction,
  label,
  disabled,
  onStep,
}: {
  direction: 1 | -1
  label: string
  disabled: boolean
  onStep: () => void
}) {
  const hold = useHoldRepeat(() => {
    onStep()
    haptic('tick')
  }, disabled)
  const Icon = direction > 0 ? Plus : Minus
  return (
    <button
      type="button"
      data-vaul-no-drag
      aria-label={label}
      aria-disabled={disabled}
      className="press flex size-10 touch-none items-center justify-center rounded-full bg-fg/[0.07] text-fg transition-[transform,background-color,opacity] duration-150 active:bg-fg/[0.14] aria-disabled:opacity-30"
      {...hold}
    >
      <Icon aria-hidden className="size-[1.125rem]" strokeWidth={2.5} />
    </button>
  )
}
