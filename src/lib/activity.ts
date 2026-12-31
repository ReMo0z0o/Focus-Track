/** Live activity shown to friends: focusing, paused, or not in a session. */

export type LiveState = 'focus' | 'pause'

export interface Live {
  state: LiveState
  /** When this stretch of focus, or this pause, began. */
  since: string
}

export interface ActivityRow {
  state: string
  since: string
  seen_at: string
}

export const BEAT_MS = 60_000
/** Browsers wake a hidden tab about once a minute, so one or two late beats are normal. */
export const STALE_MS = 3.5 * 60_000

/** What a row means now: nothing once the beats stopped (closed tab, computer asleep). */
export function liveFrom(row: ActivityRow | null | undefined, now: number): Live | null {
  if (!row || (row.state !== 'focus' && row.state !== 'pause')) return null
  const seen = new Date(row.seen_at).getTime()
  if (!Number.isFinite(seen) || now - seen > STALE_MS) return null
  return { state: row.state, since: row.since }
}

/** "Focusing for 25 min" */
export function liveLabel(live: Live, now: number): string {
  const minutes = Math.max(0, Math.floor((now - new Date(live.since).getTime()) / 60_000))
  const verb = live.state === 'focus' ? 'Focusing' : 'Paused'
  if (minutes < 1) return live.state === 'focus' ? 'Just started focusing' : 'Just paused'
  if (minutes < 60) return `${verb} for ${minutes} min`
  const rest = minutes % 60
  return `${verb} for ${Math.floor(minutes / 60)}h${rest ? ` ${String(rest).padStart(2, '0')}m` : ''}`
}
