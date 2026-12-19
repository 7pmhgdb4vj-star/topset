import { spring } from 'motion'
import type { Transition } from 'motion/react'

/**
 * Motion tokens. Springs are described the Apple way — a perceived duration and a
 * bounce — and shared between Motion (JS) and CSS (as a generated linear() curve),
 * so a spring feels the same wherever it runs.
 */

function springToken(duration: number, bounce: number) {
  return {
    /** For Motion components. */
    transition: { type: 'spring', visualDuration: duration, bounce } satisfies Transition,
    /** For CSS: "<duration>ms linear(…)". */
    css: spring(duration, bounce).toString(),
  }
}

/** Presses, toggles, small things that should feel instant. */
export const snappy = springToken(0.22, 0.2)
/** Sliding thumbs, list reflow, things that move across the screen. */
export const smooth = springToken(0.32, 0.12)
/** Rare, earned moments only — the record celebration. */
export const lively = springToken(0.45, 0.38)

/** The number roll in the tracker: quick, with a touch of overshoot so each tap lands. */
const roll = spring(0.32, 0.22).toString()
const [rollDuration, ...rollEasing] = roll.split(' ')
export const numberTiming = {
  transform: { duration: Number.parseFloat(rollDuration ?? '400'), easing: rollEasing.join(' ') },
  spin: { duration: Number.parseFloat(rollDuration ?? '400'), easing: rollEasing.join(' ') },
  opacity: { duration: 200, easing: 'ease-out' },
} as const

export const EASE_OUT = [0.23, 1, 0.32, 1] as const
export const EASE_DRAWER = [0.32, 0.72, 0, 1] as const
