import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  [
    'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold',
    'press transition-[transform,background-color,color,opacity] duration-150 ease-out',
    'disabled:pointer-events-none disabled:opacity-40',
  ],
  {
    variants: {
      variant: {
        primary: 'bg-accent text-on-accent',
        secondary: 'bg-raised text-fg hover:bg-raised-hi',
        quiet: 'bg-fg/[0.06] text-fg hover:bg-fg/10',
        ghost: 'text-fg-muted hover:text-fg',
        danger: 'bg-danger-soft text-danger',
      },
      size: {
        lg: 'h-[3.75rem] rounded-card px-6 text-body',
        md: 'h-12 rounded-control px-5 text-subhead',
        sm: 'h-9 rounded-chip px-3.5 text-footnote',
      },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export function Button({ className, variant, size, block, asChild, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...props}
    />
  )
}

/** A square, 44pt-minimum icon button. Always needs a label for assistive tech. */
export function IconButton({
  className,
  label,
  children,
  ...props
}: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        'press inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted',
        'transition-[transform,background-color,color] duration-150 ease-out hover:text-fg',
        'disabled:pointer-events-none disabled:opacity-40',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
