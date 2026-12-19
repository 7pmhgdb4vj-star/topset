import { ArrowUpRight, Check, Trash2 } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Button, IconButton } from '@/components/ui/button'
import { Group } from '@/components/ui/list'
import { Segmented } from '@/components/ui/segmented'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { comparisonShort, recordLabel } from '@/lib/copy'
import { formatRelativeDay } from '@/lib/date'
import { formatNumber, formatSet, strengthUnit, unitCaption } from '@/lib/format'
import { haptic } from '@/lib/haptics'
import { describeSuggestion, suggest } from '@/lib/progression'
import { byTime, compare, EMPTY_STATS, estimate, isRecord, judge } from '@/lib/stats'
import { type Entry, type Exercise, LIMITS, type Rir } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStatsIndex, useStore, useToday } from '@/store/useStore'
import { type LogOutcome, LogResult } from './LogResult'
import { RangeMeter } from './RangeMeter'
import { MiniStepper, Stepper } from './Stepper'

export interface LogTarget {
  exerciseId: string
  /** Set to edit a specific historical entry instead of logging today. */
  entryId?: string
}

const RIR_OPTIONS = [
  { value: 0, label: '0', ariaLabel: '0 reps in reserve' },
  { value: 1, label: '1', ariaLabel: '1 rep in reserve' },
  { value: 2, label: '2', ariaLabel: '2 reps in reserve' },
  { value: 3, label: '3+', ariaLabel: '3 or more reps in reserve' },
] as const

/** The tracker. One sheet for logging today's top set and for correcting history. */
export function LogSheet({ target, onClose }: { target: LogTarget | null; onClose: () => void }) {
  // Keep the last target around while the sheet animates out.
  const [shown, setShown] = useState<LogTarget | null>(target)
  if (target && target !== shown) setShown(target)

  const exercise = useStore((s) => s.exercises.find((e) => e.id === shown?.exerciseId) ?? null)
  const entry = useStore((s) =>
    shown?.entryId ? (s.entries.find((e) => e.id === shown.entryId) ?? null) : null,
  )

  return (
    <Sheet
      open={target != null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      onClosed={() => setShown(null)}
    >
      <SheetContent
        hideTitle
        title={exercise ? `Log ${exercise.name}` : 'Log top set'}
        description="Set the weight and reps of your top set, then log it."
      >
        {shown && exercise && (!shown.entryId || entry) ? (
          <LogForm
            key={`${shown.exerciseId}:${shown.entryId ?? 'today'}`}
            exercise={exercise}
            editing={entry}
            onDone={onClose}
          />
        ) : (
          <div className="h-40" />
        )}
      </SheetContent>
    </Sheet>
  )
}

function defaultWeight(exercise: Exercise): number {
  if (exercise.weightMode === 'bodyweight') return 0
  return exercise.weightMode === 'per_side' ? 10 : 20
}

function LogForm({
  exercise,
  editing,
  onDone,
}: {
  exercise: Exercise
  editing: Entry | null
  onDone: () => void
}) {
  const index = useStatsIndex()
  const today = useToday()
  const bodyweight = useStore((s) => s.settings.bodyweight)
  const logSet = useStore((s) => s.logSet)
  const updateEntry = useStore((s) => s.updateEntry)
  const deleteEntry = useStore((s) => s.deleteEntry)
  const restoreEntry = useStore((s) => s.restoreEntry)

  const stats = index.get(exercise.id) ?? EMPTY_STATS
  const mode = exercise.weightMode

  // Logging twice on the same day updates that day's top set rather than adding another.
  const [todayEntry] = useState<Entry | null>(() =>
    editing
      ? null
      : (stats.series.findLast((a) => a.entry.date === today)?.entry ?? null),
  )
  const self = editing ?? todayEntry

  const [date, setDate] = useState(editing?.date ?? today)

  // Everything that came before this set — what it is measured against.
  const prior = useMemo(
    () =>
      stats.series.filter((a) => {
        if (a.entry.id === self?.id) return false
        if (!editing) return true
        return byTime(a.entry, { ...editing, date }) < 0
      }),
    [stats.series, self?.id, editing, date],
  )
  const previous = prior[prior.length - 1]?.entry ?? null

  // Prefilled from today's entry when correcting it, otherwise from the previous session.
  const seed = self ?? previous
  const [weight, setWeight] = useState(seed?.weight ?? defaultWeight(exercise))
  const [reps, setReps] = useState(
    seed?.reps ?? Math.round((exercise.repMin + exercise.repMax) / 2),
  )
  const [rir, setRir] = useState<Rir | null>(self?.rir ?? null)
  const [sets, setSets] = useState<number | null>(self ? self.sets : (previous?.sets ?? null))
  const [outcome, setOutcome] = useState<LogOutcome | null>(null)

  const suggestion = suggest(previous, exercise)
  const copy = describeSuggestion(suggestion, exercise)
  const target = suggestion.target
  const onTarget = target != null && target.weight === weight && target.reps === reps

  const e1rm = estimate({ weight, reps, bodyweight: self?.bodyweight ?? null }, exercise, bodyweight)
  const flags = judge(
    prior.map((a) => ({ weight: a.entry.weight, reps: a.entry.reps, e1rm: a.e1rm })),
    { weight, reps, e1rm },
  )
  const comparison = compare(previous, { weight, reps })
  const record = isRecord(flags)

  // The confirmation closes itself: quickly for an ordinary set, a beat longer for a record.
  useEffect(() => {
    if (!outcome) return
    const timer = setTimeout(onDone, isRecord(outcome.flags) ? 2800 : 1300)
    return () => clearTimeout(timer)
  }, [outcome, onDone])

  const submit = () => {
    const input = { weight, reps, rir, sets }
    if (editing) {
      updateEntry(editing.id, { ...input, date })
      haptic('success')
      toast('Entry updated')
      onDone()
      return
    }
    if (todayEntry) updateEntry(todayEntry.id, input)
    else logSet(exercise.id, input)
    haptic(record ? 'record' : 'success')
    setOutcome({ weight, reps, rir, e1rm, flags, comparison })
  }

  const remove = () => {
    if (!self) return
    const removed = deleteEntry(self.id)
    haptic('select')
    onDone()
    if (removed) {
      toast('Entry deleted', {
        action: { label: 'Undo', onClick: () => restoreEntry(removed) },
      })
    }
  }

  const applyTarget = () => {
    if (!target) return
    setWeight(target.weight)
    setReps(target.reps)
    haptic('select')
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        className="no-scrollbar scroll-fade min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4"
        inert={outcome != null}
      >
        <header className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="text-title3 font-semibold text-balance text-fg">{exercise.name}</h2>
            {editing ? (
              <label className="mt-1.5 flex items-center gap-2 text-footnote text-fg-subtle">
                <span>Trained on</span>
                <input
                  type="date"
                  data-vaul-no-drag
                  value={date}
                  max={today}
                  onChange={(event) => {
                    if (event.target.value) setDate(event.target.value)
                  }}
                  className="rounded-chip bg-fg/[0.07] px-2.5 py-1 text-[1rem] font-medium tabular-nums text-fg outline-offset-2"
                />
              </label>
            ) : (
              <p className="mt-1 text-footnote tabular-nums text-fg-subtle">
                {previous
                  ? `Last session: ${formatSet(previous.weight, previous.reps, mode)} · ${formatRelativeDay(previous.date, today)}`
                  : 'First session — this sets your baseline'}
              </p>
            )}
          </div>
          {self ? (
            <IconButton label="Delete this entry" onClick={remove} className="-mr-2 -mt-1.5">
              <Trash2 aria-hidden className="size-5" strokeWidth={1.9} />
            </IconButton>
          ) : null}
        </header>

        {!editing ? (
          <button
            type="button"
            data-vaul-no-drag
            onClick={applyTarget}
            disabled={!target || onTarget}
            aria-label={
              target ? `${copy.label}: ${copy.value}. Tap to set these values.` : undefined
            }
            className={cn(
              'press mt-4 flex min-h-[3.5rem] w-full items-center gap-3 rounded-control bg-fg/[0.05] py-2 pl-4 pr-3 text-left',
              'transition-[transform,background-color] duration-150 ease-out enabled:active:bg-fg/[0.09] short:mt-3 short:min-h-[3.25rem]',
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-caption font-medium text-fg-subtle">
                {suggestion.kind === 'add_weight' ? (
                  <span aria-hidden className="size-1.5 rounded-full bg-accent" />
                ) : null}
                {copy.label}
              </span>
              <span className="mt-px block truncate text-subhead font-semibold tabular-nums text-fg">
                {copy.value}
              </span>
            </span>
            {target ? (
              <span
                aria-hidden
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200',
                  onTarget ? 'bg-accent-soft text-accent' : 'bg-fg/[0.07] text-fg-muted',
                )}
              >
                {onTarget ? (
                  <Check className="size-4" strokeWidth={2.75} />
                ) : (
                  <ArrowUpRight className="size-4" strokeWidth={2.25} />
                )}
              </span>
            ) : null}
          </button>
        ) : null}

        <div className="mt-7 short:mt-4">
          <Stepper
            label="Weight"
            stepLabel={`${formatNumber(exercise.increment)} kilograms`}
            size="hero"
            decimal
            value={weight}
            step={exercise.increment}
            min={0}
            max={LIMITS.weightMax}
            onChange={setWeight}
            caption={
              <>
                {unitCaption(mode)}
                {mode === 'per_side' && weight > 0 ? (
                  <span className="text-fg-faint"> · {formatNumber(weight * 2)} kg total</span>
                ) : null}
              </>
            }
          />
        </div>

        <div className="mt-6 short:mt-3">
          <Stepper
            label="Reps"
            stepLabel="1 rep"
            size="large"
            value={reps}
            step={1}
            min={1}
            max={LIMITS.repsMax}
            onChange={setReps}
            caption={
              <span className="flex items-center justify-center gap-2">
                <span>reps</span>
                <RangeMeter reps={reps} min={exercise.repMin} max={exercise.repMax} />
              </span>
            }
          />
        </div>

        <Group className="mt-6 short:mt-4">
          <div className="flex h-[3.25rem] items-center justify-between gap-3 pl-4 pr-2">
            <span className="text-subhead text-fg-muted">Reps in reserve</span>
            <Segmented<Rir>
              optional
              size="sm"
              label="Reps in reserve (optional)"
              className="w-[11.5rem]"
              options={RIR_OPTIONS}
              value={rir}
              onChange={setRir}
            />
          </div>
          <div className="flex h-[3.25rem] items-center justify-between gap-3 pl-4 pr-2">
            <span className="text-subhead text-fg-muted">Working sets</span>
            <MiniStepper
              label="Working sets"
              value={sets}
              canDecrease={sets != null}
              canIncrease={(sets ?? 0) < LIMITS.setsMax}
              onStep={(direction) =>
                setSets((current) => {
                  const next = (current ?? 0) + direction
                  return next < 1 ? null : Math.min(LIMITS.setsMax, next)
                })
              }
            />
          </div>
        </Group>
      </div>

      <div className="shrink-0 px-5 pb-sheet pt-3" inert={outcome != null}>
        <div className="mb-3 flex h-5 items-center justify-between gap-3 text-footnote tabular-nums">
          <span className="text-fg-subtle">
            {e1rm != null ? (
              <>
                Est. 1RM{' '}
                <span className="font-medium text-fg-muted">
                  {formatNumber(e1rm, 1)} {strengthUnit(mode)}
                </span>
              </>
            ) : mode === 'bodyweight' ? (
              'Add your bodyweight in Settings for estimates'
            ) : null}
          </span>
          <span
            className={cn('font-medium', record ? 'text-accent' : 'text-fg-subtle')}
            aria-live="polite"
          >
            {record ? recordLabel(flags) : previous ? comparisonShort(comparison) : null}
          </span>
        </div>
        <Button size="lg" block onClick={submit} data-vaul-no-drag>
          {editing ? 'Save changes' : todayEntry ? 'Update top set' : 'Log top set'}
        </Button>
      </div>

      <AnimatePresence>
        {outcome ? <LogResult exercise={exercise} outcome={outcome} onDismiss={onDone} /> : null}
      </AnimatePresence>
    </div>
  )
}
