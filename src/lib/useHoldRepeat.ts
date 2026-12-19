import { type PointerEvent, useCallback, useEffect, useRef } from 'react'

const HOLD_DELAY = 380
const START_INTERVAL = 120
const FAST_INTERVAL = 55
const ACCELERATE_AFTER = 6

/**
 * Tap for one step, press and hold to keep stepping (faster after a moment).
 * The single step runs on `click`, so keyboards and screen readers work untouched;
 * holding only adds repeats on top and swallows the click that follows.
 */
export function useHoldRepeat(action: () => void, disabled: boolean) {
  const actionRef = useRef(action)
  const disabledRef = useRef(disabled)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const repeated = useRef(false)

  useEffect(() => {
    actionRef.current = action
    disabledRef.current = disabled
  })

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }, [])

  useEffect(() => stop, [stop])

  // Reaching a limit mid-hold ends the repeat.
  useEffect(() => {
    if (disabled) stop()
  }, [disabled, stop])

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || disabledRef.current) return
      repeated.current = false
      stop()
      let count = 0
      const tick = () => {
        if (disabledRef.current) return stop()
        repeated.current = true
        actionRef.current()
        count++
        timer.current = setTimeout(tick, count > ACCELERATE_AFTER ? FAST_INTERVAL : START_INTERVAL)
      }
      timer.current = setTimeout(tick, HOLD_DELAY)
    },
    [stop],
  )

  const onClick = useCallback(() => {
    if (repeated.current) {
      repeated.current = false
      return
    }
    if (!disabledRef.current) actionRef.current()
  }, [])

  return {
    onPointerDown,
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick,
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
  }
}
