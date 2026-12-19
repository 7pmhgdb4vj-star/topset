import { Switch as SwitchPrimitive } from 'radix-ui'
import type { ComponentProps } from 'react'
import { snappy } from '@/lib/motion'
import { cn } from '@/lib/utils'

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'group relative h-[31px] w-[51px] shrink-0 rounded-full bg-fg/[0.16] transition-colors duration-200',
        'data-[state=checked]:bg-accent',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className="block size-[27px] translate-x-[2px] rounded-full bg-fg shadow-[0_2px_6px_rgb(0_0_0/0.35)] data-[state=checked]:translate-x-[22px]"
        style={{ transition: `transform ${snappy.css}` }}
      />
    </SwitchPrimitive.Root>
  )
}
