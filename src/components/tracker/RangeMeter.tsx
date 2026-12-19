import { cn } from '@/lib/utils'

/**
 * The rep range as a row of ticks — double progression made visible.
 * Fill the range rep by rep; when the last tick lights up, the weight is ready to move.
 */
export function RangeMeter({
  reps,
  min,
  max,
  className,
}: {
  reps: number
  min: number
  max: number
  className?: string
}) {
  const count = max - min + 1
  const complete = reps >= max
  // Very wide ranges would turn into confetti; show them as one continuous bar instead.
  const continuous = count > 10

  return (
    <div
      className={cn('flex items-center justify-center gap-2.5', className)}
      role="img"
      aria-label={`Target ${min} to ${max} reps. ${
        reps < min
          ? `${min - reps} below the range.`
          : complete
            ? 'Top of the range reached.'
            : `${max - reps} to go.`
      }`}
    >
      <span className="w-5 text-right text-caption font-medium tabular-nums text-fg-subtle">
        {min}
      </span>
      {continuous ? (
        <span className="h-[3px] w-28 overflow-hidden rounded-full bg-fg/[0.12]">
          <span
            className={cn(
              'block h-full origin-left rounded-full transition-[transform,background-color] duration-200 ease-out',
              complete ? 'bg-accent' : 'bg-fg/70',
            )}
            style={{
              transform: `scaleX(${Math.min(1, Math.max(0, (reps - min + 1) / count))})`,
            }}
          />
        </span>
      ) : (
        <span className="flex items-center gap-[3px]">
          {Array.from({ length: count }, (_, i) => {
            const filled = reps >= min + i
            return (
              <span
                key={i}
                className={cn(
                  'h-[3px] w-4 rounded-full transition-colors duration-200 ease-out',
                  filled ? (complete ? 'bg-accent' : 'bg-fg/70') : 'bg-fg/[0.12]',
                )}
              />
            )
          })}
        </span>
      )}
      <span className="w-5 text-caption font-medium tabular-nums text-fg-subtle">{max}</span>
    </div>
  )
}
