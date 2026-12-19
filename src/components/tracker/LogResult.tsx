import { motion } from 'motion/react'
import { comparisonLong, recordLines } from '@/lib/copy'
import { formatNumber } from '@/lib/format'
import { EASE_OUT, lively, smooth } from '@/lib/motion'
import { describeSuggestion, suggest } from '@/lib/progression'
import { type Comparison, isRecord, type RecordFlags } from '@/lib/stats'
import type { Exercise, Rir } from '@/lib/types'
import { cn } from '@/lib/utils'

export interface LogOutcome {
  weight: number
  reps: number
  rir: Rir | null
  e1rm: number | null
  flags: RecordFlags
  comparison: Comparison
}

const RAYS = Array.from({ length: 12 }, (_, i) => i * 30)

/**
 * What the sheet shows for a moment after logging. An ordinary set gets a calm
 * confirmation; a genuine record gets a short, restrained celebration — a filled mark,
 * a ring of rays, and exactly what was beaten.
 */
export function LogResult({
  exercise,
  outcome,
  onDismiss,
}: {
  exercise: Exercise
  outcome: LogOutcome
  onDismiss: () => void
}) {
  const record = isRecord(outcome.flags)
  const lines = record
    ? recordLines(outcome.flags, outcome, exercise.weightMode)
    : [comparisonLong(outcome.comparison)]
  const next = describeSuggestion(suggest(outcome, exercise), exercise)
  const mode = exercise.weightMode

  return (
    <motion.button
      type="button"
      onClick={onDismiss}
      aria-label="Done"
      className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-t-sheet bg-surface px-8 pb-10 text-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
    >
      <div role="status" aria-live="polite" className="flex flex-col items-center">
        <div className="relative flex size-[4.5rem] items-center justify-center">
          {record ? (
            <>
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-full border border-accent"
                initial={{ opacity: 0.6, scale: 0.9 }}
                animate={{ opacity: 0, scale: 1.9 }}
                transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.1 }}
              />
              {RAYS.map((angle, i) => (
                <span
                  key={angle}
                  aria-hidden
                  className="absolute left-1/2 top-1/2 h-0 w-0"
                  style={{ transform: `rotate(${angle}deg)` }}
                >
                  <motion.span
                    className={cn(
                      'absolute -left-px block w-0.5 rounded-full bg-accent',
                      i % 2 === 0 ? 'h-3' : 'h-1.5',
                    )}
                    initial={{ opacity: 0, y: -34 }}
                    animate={{ opacity: [0, 1, 1, 0], y: i % 2 === 0 ? -66 : -58 }}
                    transition={{
                      duration: 0.9,
                      ease: EASE_OUT,
                      delay: 0.1,
                      opacity: { duration: 0.9, delay: 0.1, times: [0, 0.12, 0.5, 1], ease: 'linear' },
                    }}
                  />
                </span>
              ))}
            </>
          ) : null}

          <motion.span
            className={cn(
              'relative flex size-full items-center justify-center rounded-full',
              record ? 'bg-accent text-on-accent' : 'border border-line-strong text-fg',
            )}
            initial={{ scale: 0.82, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={record ? lively.transition : smooth.transition}
          >
            <svg viewBox="0 0 24 24" className="size-8" fill="none" aria-hidden>
              <motion.path
                d="M5.5 12.5l4.2 4.2 8.8-9.4"
                stroke="currentColor"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.32, ease: EASE_OUT, delay: 0.12 }}
              />
            </svg>
          </motion.span>
        </div>

        <motion.div
          className={cn('flex flex-col items-center', record ? 'mt-10' : 'mt-6')}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_OUT, delay: 0.1 }}
        >
          <p className={cn('text-subhead font-semibold', record ? 'text-accent' : 'text-fg-muted')}>
            {record ? 'New record' : 'Logged'}
          </p>
          <p className="mt-2 text-display-sm font-semibold tabular-nums text-fg">
            {mode === 'bodyweight' && outcome.weight === 0 ? (
              'BW'
            ) : (
              <>
                {mode === 'bodyweight' ? '+' : ''}
                {formatNumber(outcome.weight)}
                <span className="ml-1 text-title3 font-medium tracking-normal text-fg-subtle">
                  {mode === 'per_side' ? 'kg/side' : 'kg'}
                </span>
              </>
            )}
            <span className="mx-2.5 font-normal text-fg-faint">×</span>
            {outcome.reps}
          </p>
        </motion.div>

        <ul className="mt-4 flex flex-col gap-1">
          {lines.map((line, i) => (
            <motion.li
              key={line}
              className="text-subhead text-fg-muted"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: EASE_OUT, delay: 0.2 + i * 0.06 }}
            >
              {line}
            </motion.li>
          ))}
        </ul>

        <motion.p
          className="mt-6 text-footnote text-fg-subtle"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.4 }}
        >
          Next time: {next.plain}
        </motion.p>
      </div>
    </motion.button>
  )
}
