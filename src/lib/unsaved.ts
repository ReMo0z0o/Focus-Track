/**
 * Ended sessions still to be saved. Closing a session never waits on the
 * network: what could not be sent is kept here and sent again later.
 */
const KEY = 'focusguard.unsaved-sessions.v1'
const KEEP_MS = 30 * 24 * 60 * 60 * 1000

export interface Unsaved {
  userId: string
  id: string
  focus_seconds: number
  idle_seconds: number
  resumes_count: number
  startedAt: number
  /** When the session ended, on this computer's clock. */
  endedAt: number
}

export function readUnsaved(): Unsaved[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Unsaved[]
    if (!Array.isArray(list)) return []
    return list.filter((u) => u && typeof u.id === 'string' && Date.now() - u.endedAt < KEEP_MS)
  } catch {
    return []
  }
}

function write(list: Unsaved[]) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list))
    else localStorage.removeItem(KEY)
  } catch {
    // Storage unavailable: nothing more can be done here.
  }
}

export const keepUnsaved = (one: Unsaved) => write([...readUnsaved().filter((u) => u.id !== one.id), one])
export const forgetUnsaved = (id: string) => write(readUnsaved().filter((u) => u.id !== id))
