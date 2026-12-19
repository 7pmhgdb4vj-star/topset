/**
 * Haptics, where the device offers them.
 *
 * - Android / Chromium: the Vibration API.
 * - iOS 18+: Safari has no Vibration API, but toggling a native switch control plays the
 *   system "tick". A hidden <input type="checkbox" switch> gives us that tick on demand.
 * - Everything else: silently does nothing.
 *
 * Feedback is opt-out (Settings) and never essential — it only confirms what the eye sees.
 */

export type Haptic = 'tick' | 'select' | 'success' | 'record'

let enabled = true

export function setHapticsEnabled(value: boolean): void {
  enabled = value
}

const VIBRATION: Record<Haptic, number | number[]> = {
  tick: 6,
  select: 10,
  success: [12, 60, 16],
  record: [14, 70, 14, 70, 30],
}

/** Number of system ticks to play on iOS, and their spacing in ms. */
const IOS_TICKS: Record<Haptic, { count: number; gap: number }> = {
  tick: { count: 1, gap: 0 },
  select: { count: 1, gap: 0 },
  success: { count: 2, gap: 110 },
  record: { count: 3, gap: 110 },
}

const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'

const isIOS =
  typeof navigator !== 'undefined' &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) ||
    // iPadOS reports itself as a Mac with a touch screen.
    (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1))

export const hapticsSupported = canVibrate || isIOS

let switchLabel: HTMLLabelElement | null = null

function iosTick(): void {
  if (!switchLabel) {
    const label = document.createElement('label')
    label.setAttribute('aria-hidden', 'true')
    label.style.display = 'none'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.tabIndex = -1
    label.appendChild(input)
    document.body.appendChild(label)
    switchLabel = label
  }
  switchLabel.click()
}

export function haptic(kind: Haptic = 'tick'): void {
  if (!enabled) return
  try {
    if (canVibrate) {
      navigator.vibrate(VIBRATION[kind])
      return
    }
    if (isIOS) {
      const { count, gap } = IOS_TICKS[kind]
      iosTick()
      for (let i = 1; i < count; i++) setTimeout(iosTick, i * gap)
    }
  } catch {
    // Haptics are a nicety; never let them break an interaction.
  }
}
