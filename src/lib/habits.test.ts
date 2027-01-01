import { describe, expect, it } from 'vitest'
import { historyOf, markOf } from './habits'
import type { SessionRow } from './stats'

const NOW = new Date('2026-03-04T10:00:00Z').getTime()
const row = (id: string, over: Partial<SessionRow> = {}): SessionRow => ({
  id,
  started_at: '2026-03-03T09:00:00Z',
  ended_at: '2026-03-03T10:00:00Z',
  focus_seconds: 3000,
  idle_seconds: 600,
  resumes_count: 2,
  ...over,
})

describe('sessions shared with the coach', () => {
  it('keeps finished sessions only, and no more than what is needed', () => {
    const h = historyOf([row('a'), row('b', { ended_at: null }), row('c', { focus_seconds: 0 })], NOW)
    expect(h.sessions).toEqual([{ id: 'a', started_at: '2026-03-03T09:00:00Z', seconds: 3000, pause_seconds: 600, resumes: 2, idle_limit: null }])
    expect(h.since).toBe('2026-01-03T10:00:00.000Z')
  })
  it('does not erase older sessions when the list is cut', () => {
    const rows = Array.from({ length: 1000 }, (_, i) => row(`${i}`, { started_at: new Date(NOW - (i + 1) * 60_000).toISOString() }))
    expect(historyOf(rows, NOW).since).toBe(new Date(NOW - 1000 * 60_000).toISOString())
  })
  it('notices a deleted or corrected session', () => {
    const before = markOf(historyOf([row('a'), row('b')], NOW))
    expect(markOf(historyOf([row('a')], NOW))).not.toBe(before)
    expect(markOf(historyOf([row('a'), row('b', { focus_seconds: 3001 })], NOW))).not.toBe(before)
  })
})
