import { ChartNoAxesColumnIncreasing, Dumbbell, ListChecks } from 'lucide-react'
import type { ComponentType, SVGProps } from 'react'
import { haptic } from '@/lib/haptics'
import { navigate, paths, type Tab } from '@/lib/router'
import { cn } from '@/lib/utils'

const TABS: {
  tab: Tab
  label: string
  path: string
  icon: ComponentType<SVGProps<SVGSVGElement> & { strokeWidth?: number }>
}[] = [
  { tab: 'train', label: 'Train', path: paths.train, icon: Dumbbell },
  { tab: 'progress', label: 'Progress', path: paths.progress, icon: ChartNoAxesColumnIncreasing },
  { tab: 'exercises', label: 'Exercises', path: paths.exercises, icon: ListChecks },
]

export function TabBar({ active }: { active: Tab }) {
  return (
    <nav
      aria-label="Main"
      className="relative z-10 shrink-0 border-t border-line bg-bg pb-safe"
    >
      <ul className="mx-auto flex h-[3.25rem] max-w-[30rem] items-stretch px-2">
        {TABS.map(({ tab, label, path, icon: Icon }) => {
          const selected = tab === active
          return (
            <li key={tab} className="flex-1">
              <a
                href={path}
                aria-current={selected ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault()
                  if (!selected) haptic('select')
                  navigate(path, { replace: true })
                }}
                className={cn(
                  'press flex h-full flex-col items-center justify-center gap-[3px] rounded-control outline-offset-[-2px]',
                  'transition-[transform,color] duration-150 ease-out',
                  selected ? 'text-fg' : 'text-fg-faint hover:text-fg-subtle',
                )}
              >
                <Icon aria-hidden className="size-[1.375rem]" strokeWidth={selected ? 2.3 : 2} />
                <span className="text-[0.625rem] font-semibold leading-none tracking-[0.01em]">
                  {label}
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
