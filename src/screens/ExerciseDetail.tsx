import { ChevronLeft } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { type ChartPoint, LineChart } from '@/components/progress/LineChart'
import { Group, SectionLabel } from '@/components/ui/list'
import { Segmented } from '@/components/ui/segmented'
import { recordLabel } from '@/lib/copy'
import { formatDay, formatShortDay } from '@/lib/date'
import {
  formatLoad,
  formatNumber,
  formatPercent,
  formatSet,
  formatSigned,
  plural,
  strengthUnit,
  WEIGHT_MODE_LABEL,
} from '@/lib/format'
import { EASE_OUT } from '@/lib/motion'
import { goBack, paths } from '@/lib/router'
import { EMPTY_STATS, type ExerciseStats } from '@/lib/stats'
import { CATEGORY_LABEL, type Entry, type Exercise, type WeightMode } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStatsIndex, useToday } from '@/store/useStore'

type Metric = 'e1rm' | 'weight' | 'reps'

const REP_RECORDS_SHOWN = 5

export function ExerciseDetail({
  exercise,
  onEdit,
}: {
  exercise: Exercise
  onEdit: (entry: Entry) => void
}) {
  const index = useStatsIndex()
  const today = useToday()
  const stats = index.get(exercise.id) ?? EMPTY_STATS
  const mode = exercise.weightMode
  const hasEstimate = stats.latest?.e1rm != null

  const [chosen, setChosen] = useState<Metric>('e1rm')
  const metric: Metric = chosen === 'e1rm' && !hasEstimate ? 'weight' : chosen
  const [active, setActive] = useState<number | null>(null)
  const [allReps, setAllReps] = useState(false)

  const points: ChartPoint[] = useMemo(
    () =>
      stats.series.map((a) => ({
        id: a.entry.id,
        date: a.entry.date,
        value: metric === 'e1rm' ? (a.e1rm ?? 0) : metric === 'weight' ? a.entry.weight : a.entry.reps,
      })),
    [stats.series, metric],
  )

  const metricOptions = useMemo(
    () => [
      ...(hasEstimate ? [{ value: 'e1rm' as const, label: 'Est. 1RM' }] : []),
      { value: 'weight' as const, label: 'Weight' },
      { value: 'reps' as const, label: 'Reps' },
    ],
    [hasEstimate],
  )

  const shown = active != null ? stats.series[active] : stats.latest
  const first = stats.first
  const heroValue = shown ? (points[active ?? points.length - 1]?.value ?? 0) : 0

  const unit =
    metric === 'reps'
      ? 'reps'
      : metric === 'weight'
        ? mode === 'per_side'
          ? 'kg/side'
          : mode === 'bodyweight'
            ? 'kg added'
            : 'kg'
        : strengthUnit(mode)

  const heroLabel =
    metric === 'e1rm'
      ? `Estimated 1RM${exercise.machine ? ' · this machine' : ''}`
      : metric === 'weight'
        ? 'Top set weight'
        : 'Top set reps'

  const history = useMemo(() => [...stats.series].reverse(), [stats.series])
  const repRecords = allReps ? stats.repRecords : stats.repRecords.slice(0, REP_RECORDS_SHOWN)

  return (
    <motion.div
      className="h-full overflow-y-auto overscroll-contain"
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.26, ease: EASE_OUT }}
    >
      <div className="sticky top-0 z-10 bg-bg px-2 pt-safe">
        <a
          href={paths.progress}
          onClick={(event) => {
            event.preventDefault()
            goBack(paths.progress)
          }}
          className="press -ml-0.5 inline-flex h-11 items-center gap-0.5 rounded-control pl-1 pr-3 text-body text-fg-muted transition-[transform,color] duration-150 ease-out hover:text-fg"
        >
          <ChevronLeft aria-hidden className="size-6" strokeWidth={2} />
          Progress
        </a>
      </div>

      <div className="px-5 pb-12">
        <h1 className="mt-1 text-title1 font-bold text-balance text-fg">{exercise.name}</h1>
        <p className="mt-1.5 text-footnote text-fg-subtle">
          {CATEGORY_LABEL[exercise.category]} · {WEIGHT_MODE_LABEL[mode].toLowerCase()} ·{' '}
          {exercise.repMin}–{exercise.repMax} reps · {formatNumber(exercise.increment)} kg steps
          {exercise.archivedAt != null ? ' · archived' : ''}
        </p>

        {stats.count === 0 ? (
          <div className="pt-[14vh] text-center">
            <h2 className="text-title3 font-semibold text-fg">No sessions yet</h2>
            <p className="mx-auto mt-2 max-w-[17rem] text-subhead text-fg-subtle">
              Log a top set for this exercise and its trend, records and history will appear here.
            </p>
          </div>
        ) : (
          <>
            <section className="mt-7" aria-live="polite">
              <p className="text-footnote font-medium text-fg-subtle">{heroLabel}</p>
              <p className="mt-1 flex items-baseline gap-2 text-fg">
                <span className="text-display font-semibold tabular-nums">
                  {formatNumber(heroValue, 1)}
                </span>
                <span className="text-title3 font-medium text-fg-subtle">{unit}</span>
              </p>
              <p className="mt-2 min-h-[1.25rem] text-subhead tabular-nums text-fg-muted">
                {active != null && shown ? (
                  <>
                    {formatDay(shown.entry.date, today)}
                    <span className="text-fg-faint"> · </span>
                    {formatSet(shown.entry.weight, shown.entry.reps, mode)}
                  </>
                ) : (
                  <Trend metric={metric} stats={stats} mode={mode} today={today} />
                )}
              </p>
            </section>

            {stats.count > 1 ? (
              <div className="mt-5">
                <LineChart
                  points={points}
                  label={`${heroLabel} over time`}
                  today={today}
                  active={active}
                  onActiveChange={setActive}
                />
              </div>
            ) : (
              <div className="mt-5 flex h-28 items-center justify-center rounded-card border border-dashed border-line-strong px-6 text-center text-footnote text-fg-subtle">
                One session logged{first ? ` on ${formatShortDay(first.entry.date, today)}` : ''}.
                The trend line starts with your second.
              </div>
            )}

            <Segmented
              className="mt-4"
              size="sm"
              label="Chart metric"
              options={metricOptions}
              value={metric}
              onChange={(next) => {
                setActive(null)
                setChosen(next)
              }}
            />

            {metric === 'e1rm' ? (
              <p className="mt-3 text-footnote text-fg-subtle">
                Epley estimate from your top set
                {mode === 'bodyweight' ? ', bodyweight included' : ''}.
                {exercise.machine
                  ? ' On a machine it tracks your progress on that machine — it is not a barbell equivalent.'
                  : ''}
              </p>
            ) : null}

            <section className="mt-9">
              <SectionLabel>Personal records</SectionLabel>
              <Group className="mt-2">
                {stats.heaviest ? (
                  <RecordRow
                    label="Heaviest weight"
                    value={formatSet(stats.heaviest.entry.weight, stats.heaviest.entry.reps, mode)}
                    date={formatShortDay(stats.heaviest.entry.date, today)}
                  />
                ) : null}
                {stats.bestE1rm?.e1rm != null ? (
                  <RecordRow
                    label="Best estimated 1RM"
                    value={`${formatNumber(stats.bestE1rm.e1rm, 1)} ${strengthUnit(mode)}`}
                    date={`${formatSet(stats.bestE1rm.entry.weight, stats.bestE1rm.entry.reps, mode)} · ${formatShortDay(stats.bestE1rm.entry.date, today)}`}
                  />
                ) : null}
              </Group>
            </section>

            <section className="mt-7">
              <SectionLabel>Best reps at each weight</SectionLabel>
              <Group className="mt-2">
                {repRecords.map((record) => (
                  <div
                    key={record.weight}
                    className="flex min-h-[3rem] items-center justify-between gap-3 px-4 py-2"
                  >
                    <span className="text-subhead tabular-nums text-fg">
                      {formatLoad(record.weight, mode)}
                    </span>
                    <span className="flex items-baseline gap-3 tabular-nums">
                      <span className="text-footnote text-fg-subtle">
                        {formatShortDay(record.date, today)}
                      </span>
                      <span className="min-w-[3.75rem] text-right text-subhead font-semibold text-fg">
                        {plural(record.reps, 'rep')}
                      </span>
                    </span>
                  </div>
                ))}
                {stats.repRecords.length > REP_RECORDS_SHOWN ? (
                  <button
                    type="button"
                    onClick={() => setAllReps((v) => !v)}
                    aria-expanded={allReps}
                    className="flex min-h-[3rem] w-full items-center px-4 text-left text-subhead font-medium text-fg-muted outline-offset-[-2px] transition-colors active:bg-fg/[0.04]"
                  >
                    {allReps
                      ? 'Show fewer'
                      : `Show all ${stats.repRecords.length} weights`}
                  </button>
                ) : null}
              </Group>
            </section>

            <section className="mt-7">
              <SectionLabel>History · {plural(stats.count, 'session')}</SectionLabel>
              <Group className="mt-2">
                {history.map((item, i) => {
                  const previous = history[i + 1]?.entry ?? null
                  const label = recordLabel(item.flags)
                  const details = [
                    item.entry.rir != null
                      ? `${item.entry.rir === 3 ? '3+' : item.entry.rir} in reserve`
                      : null,
                    item.entry.sets != null ? plural(item.entry.sets, 'set') : null,
                  ].filter(Boolean)
                  return (
                    <button
                      key={item.entry.id}
                      type="button"
                      onClick={() => onEdit(item.entry)}
                      aria-label={`${formatDay(item.entry.date, today)}: ${formatSet(item.entry.weight, item.entry.reps, mode)}${label ? `, ${label}` : ''}. Tap to edit.`}
                      className="flex min-h-[3.5rem] w-full items-center justify-between gap-3 px-4 py-2 text-left outline-offset-[-2px] transition-colors active:bg-fg/[0.04]"
                    >
                      <span className="min-w-0">
                        <span className="block text-subhead text-fg">
                          {formatDay(item.entry.date, today)}
                        </span>
                        {details.length > 0 ? (
                          <span className="block text-footnote text-fg-subtle">
                            {details.join(' · ')}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-subhead font-semibold tabular-nums text-fg">
                          {formatSet(item.entry.weight, item.entry.reps, mode)}
                        </span>
                        <span
                          className={cn(
                            'block text-caption font-medium tabular-nums',
                            label ? 'text-accent' : 'text-fg-subtle',
                          )}
                        >
                          {label ?? change(previous, item.entry)}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </Group>
              <p className="mt-3 px-1 text-footnote text-fg-subtle">
                Tap an entry to edit or delete it.
              </p>
            </section>
          </>
        )}
      </div>
    </motion.div>
  )
}

/** The one-line summary under the hero number when nothing is being scrubbed. */
function Trend({
  metric,
  stats,
  mode,
  today,
}: {
  metric: Metric
  stats: ExerciseStats
  mode: WeightMode
  today: string
}) {
  const { latest, first } = stats
  if (!latest || !first) return null
  if (stats.count < 2) return <>Baseline set {formatShortDay(first.entry.date, today)}</>
  const since = `since ${formatShortDay(first.entry.date, today)}`
  if (metric === 'e1rm' && stats.improvement != null) {
    return (
      <>
        <span className={cn('font-semibold', stats.improvement > 0 ? 'text-accent' : 'text-fg')}>
          {formatPercent(stats.improvement)}
        </span>{' '}
        {since}
      </>
    )
  }
  if (metric === 'weight') {
    const delta = latest.entry.weight - first.entry.weight
    return (
      <>
        <span className={cn('font-semibold', delta > 0 ? 'text-accent' : 'text-fg')}>
          {formatSigned(delta, 2)} kg
        </span>{' '}
        {since}
      </>
    )
  }
  return <>at {formatLoad(latest.entry.weight, mode)}</>
}

function change(previous: Entry | null, entry: Entry): string {
  if (!previous) return 'Baseline'
  const dw = entry.weight - previous.weight
  if (Math.abs(dw) > 0.005) return `${formatSigned(dw, 2)} kg`
  const dr = entry.reps - previous.reps
  if (dr !== 0) return `${formatSigned(dr, 0)} ${Math.abs(dr) === 1 ? 'rep' : 'reps'}`
  return 'Same'
}

function RecordRow({ label, value, date }: { label: string; value: string; date: string }) {
  return (
    <div className="flex min-h-[3.75rem] items-center justify-between gap-3 px-4 py-2.5">
      <span className="text-subhead text-fg-muted">{label}</span>
      <span className="text-right">
        <span className="block text-subhead font-semibold tabular-nums text-fg">{value}</span>
        <span className="block text-caption tabular-nums text-fg-subtle">{date}</span>
      </span>
    </div>
  )
}
