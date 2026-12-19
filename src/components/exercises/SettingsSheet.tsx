import { Download, Share, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field, Group, SectionLabel } from '@/components/ui/list'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { type BackupData, buildBackup, parseBackup, saveBackupFile } from '@/lib/backup'
import { formatShortDay, toDateKey } from '@/lib/date'
import { formatNumber, parseNumber, plural } from '@/lib/format'
import { haptic, hapticsSupported } from '@/lib/haptics'
import { isIOS, isStandalone, promptInstall, useCanPromptInstall } from '@/lib/install'
import { groupSessions } from '@/lib/rotation'
import { useStore } from '@/store/useStore'

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <SheetContent title="Settings" description="Haptics, bodyweight, backup and install.">
        <SettingsBody />
      </SheetContent>
    </Sheet>
  )
}

function SettingsBody() {
  const settings = useStore((s) => s.settings)
  const updateSettings = useStore((s) => s.updateSettings)
  const replaceAll = useStore((s) => s.replaceAll)
  const canPrompt = useCanPromptInstall()

  const fileInput = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ data: BackupData; exportedAt: string | null } | null>(null)
  const [bodyweightText, setBodyweightText] = useState(
    settings.bodyweight != null ? formatNumber(settings.bodyweight) : '',
  )

  const exportBackup = async () => {
    const { exercises, entries } = useStore.getState()
    try {
      const outcome = await saveBackupFile(buildBackup({ exercises, entries, settings }))
      if (outcome === 'cancelled') return
      updateSettings({ lastBackupAt: Date.now() })
      haptic('success')
      toast(outcome === 'shared' ? 'Backup ready to save' : 'Backup downloaded')
    } catch {
      toast.error('Could not create the backup')
    }
  }

  const readFile = async (file: File | undefined) => {
    if (!file) return
    const result = parseBackup(await file.text())
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    setPending({ data: result.data, exportedAt: result.exportedAt })
  }

  const commitBodyweight = () => {
    const parsed = parseNumber(bodyweightText)
    const next = parsed != null && parsed > 0 && parsed < 400 ? parsed : null
    if (next !== settings.bodyweight) updateSettings({ bodyweight: next })
    setBodyweightText(next != null ? formatNumber(next) : '')
  }

  const standalone = isStandalone()
  const pendingSessions = pending ? groupSessions(pending.data.entries).length : 0

  return (
    <div className="no-scrollbar scroll-fade min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-sheet pt-4">
      <Group>
        <Field
          label="Haptic feedback"
          hint={
            hapticsSupported
              ? 'A light tap when you step, log or set a record.'
              : 'Not available in this browser.'
          }
        >
          <Switch
            aria-label="Haptic feedback"
            checked={settings.haptics}
            onCheckedChange={(checked) => {
              updateSettings({ haptics: checked })
              if (checked) haptic('select')
            }}
          />
        </Field>
        <Field label="Bodyweight" hint="Only used for estimates on bodyweight lifts.">
          <span className="flex items-center gap-2">
            <input
              data-vaul-no-drag
              aria-label="Bodyweight in kilograms"
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              value={bodyweightText}
              onChange={(event) => {
                if (/^\d{0,3}([.,]\d?)?$/.test(event.target.value)) setBodyweightText(event.target.value)
              }}
              onBlur={commitBodyweight}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
              }}
              placeholder="–"
              className="h-10 w-20 rounded-chip bg-fg/[0.07] px-3 text-right text-body font-semibold tabular-nums text-fg caret-accent outline-offset-0 placeholder:text-fg-faint"
            />
            <span className="text-subhead text-fg-subtle">kg</span>
          </span>
        </Field>
      </Group>

      <SectionLabel className="mt-7">Backup</SectionLabel>
      <Group className="mt-2">
        <Field
          label="Save a backup"
          hint={
            settings.lastBackupAt
              ? `Last exported ${formatShortDay(toDateKey(new Date(settings.lastBackupAt)))}`
              : 'A JSON file with your exercises and every session.'
          }
        >
          <Button variant="quiet" size="sm" onClick={exportBackup}>
            <Download aria-hidden className="size-4" strokeWidth={2.25} />
            Export
          </Button>
        </Field>
        <Field label="Restore a backup" hint="Replaces everything on this device.">
          <Button variant="quiet" size="sm" onClick={() => fileInput.current?.click()}>
            <Upload aria-hidden className="size-4" strokeWidth={2.25} />
            Import
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(event) => {
              void readFile(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </Field>
      </Group>

      {!standalone ? (
        <>
          <SectionLabel className="mt-7">Install</SectionLabel>
          <Group className="mt-2">
            {canPrompt ? (
              <Field label="Install Topset" hint="Opens full screen and works offline.">
                <Button variant="quiet" size="sm" onClick={() => void promptInstall()}>
                  Install
                </Button>
              </Field>
            ) : (
              <div className="px-4 py-3.5 text-subhead text-fg-muted">
                {isIOS() ? (
                  <>
                    In Safari, tap{' '}
                    <Share
                      aria-label="Share"
                      className="inline size-[1.05rem] -translate-y-0.5 text-fg"
                      strokeWidth={2}
                    />{' '}
                    then <span className="font-medium text-fg">Add to Home Screen</span>. Topset
                    then opens full screen, works offline and keeps its data safely on the device.
                  </>
                ) : (
                  <>
                    Use your browser's <span className="font-medium text-fg">Install</span> or{' '}
                    <span className="font-medium text-fg">Add to Home Screen</span> option to run
                    Topset full screen and offline.
                  </>
                )}
              </div>
            )}
          </Group>
        </>
      ) : null}

      <p className="mt-7 px-1 text-footnote text-fg-subtle">
        Topset {__APP_VERSION__}. Everything is stored on this device only — no account, no
        server. Export a backup now and then.
      </p>

      <ConfirmDialog
        open={pending != null}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
        title="Replace everything with this backup?"
        description={
          pending ? (
            <>
              The backup
              {pending.exportedAt
                ? ` from ${formatShortDay(toDateKey(new Date(pending.exportedAt)))}`
                : ''}{' '}
              holds {plural(pending.data.exercises.length, 'exercise')} and{' '}
              {plural(pendingSessions, 'session')}. It replaces what is on this device now.
            </>
          ) : (
            ''
          )
        }
        confirmLabel="Replace with backup"
        onConfirm={() => {
          if (!pending) return
          const { data } = pending
          setBodyweightText(data.settings.bodyweight != null ? formatNumber(data.settings.bodyweight) : '')
          replaceAll(data).then(
            () => {
              haptic('success')
              toast('Backup restored')
            },
            () => toast.error('Could not restore the backup'),
          )
        }}
      />
    </div>
  )
}
