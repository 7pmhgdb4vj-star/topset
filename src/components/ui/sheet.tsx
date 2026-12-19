import { VisuallyHidden } from 'radix-ui'
import type { ReactNode } from 'react'
import { Drawer } from 'vaul'
import { cn } from '@/lib/utils'

/**
 * Bottom sheet — the app's one modal surface. Drag down, tap outside or press Escape to
 * dismiss. The page behind scales back slightly, as a native page sheet does.
 */
export function Sheet({
  open,
  onOpenChange,
  onClosed,
  dismissible = true,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Fires after the close animation, when it is safe to drop the sheet's content. */
  onClosed?: () => void
  dismissible?: boolean
  children: ReactNode
}) {
  return (
    <Drawer.Root
      open={open}
      onOpenChange={onOpenChange}
      onAnimationEnd={(isOpen) => {
        if (!isOpen) onClosed?.()
      }}
      dismissible={dismissible}
      shouldScaleBackground
      setBackgroundColorOnScale={false}
    >
      {children}
    </Drawer.Root>
  )
}

export function SheetContent({
  title,
  description,
  hideTitle = false,
  className,
  children,
}: {
  /** Every sheet is a dialog and needs a name, even when it is not shown. */
  title: string
  description?: string
  hideTitle?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <Drawer.Portal>
      <Drawer.Overlay className="fixed inset-0 z-40 bg-black/60" />
      <Drawer.Content
        className={cn(
          'fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[calc(var(--app-h)-env(safe-area-inset-top)-0.75rem)] w-full max-w-[30rem] flex-col',
          'rounded-t-sheet bg-surface outline-none',
          className,
        )}
      >
        <div aria-hidden className="mx-auto mt-2.5 h-[5px] w-9 shrink-0 rounded-full bg-fg/20" />
        {hideTitle ? (
          <VisuallyHidden.Root>
            <Drawer.Title>{title}</Drawer.Title>
          </VisuallyHidden.Root>
        ) : (
          <Drawer.Title className="px-5 pt-4 text-title3 font-semibold text-fg">{title}</Drawer.Title>
        )}
        <VisuallyHidden.Root>
          <Drawer.Description>{description ?? title}</Drawer.Description>
        </VisuallyHidden.Root>
        {children}
      </Drawer.Content>
    </Drawer.Portal>
  )
}

export const SheetClose = Drawer.Close
