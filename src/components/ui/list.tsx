import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A grouped list: one tonal surface, rows separated by inset hairlines. */
export function Group({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-card bg-fg/[0.045] [&>*+*]:border-t [&>*+*]:border-line',
        className,
      )}
      {...props}
    />
  )
}

/** A labelled form row inside a Group: label on the left, control on the right. */
export function Field({
  label,
  hint,
  children,
  className,
  stacked = false,
}: {
  label: ReactNode
  hint?: ReactNode
  children: ReactNode
  className?: string
  /** Put the control under the label when it needs the full width. */
  stacked?: boolean
}) {
  return (
    <div
      className={cn(
        'px-4 py-3',
        stacked ? 'flex flex-col gap-2.5' : 'flex min-h-[3.5rem] items-center justify-between gap-4',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="text-subhead font-medium text-fg">{label}</div>
        {hint ? <div className="mt-0.5 text-footnote text-fg-subtle">{hint}</div> : null}
      </div>
      <div className={stacked ? '' : 'shrink-0'}>{children}</div>
    </div>
  )
}

export function SectionLabel({ className, ...props }: ComponentProps<'h2'>) {
  return (
    <h2
      className={cn('px-1 text-footnote font-medium text-fg-subtle', className)}
      {...props}
    />
  )
}
