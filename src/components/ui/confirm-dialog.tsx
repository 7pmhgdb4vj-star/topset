import { AlertDialog } from 'radix-ui'
import type { ReactNode } from 'react'
import { Button } from './button'

/**
 * Confirmation for the few genuinely destructive actions. Anchored to the bottom so both
 * choices sit under the thumb; the safe choice is the one that takes no effort to reach.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  destructive = true,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  confirmLabel: string
  onConfirm: () => void
  destructive?: boolean
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-overlay fixed inset-0 z-[60] bg-black/70" />
        <AlertDialog.Content className="dialog-card fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-[70] mx-auto max-w-[28.5rem] rounded-sheet bg-raised p-5 outline-none">
          <AlertDialog.Title className="text-title3 font-semibold text-fg">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-1.5 text-subhead text-fg-muted">
            {description}
          </AlertDialog.Description>
          <div className="mt-5 flex flex-col gap-2">
            <AlertDialog.Action asChild>
              <Button
                variant={destructive ? 'danger' : 'primary'}
                size="lg"
                block
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </AlertDialog.Action>
            <AlertDialog.Cancel asChild>
              <Button variant="quiet" size="lg" block>
                Cancel
              </Button>
            </AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
