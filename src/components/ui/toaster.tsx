import type { CSSProperties } from 'react'
import { Toaster as Sonner } from 'sonner'

/** Brief confirmations and undo. Sits under the status bar, clear of the thumb zone. */
export function Toaster() {
  return (
    <Sonner
      theme="dark"
      position="top-center"
      duration={3200}
      visibleToasts={2}
      offset={{ top: 'calc(env(safe-area-inset-top) + 0.75rem)' }}
      mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 0.75rem)', left: 12, right: 12 }}
      toastOptions={{
        style: {
          '--normal-bg': 'var(--color-raised-hi)',
          '--normal-text': 'var(--color-fg)',
          '--normal-border': 'var(--color-line)',
          '--border-radius': '1rem',
          fontFamily: 'var(--font-sans)',
          fontSize: 'var(--text-subhead)',
          fontWeight: 500,
          padding: '0.875rem 1rem',
          boxShadow: '0 12px 32px rgb(0 0 0 / 0.45)',
        } as CSSProperties,
        actionButtonStyle: {
          background: 'transparent',
          color: 'var(--color-accent)',
          fontWeight: 600,
          fontSize: 'var(--text-subhead)',
          height: '2rem',
          padding: '0 0.25rem 0 0.75rem',
        },
      }}
    />
  )
}
