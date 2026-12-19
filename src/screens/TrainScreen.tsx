import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { type LogTarget, LogSheet } from '@/components/tracker/LogSheet'
import { Button } from '@/components/ui/button'
import { comparisonShort, recordLabel } from '@/lib/copy'
import { formatLongDay, formatRelativeDay } from '@/lib/date'
import { formatSet, formatSetShort } from '@/lib/format'
import { haptic } from '@/lib/haptics'
import { EASE_OUT, smooth } from '@/lib/motion'
import { describeSuggestion, suggest } from '@/lib/progression'
import { exercisesIn, getRotation, loggedOn, type Rotation } from '@/lib/rotation'
import { navigate, paths } from '@/lib/router'
import { compare, EMPTY_STATS, type ExerciseStats } from '@/lib/stats'
import { CATEGORIES, CATEGORY_LABEL, type Category, type Entry, type Exercise } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStatsIndex, useStore, useToday } from '@/store/useStore'
import { useUi } from '@/store/useUi'

export function TrainScreen() {
  const exercises = useStore((s) => s.exercises)
  const entries = useStore((s) => s.entries)
  const today = useToday()
  const index = useStatsIndex()
  const picked = useUi((s) => s.picked)
  const pick = useUi((s) => s.pick)
  const [target, setTarget] = useState<LogTarget | null>(null)

  const rotation = useMemo(() => getRotation(exercises, entries, today), [exercises, entries, today])
  // A manual pick holds for the day it was made; tomorrow the rotation leads again.
  const category = picked?.on === today ? picked.category : rotation.suggested

  const list = useMemo(() => exercisesIn(exercises, category), [exercises, category])
  const logged = useMemo(() => loggedOn(entries, today), [entries, today])
  const done = list.filter((e) => logged.has(e.id)).length

  return (
    <div className="h-full overflow-y-auto overscroll-contain">
      <header className="px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
        <p className="text-footnote font-medium text-fg-subtle">{formatLongDay(today)}</p>

        <div role="tablist" aria-label="Workout" className="-ml-1 mt-2 flex items-center gap-3">
          {CATEGORIES.map((c) => {
            const selected = c === category
            const suggested = c === rotation.suggested
            return (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={`${CATEGORY_LABEL[c]}${suggested ? ', next in rotation' : ''}`}
                onClick={() => {
                  if (selected) return
                  pick(c, today)
                  haptic('select')
                }}
                className={cn(
                  'press relative rounded-chip px-1 py-1 text-large font-bold',
                  'transition-[transform,color] duration-200 ease-out',
                  selected ? 'text-fg' : 'text-fg-faint',
                )}
              >
                {CATEGORY_LABEL[c]}
                {suggested ? (
                  <span
                    aria-hidden
                    className="absolute -right-1.5 top-2 size-1.5 rounded-full bg-accent"
                  />
                ) : null}
              </button>
            )
          })}
        </div>

        <p className="mt-2 min-h-[1.125rem] text-footnote text-fg-muted" aria-live="polite">
          <StatusLine
            rotation={rotation}
            category={category}
            done={done}
            total={list.length}
            entries={entries}
            today={today}
          />
        </p>

        {list.length > 0 ? (
          <div
            className="mt-4 flex gap-[3px]"
            role="progressbar"
            aria-label={`${CATEGORY_LABEL[category]} progress`}
            aria-valuemin={0}
            aria-valuemax={list.length}
            aria-valuenow={done}
          >
            {list.map((exercise) => (
              <span key={exercise.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-fg/10">
                <span
                  className="block h-full origin-left rounded-full bg-accent transition-transform duration-500 ease-out"
                  style={{ transform: `scaleX(${logged.has(exercise.id) ? 1 : 0})` }}
                />
              </span>
            ))}
          </div>
        ) : null}
      </header>

      {list.length > 0 ? (
        <motion.ul
          // Re-keyed per workout so switching plays one quick, quiet entrance.
          key={category}
          className="mt-3 pb-8"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
        >
          {list.map((exercise, i) => (
            <li key={exercise.id}>
              {i > 0 ? <div aria-hidden className="ml-[4.25rem] mr-5 h-px bg-line" /> : null}
              <ExerciseRow
                exercise={exercise}
                stats={index.get(exercise.id) ?? EMPTY_STATS}
                todayEntry={logged.get(exercise.id) ?? null}
                today={today}
                onOpen={() => setTarget({ exerciseId: exercise.id })}
              />
            </li>
          ))}
        </motion.ul>
      ) : (
        <div className="px-5 pt-16 text-center">
          <p className="text-title3 font-semibold text-fg">No exercises in {CATEGORY_LABEL[category]}</p>
          <p className="mx-auto mt-2 max-w-[17rem] text-subhead text-fg-subtle">
            Add the lifts you want to track for this workout.
          </p>
          <Button
            variant="secondary"
            className="mt-6"
            onClick={() => navigate(paths.exercises, { replace: true })}
          >
            Manage exercises
          </Button>
        </div>
      )}

      {entries.length === 0 && list.length > 0 ? (
        <p className="mx-auto max-w-[19rem] px-5 pb-10 text-center text-footnote text-fg-subtle">
          Log only your best working set. Topset keeps the targets, the records and the
          rotation.
        </p>
      ) : null}

      <LogSheet target={target} onClose={() => setTarget(null)} />
    </div>
  )
}

function StatusLine({
  rotation,
  category,
  done,
  total,
  entries,
  today,
}: {
  rotation: Rotation
  category: Category
  done: number
  total: number
  entries: readonly Entry[]
  today: string
}) {
  if (total === 0) return null

  if (category === rotation.suggested) {
    if (rotation.status === 'fresh') return <>Your rotation starts here</>
    if (rotation.status === 'in_progress') {
      return (
        <>
          In progress <Dot /> <span className="tabular-nums">{done} of {total}</span> logged
        </>
      )
    }
    if (rotation.status === 'complete') {
      return (
        <>
          Complete <Dot /> {CATEGORY_LABEL[rotation.upNext]} is next
        </>
      )
    }
    return (
      <>
        Next in rotation
        {rotation.last ? (
          <>
            {' '}
            <Dot /> {CATEGORY_LABEL[rotation.last.category]} was{' '}
            {formatRelativeDay(rotation.last.date, today)}
          </>
        ) : null}
      </>
    )
  }

  if (done > 0) {
    return (
      <>
        <span className="tabular-nums">{done} of {total}</span> logged today
      </>
    )
  }

  let lastDate: string | null = null
  for (const entry of entries) {
    if (entry.category === category && (!lastDate || entry.date > lastDate)) lastDate = entry.date
  }
  return (
    <>
      {lastDate ? `Last trained ${formatRelativeDay(lastDate, today)}` : 'Not trained yet'} <Dot />{' '}
      {CATEGORY_LABEL[rotation.suggested]} is next in rotation
    </>
  )
}

function Dot() {
  return (
    <span aria-hidden className="text-fg-faint">
      ·
    </span>
  )
}

function ExerciseRow({
  exercise,
  stats,
  todayEntry,
  today,
  onOpen,
}: {
  exercise: Exercise
  stats: ExerciseStats
  todayEntry: Entry | null
  today: string
  onOpen: () => void
}) {
  const mode = exercise.weightMode
  const isDone = todayEntry != null

  // "Previous" always means the session before today's.
  const todayIndex = todayEntry ? stats.series.findIndex((a) => a.entry.id === todayEntry.id) : -1
  const todayAnnotated = todayIndex >= 0 ? stats.series[todayIndex] : undefined
  const previous = isDone
    ? (stats.series[todayIndex - 1]?.entry ?? null)
    : (stats.latest?.entry ?? null)

  const copy = describeSuggestion(suggest(previous, exercise), exercise)

  let secondary: string
  let accent = false
  if (todayEntry) {
    const label = todayAnnotated ? recordLabel(todayAnnotated.flags) : null
    accent = label != null
    secondary = label ?? comparisonShort(compare(previous, todayEntry))
  } else if (previous) {
    secondary = `${formatSet(previous.weight, previous.reps, mode)} · ${formatRelativeDay(previous.date, today)}`
  } else {
    secondary = 'No history yet'
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={
        todayEntry
          ? `${exercise.name}. Logged today: ${formatSet(todayEntry.weight, todayEntry.reps, mode)}. ${secondary}. Tap to change.`
          : `${exercise.name}. ${previous ? `Last session: ${secondary}` : secondary}. ${copy.label}: ${copy.value}. Tap to log.`
      }
      className="press flex min-h-[4.5rem] w-full items-center gap-4 px-5 py-3 text-left transition-[transform,background-color] duration-150 ease-out active:bg-fg/[0.03]"
    >
      <StatusMark done={isDone} />

      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-body font-semibold leading-snug text-fg">
          {exercise.name}
        </span>
        <span
          className={cn(
            'mt-0.5 block truncate text-footnote tabular-nums',
            accent ? 'font-medium text-accent' : 'text-fg-subtle',
          )}
        >
          {secondary}
        </span>
      </span>

      <span className="shrink-0 text-right">
        <span
          className={cn(
            'block text-title3 font-semibold tabular-nums',
            isDone || previous ? 'text-fg' : 'text-fg-faint',
          )}
        >
          {todayEntry ? formatSetShort(todayEntry.weight, todayEntry.reps, mode) : copy.short}
        </span>
        <span className="mt-px block text-caption font-medium text-fg-subtle">
          {todayEntry ? 'Today' : copy.hint}
        </span>
      </span>
    </button>
  )
}

/** An open ring that fills with the accent once the exercise is logged. */
function StatusMark({ done }: { done: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors duration-200',
        done ? 'border-accent' : 'border-line-strong',
      )}
    >
      {done ? (
        <motion.span
          className="absolute inset-[-1.5px] flex items-center justify-center rounded-full bg-accent text-on-accent"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={smooth.transition}
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none">
            <motion.path
              d="M5.5 12.5l4.2 4.2 8.8-9.4"
              stroke="currentColor"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.25, ease: EASE_OUT, delay: 0.08 }}
            />
          </svg>
        </motion.span>
      ) : null}
    </span>
  )
}
