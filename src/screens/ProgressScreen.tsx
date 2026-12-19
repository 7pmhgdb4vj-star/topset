import { ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Sparkline } from '@/components/progress/Sparkline'
import { type LogTarget, LogSheet } from '@/components/tracker/LogSheet'
import { Button } from '@/components/ui/button'
import { Group, SectionLabel } from '@/components/ui/list'
import { Segmented } from '@/components/ui/segmented'
import { recordLabel } from '@/lib/copy'
import { formatDay, formatRelativeDay, formatShortDay } from '@/lib/date'
import {
  formatNumber,
  formatPercent,
  formatSet,
  formatSetShort,
  plural,
  strengthUnit,
} from '@/lib/format'
import { groupSessions } from '@/lib/rotation'
import { navigate, paths, type Route } from '@/lib/router'
import type { Annotated, ExerciseStats, StatsIndex } from '@/lib/stats'
import { CATEGORIES, CATEGORY_LABEL, type Entry, type Exercise } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStatsIndex, useStore, useToday } from '@/store/useStore'
import { ExerciseDetail } from './ExerciseDetail'

const VIEWS = [
  { value: 'exercises', label: 'Exercises' },
  { value: 'sessions', label: 'Sessions' },
] as const

export function ProgressScreen({ route }: { route: Extract<Route, { tab: 'progress' }> }) {
  const exercises = useStore((s) => s.exercises)
  const entries = useStore((s) => s.entries)
  const index = useStatsIndex()
  const today = useToday()
  const [target, setTarget] = useState<LogTarget | null>(null)

  const detail = route.exerciseId
    ? (exercises.find((e) => e.id === route.exerciseId) ?? null)
    : null

  return (
    <>
      {detail ? (
        <ExerciseDetail
          key={detail.id}
          exercise={detail}
          onEdit={(entry) => setTarget({ exerciseId: entry.exerciseId, entryId: entry.id })}
        />
      ) : (
        <div className="h-full overflow-y-auto overscroll-contain">
          <header className="px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
            <h1 className="text-large font-bold text-fg">Progress</h1>
          </header>

          {entries.length === 0 ? (
            <EmptyProgress />
          ) : (
            <>
              <div className="mt-4 px-5">
                <Segmented
                  label="View"
                  options={VIEWS}
                  value={route.view}
                  onChange={(view) =>
                    navigate(view === 'sessions' ? paths.sessions : paths.progress, {
                      replace: true,
                    })
                  }
                />
              </div>
              <div key={route.view} className="animate-fade px-5 pb-10">
                {route.view === 'sessions' ? (
                  <SessionsView
                    entries={entries}
                    exercises={exercises}
                    index={index}
                    today={today}
                    onEdit={(entry) =>
                      setTarget({ exerciseId: entry.exerciseId, entryId: entry.id })
                    }
                  />
                ) : (
                  <ExercisesView exercises={exercises} entries={entries} index={index} today={today} />
                )}
              </div>
            </>
          )}
        </div>
      )}
      <LogSheet target={target} onClose={() => setTarget(null)} />
    </>
  )
}

function EmptyProgress() {
  return (
    <div className="flex flex-col items-center px-8 pt-[18vh] text-center">
      {/* The app's mark, drawn as an outline: three sets, the top one waiting to be filled. */}
      <div aria-hidden className="flex w-16 flex-col gap-2">
        <span className="h-2.5 w-16 rounded-full border border-dashed border-fg-faint" />
        <span className="h-2.5 w-12 rounded-full bg-fg/[0.14]" />
        <span className="h-2.5 w-8 rounded-full bg-fg/[0.08]" />
      </div>
      <h2 className="mt-8 text-title2 font-semibold text-balance text-fg">
        Progress starts with one set
      </h2>
      <p className="mt-2 max-w-[18rem] text-subhead text-fg-subtle">
        Log a top set and this is where your trend, your records and every session will live.
      </p>
      <Button
        variant="secondary"
        className="mt-7"
        onClick={() => navigate(paths.train, { replace: true })}
      >
        Go to Train
      </Button>
    </div>
  )
}

function ExercisesView({
  exercises,
  entries,
  index,
  today,
}: {
  exercises: readonly Exercise[]
  entries: readonly Entry[]
  index: StatsIndex
  today: string
}) {
  const summary = useMemo(() => {
    const byId = new Map(exercises.map((e) => [e.id, e]))
    let records = 0
    const improvements: number[] = []
    const recent: { exercise: Exercise; item: Annotated }[] = []
    for (const [id, stats] of index) {
      const exercise = byId.get(id)
      if (!exercise || stats.count === 0) continue
      records += stats.recordCount
      if (stats.improvement != null) improvements.push(stats.improvement)
      for (const item of stats.series) if (item.isRecord) recent.push({ exercise, item })
    }
    recent.sort((a, b) =>
      a.item.entry.date === b.item.entry.date
        ? b.item.entry.loggedAt - a.item.entry.loggedAt
        : a.item.entry.date < b.item.entry.date
          ? 1
          : -1,
    )
    return {
      sessions: groupSessions(entries).length,
      records,
      average:
        improvements.length > 0
          ? improvements.reduce((sum, v) => sum + v, 0) / improvements.length
          : null,
      recent: recent.slice(0, 3),
    }
  }, [exercises, entries, index])

  const tracked = (category: (typeof CATEGORIES)[number]) =>
    exercises
      .filter((e) => e.category === category && (index.get(e.id)?.count ?? 0) > 0)
      .sort((a, b) => Number(a.archivedAt != null) - Number(b.archivedAt != null) || a.order - b.order)

  const untracked = exercises.filter(
    (e) => e.archivedAt == null && (index.get(e.id)?.count ?? 0) === 0,
  ).length

  return (
    <>
      <dl className="mt-6 grid grid-cols-3 divide-x divide-line">
        <Stat label="Sessions" value={String(summary.sessions)} />
        <Stat label="Records" value={String(summary.records)} />
        <Stat
          label="Avg. strength"
          value={summary.average != null ? formatPercent(summary.average) : '–'}
          positive={summary.average != null && summary.average > 0}
        />
      </dl>

      {summary.recent.length > 0 ? (
        <section className="mt-8">
          <SectionLabel>Latest records</SectionLabel>
          <Group className="mt-2">
            {summary.recent.map(({ exercise, item }) => (
              <a
                key={item.entry.id}
                href={paths.exercise(exercise.id)}
                onClick={(event) => {
                  event.preventDefault()
                  navigate(paths.exercise(exercise.id))
                }}
                className="flex min-h-[3.75rem] items-center gap-3 px-4 py-2.5 outline-offset-[-2px] transition-colors active:bg-fg/[0.04]"
              >
                <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-subhead font-semibold text-fg">
                    {exercise.name}
                  </span>
                  <span className="block truncate text-footnote tabular-nums text-fg-subtle">
                    {recordLabel(item.flags)} ·{' '}
                    {formatSet(item.entry.weight, item.entry.reps, exercise.weightMode)}
                  </span>
                </span>
                <span className="shrink-0 text-footnote tabular-nums text-fg-subtle">
                  {formatShortDay(item.entry.date, today)}
                </span>
              </a>
            ))}
          </Group>
        </section>
      ) : null}

      {CATEGORIES.map((category) => {
        const list = tracked(category)
        if (list.length === 0) return null
        return (
          <section key={category} className="mt-8">
            <div className="flex items-baseline justify-between">
              <SectionLabel>{CATEGORY_LABEL[category]}</SectionLabel>
              <span aria-hidden className="pr-1 text-caption text-fg-faint">
                Est. 1RM
              </span>
            </div>
            <Group className="mt-2">
              {list.map((exercise) => (
                <ExerciseProgressRow
                  key={exercise.id}
                  exercise={exercise}
                  stats={index.get(exercise.id)!}
                  today={today}
                />
              ))}
            </Group>
          </section>
        )
      })}

      {untracked > 0 ? (
        <p className="mt-6 px-1 text-footnote text-fg-subtle">
          {plural(untracked, 'exercise')} {untracked === 1 ? 'has' : 'have'} no sessions yet and will
          appear here once logged.
        </p>
      ) : null}
    </>
  )
}

function Stat({ label, value, positive }: { label: string; value: string; positive?: boolean }) {
  return (
    <div className="px-3 first:pl-1">
      <dd className={cn('text-title1 font-semibold tabular-nums', positive ? 'text-accent' : 'text-fg')}>
        {value}
      </dd>
      <dt className="mt-1 text-caption font-medium text-fg-subtle">{label}</dt>
    </div>
  )
}

function ExerciseProgressRow({
  exercise,
  stats,
  today,
}: {
  exercise: Exercise
  stats: ExerciseStats
  today: string
}) {
  const latest = stats.latest
  const hasEstimate = latest?.e1rm != null
  // Trend of estimated strength where there is one, otherwise of the load itself.
  const values = stats.series.map((a) => (hasEstimate ? (a.e1rm ?? 0) : a.entry.weight)).slice(-16)
  const headline = hasEstimate ? latest!.e1rm! : (latest?.entry.weight ?? 0)

  return (
    <a
      href={paths.exercise(exercise.id)}
      onClick={(event) => {
        event.preventDefault()
        navigate(paths.exercise(exercise.id))
      }}
      aria-label={`${exercise.name}. ${plural(stats.count, 'session')}. ${
        hasEstimate ? 'Estimated one rep max' : 'Top set'
      } ${formatNumber(headline, 1)} ${strengthUnit(exercise.weightMode)}.`}
      className="flex min-h-[4.5rem] items-center gap-3 py-3 pl-4 pr-2.5 outline-offset-[-2px] transition-colors active:bg-fg/[0.04]"
    >
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-subhead font-semibold leading-snug text-fg">
          {exercise.name}
        </span>
        <span className="mt-0.5 block truncate text-footnote text-fg-subtle">
          {exercise.archivedAt != null ? 'Archived · ' : ''}
          {plural(stats.count, 'session')}
          {latest ? ` · ${formatRelativeDay(latest.entry.date, today)}` : ''}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className="text-subhead font-semibold tabular-nums text-fg">
          {hasEstimate || !latest
            ? formatNumber(headline, 1)
            : formatSetShort(latest.entry.weight, latest.entry.reps, exercise.weightMode)}
          <span className="ml-1 text-caption font-medium text-fg-subtle">
            {hasEstimate ? strengthUnit(exercise.weightMode) : 'top set'}
          </span>
        </span>
        <span className="mt-0.5 flex items-center gap-1.5">
          <Sparkline values={values} width={44} height={16} />
          <span
            className={cn(
              'text-caption font-medium tabular-nums',
              stats.improvement != null && stats.improvement > 0 ? 'text-accent' : 'text-fg-subtle',
            )}
          >
            {stats.improvement != null ? formatPercent(stats.improvement) : 'Baseline'}
          </span>
        </span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-faint" strokeWidth={2.25} />
    </a>
  )
}

function SessionsView({
  entries,
  exercises,
  index,
  today,
  onEdit,
}: {
  entries: readonly Entry[]
  exercises: readonly Exercise[]
  index: StatsIndex
  today: string
  onEdit: (entry: Entry) => void
}) {
  const sessions = useMemo(() => groupSessions(entries), [entries])
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises])
  const annotated = useMemo(() => {
    const map = new Map<string, Annotated>()
    for (const stats of index.values()) for (const a of stats.series) map.set(a.entry.id, a)
    return map
  }, [index])

  return (
    <>
      {sessions.map((session) => (
        <section key={session.key} className="mt-7 first:mt-6">
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-subhead font-semibold text-fg">
              {CATEGORY_LABEL[session.category]}
              <span className="ml-2 font-normal text-fg-subtle">{formatDay(session.date, today)}</span>
            </h2>
            <span className="text-footnote tabular-nums text-fg-subtle">
              {plural(session.entries.length, 'exercise')}
            </span>
          </div>
          <Group className="mt-2">
            {session.entries.map((entry) => {
              const exercise = byId.get(entry.exerciseId)
              if (!exercise) return null
              const label = recordLabel(annotated.get(entry.id)?.flags ?? { weight: false, reps: false, e1rm: false })
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onEdit(entry)}
                  aria-label={`${exercise.name}: ${formatSet(entry.weight, entry.reps, exercise.weightMode)}${label ? `, ${label}` : ''}. Tap to edit.`}
                  className="flex min-h-[3.25rem] w-full items-center gap-3 px-4 py-2 text-left outline-offset-[-2px] transition-colors active:bg-fg/[0.04]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-subhead text-fg">{exercise.name}</span>
                    {label ? (
                      <span className="block text-caption font-medium text-accent">{label}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-subhead font-semibold tabular-nums text-fg">
                    {formatSet(entry.weight, entry.reps, exercise.weightMode)}
                  </span>
                </button>
              )
            })}
          </Group>
        </section>
      ))}
      <p className="mt-6 px-1 text-footnote text-fg-subtle">Tap any entry to edit or delete it.</p>
    </>
  )
}
