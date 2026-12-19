import { ChevronDown, ChevronRight, GripVertical, Plus, Settings2 } from 'lucide-react'
import { Reorder, useDragControls } from 'motion/react'
import { type KeyboardEvent, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { type EditorTarget, ExerciseEditor } from '@/components/exercises/ExerciseEditor'
import { SettingsSheet } from '@/components/exercises/SettingsSheet'
import { Button, IconButton } from '@/components/ui/button'
import { formatNumber, plural, WEIGHT_MODE_LABEL } from '@/lib/format'
import { haptic } from '@/lib/haptics'
import { smooth } from '@/lib/motion'
import { exercisesIn } from '@/lib/rotation'
import { CATEGORIES, CATEGORY_LABEL, type Category, type Exercise } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/useStore'

export function ExercisesScreen() {
  const exercises = useStore((s) => s.exercises)
  const entries = useStore((s) => s.entries)
  const restoreExercise = useStore((s) => s.restoreExercise)
  const [editor, setEditor] = useState<EditorTarget | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [showArchived, setShowArchived] = useState(false)

  const archived = useMemo(
    () =>
      exercises
        .filter((e) => e.archivedAt != null)
        .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0)),
    [exercises],
  )
  const sessionCount = useMemo(() => {
    const counts = new Map<string, number>()
    for (const entry of entries) counts.set(entry.exerciseId, (counts.get(entry.exerciseId) ?? 0) + 1)
    return counts
  }, [entries])

  return (
    <div className="h-full overflow-y-auto overscroll-contain">
      <header className="flex items-end justify-between px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)]">
        <h1 className="text-large font-bold text-fg">Exercises</h1>
        <IconButton
          label="Settings"
          onClick={() => setSettingsOpen(true)}
          className="-mr-2 bg-fg/[0.06] text-fg"
        >
          <Settings2 aria-hidden className="size-5" strokeWidth={2} />
        </IconButton>
      </header>

      <div className="px-5 pb-10">
        {CATEGORIES.map((category) => (
          <CategorySection
            key={category}
            category={category}
            items={exercisesIn(exercises, category)}
            onEdit={(exercise) => setEditor({ exercise })}
            onAdd={() => setEditor({ category })}
          />
        ))}

        {archived.length > 0 ? (
          <section className="mt-8">
            <button
              type="button"
              aria-expanded={showArchived}
              onClick={() => setShowArchived((v) => !v)}
              className="flex h-11 w-full items-center justify-between rounded-control px-1 text-left"
            >
              <span className="text-title3 font-semibold text-fg-muted">
                Archived
                <span className="ml-2 text-subhead font-normal tabular-nums text-fg-subtle">
                  {archived.length}
                </span>
              </span>
              <ChevronDown
                aria-hidden
                className={cn(
                  'size-5 text-fg-subtle transition-transform duration-200 ease-out',
                  showArchived && 'rotate-180',
                )}
                strokeWidth={2}
              />
            </button>
            {showArchived ? (
              <ul className="mt-1 animate-fade rounded-card bg-fg/[0.045] [&>*+*]:border-t [&>*+*]:border-line">
                {archived.map((exercise) => (
                  <li key={exercise.id} className="flex min-h-[4rem] items-center gap-2 py-2 pl-4 pr-2.5">
                    <button
                      type="button"
                      onClick={() => setEditor({ exercise })}
                      className="min-w-0 flex-1 rounded-chip text-left"
                    >
                      <span className="block truncate text-subhead font-semibold text-fg-muted">
                        {exercise.name}
                      </span>
                      <span className="block text-footnote text-fg-subtle">
                        {CATEGORY_LABEL[exercise.category]} ·{' '}
                        {plural(sessionCount.get(exercise.id) ?? 0, 'session')} kept
                      </span>
                    </button>
                    <Button
                      variant="quiet"
                      size="sm"
                      onClick={() => {
                        restoreExercise(exercise.id)
                        haptic('select')
                        toast(`${exercise.name} restored`)
                      }}
                    >
                      Restore
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        <p className="mt-8 px-1 text-footnote text-fg-subtle">
          Drag the handle to reorder. Archiving removes an exercise from your workouts and keeps
          its history.
        </p>
      </div>

      <ExerciseEditor target={editor} onClose={() => setEditor(null)} />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}

function CategorySection({
  category,
  items,
  onEdit,
  onAdd,
}: {
  category: Category
  items: Exercise[]
  onEdit: (exercise: Exercise) => void
  onAdd: () => void
}) {
  const reorder = useStore((s) => s.reorderExercises)
  const ids = items.map((e) => e.id)

  const move = (id: string, direction: 1 | -1) => {
    const from = ids.indexOf(id)
    const to = from + direction
    if (from < 0 || to < 0 || to >= ids.length) return
    const next = [...ids]
    next.splice(to, 0, next.splice(from, 1)[0]!)
    reorder(category, next)
    haptic('tick')
  }

  return (
    <section className="mt-7">
      <h2 className="px-1 text-title3 font-semibold text-fg">
        {CATEGORY_LABEL[category]}
        <span className="ml-2 text-subhead font-normal tabular-nums text-fg-subtle">
          {items.length}
        </span>
      </h2>
      <div className="mt-2.5 rounded-card bg-fg/[0.045]">
        <Reorder.Group
          as="ul"
          axis="y"
          values={ids}
          onReorder={(next: string[]) => {
            reorder(category, next)
            haptic('tick')
          }}
        >
          {items.map((exercise, i) => (
            <ExerciseItem
              key={exercise.id}
              exercise={exercise}
              position={i + 1}
              total={items.length}
              onEdit={() => onEdit(exercise)}
              onMove={(direction) => move(exercise.id, direction)}
            />
          ))}
        </Reorder.Group>
        <button
          type="button"
          onClick={onAdd}
          className={cn(
            'flex h-[3.25rem] w-full items-center gap-3 rounded-b-card pl-3 pr-4 text-left text-subhead font-medium text-fg-muted',
            'outline-offset-[-2px] transition-colors active:bg-fg/[0.04]',
            items.length > 0 ? 'border-t border-line' : 'rounded-t-card',
          )}
        >
          <span className="flex size-8 items-center justify-center">
            <Plus aria-hidden className="size-5" strokeWidth={2.25} />
          </span>
          Add to {CATEGORY_LABEL[category]}
        </button>
      </div>
    </section>
  )
}

function ExerciseItem({
  exercise,
  position,
  total,
  onEdit,
  onMove,
}: {
  exercise: Exercise
  position: number
  total: number
  onEdit: () => void
  onMove: (direction: 1 | -1) => void
}) {
  const controls = useDragControls()
  const [dragging, setDragging] = useState(false)

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      onMove(-1)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      onMove(1)
    }
  }

  return (
    <Reorder.Item
      as="li"
      value={exercise.id}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => {
        setDragging(true)
        haptic('select')
      }}
      onDragEnd={() => setDragging(false)}
      transition={smooth.transition}
      className={cn(
        'relative flex min-h-[4rem] items-center',
        'before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-line first:before:hidden',
        dragging && 'z-10 rounded-control bg-raised-hi shadow-[0_14px_36px_rgb(0_0_0/0.5)] before:hidden',
      )}
    >
      <button
        type="button"
        aria-label={`Reorder ${exercise.name}. Position ${position} of ${total}. Drag, or use the up and down arrow keys.`}
        onPointerDown={(event) => controls.start(event)}
        onKeyDown={onKeyDown}
        className="flex h-16 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-control text-fg-faint outline-offset-[-4px] active:cursor-grabbing"
      >
        <GripVertical aria-hidden className="size-5" strokeWidth={2} />
      </button>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${exercise.name}`}
        className="flex min-w-0 flex-1 items-center gap-2 self-stretch rounded-control py-2.5 pr-3 text-left outline-offset-[-2px]"
      >
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 block text-subhead font-semibold leading-snug text-fg">
            {exercise.name}
          </span>
          <span className="mt-0.5 block truncate text-footnote tabular-nums text-fg-subtle">
            {WEIGHT_MODE_LABEL[exercise.weightMode]} · {exercise.repMin}–{exercise.repMax} reps ·{' '}
            {formatNumber(exercise.increment)} kg steps
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-faint" strokeWidth={2.25} />
      </button>
    </Reorder.Item>
  )
}
