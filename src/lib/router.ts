import { useSyncExternalStore } from 'react'

/**
 * A tiny hash router. Three tabs and one detail view do not need a routing library,
 * and hash URLs work from any static host and inside an installed PWA.
 *
 *   #/train
 *   #/progress            #/progress/sessions        #/progress/exercise/<id>
 *   #/exercises
 */

export type Tab = 'train' | 'progress' | 'exercises'

export type Route =
  | { tab: 'train' }
  | { tab: 'progress'; view: 'exercises' | 'sessions'; exerciseId: string | null }
  | { tab: 'exercises' }

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (parts[0] === 'progress') {
    if (parts[1] === 'exercise' && parts[2]) {
      return { tab: 'progress', view: 'exercises', exerciseId: decodeURIComponent(parts[2]) }
    }
    return {
      tab: 'progress',
      view: parts[1] === 'sessions' ? 'sessions' : 'exercises',
      exerciseId: null,
    }
  }
  if (parts[0] === 'exercises') return { tab: 'exercises' }
  return { tab: 'train' }
}

export const paths = {
  train: '#/train',
  progress: '#/progress',
  sessions: '#/progress/sessions',
  exercise: (id: string) => `#/progress/exercise/${encodeURIComponent(id)}`,
  exercises: '#/exercises',
} as const

function subscribe(callback: () => void): () => void {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

function getHash(): string {
  return window.location.hash
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash)
  return parseRoute(hash)
}

/** How many in-app pushes sit on the history stack — so "back" never leaves the app by accident. */
let depth = 0
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    depth = Math.max(0, depth - 1)
  })
}

export function navigate(path: string, options: { replace?: boolean } = {}): void {
  if (window.location.hash === path) return
  if (options.replace) {
    const url = `${window.location.pathname}${window.location.search}${path}`
    window.history.replaceState(null, '', url)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    depth++
    window.location.hash = path
  }
}

/** Goes back when the previous page is ours, otherwise lands on a sensible parent. */
export function goBack(fallback: string): void {
  if (depth > 0) window.history.back()
  else navigate(fallback, { replace: true })
}
