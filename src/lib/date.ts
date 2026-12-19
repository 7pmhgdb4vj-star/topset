const LOCALE = 'en-GB'

/** Local calendar day as YYYY-MM-DD. Sessions belong to the day you trained, not to UTC. */
export function toDateKey(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return toDateKey(fromDateKey(value)) === value
}

/** Whole days from `a` to `b` (positive when b is later). DST-safe. */
export function daysBetween(a: string, b: string): number {
  const da = fromDateKey(a)
  const db = fromDateKey(b)
  const utcA = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())
  const utcB = Date.UTC(db.getFullYear(), db.getMonth(), db.getDate())
  return Math.round((utcB - utcA) / 86_400_000)
}

/** "Sat 19 Dec", with the year appended once it is no longer the current one. */
export function formatDay(key: string, today: string = toDateKey()): string {
  const d = fromDateKey(key)
  const sameYear = key.slice(0, 4) === today.slice(0, 4)
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
    .format(d)
    .replace(',', '')
}

/** "19 Dec" / "19 Dec 2025" — compact, for dense rows and chart axes. */
export function formatShortDay(key: string, today: string = toDateKey()): string {
  const d = fromDateKey(key)
  const sameYear = key.slice(0, 4) === today.slice(0, 4)
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(d)
}

/** "Saturday 19 December" */
export function formatLongDay(key: string): string {
  return new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })
    .format(fromDateKey(key))
    .replace(',', '')
}

/** "today", "yesterday", "3 days ago", "2 weeks ago", then a plain date. */
export function formatRelativeDay(key: string, today: string = toDateKey()): string {
  const days = daysBetween(key, today)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 14) return `${days} days ago`
  if (days < 56) return `${Math.floor(days / 7)} weeks ago`
  return formatShortDay(key, today)
}
