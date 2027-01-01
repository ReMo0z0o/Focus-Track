import type { SessionRow } from '@/lib/stats'

/**
 * Sessions shared with SupCourses, so that the study coach someone
 * connected there knows how they work. Only while SupCourses is connected, and
 * only if they agreed: links made before this existed stay off until turned on.
 */
const CHOICE = 'focusguard.supcourses.habits:'
const SENT = 'focusguard.supcourses.habits-sent:'
const WINDOW_MS = 60 * 86_400_000
/** The sessions list never holds more than this, so older ones may be missing from it. */
const LIST_LIMIT = 1000

export interface SharedSession {
  id: string
  started_at: string
  seconds: number
  pause_seconds: number
  resumes: number
  /** Silence after which FocusGuard asked if they were still there. */
  idle_limit: number | null
  running?: boolean
}
export interface History {
  since: string
  sessions: SharedSession[]
}

export const sharesHabits = (userId: string) => localStorage.getItem(CHOICE + userId) === 'on'
/** They said no on this device. Never having been asked is not a no: it erases nothing. */
export const refusesHabits = (userId: string) => localStorage.getItem(CHOICE + userId) === 'off'
export const setSharesHabits = (userId: string, on: boolean) => localStorage.setItem(CHOICE + userId, on ? 'on' : 'off')
/** A new connection was just accepted on a page that says it. An earlier "no" stays a no. */
export const agreeOnLink = (userId: string) => {
  if (localStorage.getItem(CHOICE + userId) === null) setSharesHabits(userId, true)
}
export const isHabitsKey = (key: string | null) => key === null || key.startsWith(CHOICE)

export const wasSent = (userId: string, mark: string) => localStorage.getItem(SENT + userId) === mark
export const markSent = (userId: string, mark: string) => localStorage.setItem(SENT + userId, mark)
/** After disconnecting: the next link, maybe to another account, starts afresh. */
export function forgetHabits(userId: string) {
  localStorage.removeItem(CHOICE + userId)
  localStorage.removeItem(SENT + userId)
}

export const NOTHING: History = { since: new Date(0).toISOString(), sessions: [] }

/** Replaces everything SupCourses holds since a date, so deleted sessions go there too. */
export function historyOf(rows: SessionRow[], now: number): History {
  const oldest = Math.min(...rows.map((r) => new Date(r.started_at).getTime()))
  const since = rows.length >= LIST_LIMIT ? oldest : now - WINDOW_MS
  return {
    since: new Date(since).toISOString(),
    sessions: rows
      .filter((r) => r.ended_at !== null && r.focus_seconds > 0)
      .map((r) => ({
        id: r.id,
        started_at: r.started_at,
        seconds: r.focus_seconds,
        pause_seconds: r.idle_seconds,
        resumes: r.resumes_count,
        idle_limit: r.idle_threshold_seconds ?? null,
      })),
  }
}

/** Changes whenever the history does. */
export const markOf = (h: History) =>
  h.sessions.map((s) => `${s.id.slice(0, 8)}${s.seconds}.${s.pause_seconds}.${s.resumes}`).join() || 'none'
