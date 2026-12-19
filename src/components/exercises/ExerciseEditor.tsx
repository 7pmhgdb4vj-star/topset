import { useState } from 'react'
import { toast } from 'sonner'
import { MiniStepper } from '@/components/tracker/Stepper'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field, Group } from '@/components/ui/list'
import { Segmented } from '@/components/ui/segmented'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { formatNumber, parseNumber, plural } from '@/lib/format'
import { haptic } from '@/lib/haptics'
import { DEFAULT_INCREMENT } from '@/lib/seed'
import { CATEGORIES, CATEGORY_LABEL, type Category, type Exercise, type WeightMode } from '@/lib/types'
import { type ExerciseInput, useStore } from '@/store/useStore'

/** Either an existing exercise to edit, or the workout a new one should be added to. */
export type EditorTarget = { exercise: Exercise } | { category: Category }

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))

const MODE_OPTIONS: { value: WeightMode; label: string }[] = [
  { value: 'total', label: 'Total' },
  { value: 'per_side', label: 'Per side' },
  { value: 'bodyweight', label: 'Bodyweight +' },
]

const MODE_HINT: Record<WeightMode, string> = {
  total: 'The number is the whole load — a weight stack or a loaded bar.',
  per_side: 'The number is what is on each side — iso-lateral machines, dumbbells.',
  bodyweight: 'The number is weight added to your bodyweight. Zero is fine.',
}

/** The steps gyms actually have. Anything else can be typed. */
const INCREMENTS = [0.25, 0.5, 1, 1.25, 2, 2.5, 5, 10]

export function ExerciseEditor({
  target,
  onClose,
}: {
  target: EditorTarget | null
  onClose: () => void
}) {
  const [shown, setShown] = useState<EditorTarget | null>(target)
  if (target && target !== shown) setShown(target)
  const editing = shown && 'exercise' in shown ? shown.exercise : null

  return (
    <Sheet
      open={target != null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      onClosed={() => setShown(null)}
    >
      <SheetContent
        title={editing ? 'Edit exercise' : 'New exercise'}
        description="Name, workout, how the weight is counted, the increment and the rep range."
      >
        {shown ? (
          <EditorForm
            key={editing?.id ?? `new:${'category' in shown ? shown.category : ''}`}
            target={shown}
            onDone={onClose}
          />
        ) : (
          <div className="h-40" />
        )}
      </SheetContent>
    </Sheet>
  )
}

function EditorForm({ target, onDone }: { target: EditorTarget; onDone: () => void }) {
  const existing = 'exercise' in target ? target.exercise : null
  const addExercise = useStore((s) => s.addExercise)
  const updateExercise = useStore((s) => s.updateExercise)
  const archiveExercise = useStore((s) => s.archiveExercise)
  const restoreExercise = useStore((s) => s.restoreExercise)
  const deleteExercise = useStore((s) => s.deleteExercise)
  const bodyweight = useStore((s) => s.settings.bodyweight)
  const updateSettings = useStore((s) => s.updateSettings)
  const sessions = useStore((s) =>
    existing ? s.entries.reduce((n, e) => n + (e.exerciseId === existing.id ? 1 : 0), 0) : 0,
  )

  const [form, setForm] = useState<ExerciseInput>(() =>
    existing
      ? {
          name: existing.name,
          category: existing.category,
          weightMode: existing.weightMode,
          increment: existing.increment,
          repMin: existing.repMin,
          repMax: existing.repMax,
          machine: existing.machine,
        }
      : {
          name: '',
          category: 'category' in target ? target.category : 'push',
          weightMode: 'total',
          increment: DEFAULT_INCREMENT,
          repMin: 8,
          repMax: 12,
          machine: true,
        },
  )
  const [bodyweightText, setBodyweightText] = useState(bodyweight != null ? formatNumber(bodyweight) : '')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const set = <K extends keyof ExerciseInput>(key: K, value: ExerciseInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const name = form.name.trim()
  const canSave = name.length > 0

  const stepIncrement = (direction: 1 | -1) => {
    // Step through the common plates; a custom value snaps to its nearest neighbour first.
    const sorted = INCREMENTS
    const at = sorted.findIndex((v) => v >= form.increment - 0.001)
    const exact = at >= 0 && Math.abs(sorted[at]! - form.increment) < 0.001
    const from = at < 0 ? sorted.length : at
    const next = direction > 0 ? (exact ? from + 1 : from) : from - 1
    const value = sorted[Math.min(sorted.length - 1, Math.max(0, next))]
    if (value != null) set('increment', value)
  }

  const save = () => {
    if (!canSave) return
    if (form.weightMode === 'bodyweight') {
      const parsed = parseNumber(bodyweightText)
      const next = parsed != null && parsed > 0 && parsed < 400 ? parsed : null
      if (next !== bodyweight) updateSettings({ bodyweight: next })
    }
    if (existing) updateExercise(existing.id, form)
    else addExercise(form)
    haptic('success')
    onDone()
  }

  return (
    <>
      <div className="no-scrollbar scroll-fade min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2 pt-4">
        <label className="block">
          <span className="sr-only">Name</span>
          <input
            data-vaul-no-drag
            type="text"
            value={form.name}
            onChange={(event) => set('name', event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
            placeholder="Exercise name"
            maxLength={80}
            autoCapitalize="words"
            autoComplete="off"
            enterKeyHint="done"
            className="h-14 w-full rounded-card bg-fg/[0.045] px-4 text-body font-semibold text-fg caret-accent outline-offset-0 placeholder:font-normal placeholder:text-fg-faint"
          />
        </label>

        <Group className="mt-4">
          <Field label="Workout" stacked>
            <Segmented
              label="Workout"
              options={CATEGORY_OPTIONS}
              value={form.category}
              onChange={(value) => set('category', value)}
            />
          </Field>
          <Field label="Weight is counted" hint={MODE_HINT[form.weightMode]} stacked>
            <Segmented
              label="How the weight is counted"
              options={MODE_OPTIONS}
              value={form.weightMode}
              onChange={(value) => set('weightMode', value)}
            />
          </Field>
          {form.weightMode === 'bodyweight' ? (
            <Field label="Your bodyweight" hint="Only used to estimate strength on bodyweight lifts.">
              <span className="flex items-center gap-2">
                <input
                  data-vaul-no-drag
                  aria-label="Your bodyweight in kilograms"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  value={bodyweightText}
                  onChange={(event) => {
                    if (/^\d{0,3}([.,]\d?)?$/.test(event.target.value)) {
                      setBodyweightText(event.target.value)
                    }
                  }}
                  placeholder="–"
                  className="h-10 w-20 rounded-chip bg-fg/[0.07] px-3 text-right text-body font-semibold tabular-nums text-fg caret-accent outline-offset-0 placeholder:text-fg-faint"
                />
                <span className="text-subhead text-fg-subtle">kg</span>
              </span>
            </Field>
          ) : null}
        </Group>

        <Group className="mt-4">
          <Field label="Increment" hint="One step on this equipment.">
            <MiniStepper
              label="Increment"
              value={form.increment}
              display={`${formatNumber(form.increment)} kg`}
              canDecrease={form.increment > INCREMENTS[0]!}
              canIncrease={form.increment < INCREMENTS[INCREMENTS.length - 1]!}
              onStep={stepIncrement}
            />
          </Field>
          <Field label="Rep range, from">
            <MiniStepper
              label="Lowest reps in the range"
              value={form.repMin}
              canDecrease={form.repMin > 1}
              canIncrease={form.repMin < 29}
              onStep={(direction) =>
                setForm((current) => {
                  const repMin = current.repMin + direction
                  return { ...current, repMin, repMax: Math.max(current.repMax, repMin + 1) }
                })
              }
            />
          </Field>
          <Field label="Rep range, to" hint="Reach this, then add weight.">
            <MiniStepper
              label="Highest reps in the range"
              value={form.repMax}
              canDecrease={form.repMax > 2}
              canIncrease={form.repMax < 30}
              onStep={(direction) =>
                setForm((current) => {
                  const repMax = current.repMax + direction
                  return { ...current, repMax, repMin: Math.min(current.repMin, repMax - 1) }
                })
              }
            />
          </Field>
        </Group>

        <Group className="mt-4">
          <Field
            label="Machine or cable"
            hint="Its estimated 1RM is shown as an index for this machine only."
          >
            <Switch
              aria-label="Machine or cable"
              checked={form.machine}
              onCheckedChange={(checked) => {
                set('machine', checked)
                haptic('select')
              }}
            />
          </Field>
        </Group>

        {existing ? (
          <div className="mt-4 flex gap-2">
            {existing.archivedAt == null ? (
              <Button
                variant="quiet"
                className="flex-1"
                onClick={() => {
                  archiveExercise(existing.id)
                  onDone()
                  toast(`${existing.name} archived`, {
                    description: 'Its history is kept.',
                    action: { label: 'Undo', onClick: () => restoreExercise(existing.id) },
                  })
                }}
              >
                Archive
              </Button>
            ) : (
              <Button
                variant="quiet"
                className="flex-1"
                onClick={() => {
                  restoreExercise(existing.id)
                  onDone()
                  toast(`${existing.name} restored`)
                }}
              >
                Restore
              </Button>
            )}
            <Button variant="danger" className="flex-1" onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
          </div>
        ) : null}
      </div>

      <div className="shrink-0 px-5 pb-sheet pt-3">
        <Button size="lg" block disabled={!canSave} onClick={save} data-vaul-no-drag>
          {existing ? 'Save' : 'Add exercise'}
        </Button>
      </div>

      {existing ? (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={`Delete ${existing.name}?`}
          description={
            sessions > 0
              ? `This also deletes its ${plural(sessions, 'logged session')} and cannot be undone. Archive it instead to keep the history.`
              : 'This cannot be undone.'
          }
          confirmLabel={sessions > 0 ? 'Delete exercise and history' : 'Delete exercise'}
          onConfirm={() => {
            deleteExercise(existing.id)
            onDone()
          }}
        />
      ) : null}
    </>
  )
}
