import { describe, expect, it } from 'vitest'
import { STALE_MS, liveFrom, liveLabel } from './activity'

const NOW = new Date('2026-03-04T10:00:00Z').getTime()
const ago = (ms: number) => new Date(NOW - ms).toISOString()
const row = (state: string, seen: number) => ({ state, since: ago(25 * 60_000), seen_at: ago(seen) })

describe('live activity', () => {
  it('shows focus and pause while the beats are fresh', () => {
    expect(liveFrom(row('focus', 60_000), NOW)?.state).toBe('focus')
    expect(liveFrom(row('pause', 60_000), NOW)?.state).toBe('pause')
  })
  it('shows nothing once the beats stopped, or outside a session', () => {
    expect(liveFrom(row('focus', STALE_MS + 1), NOW)).toBeNull()
    expect(liveFrom(row('off', 0), NOW)).toBeNull()
    expect(liveFrom(null, NOW)).toBeNull()
  })
  it('says for how long', () => {
    const at = (ms: number) => ({ state: 'focus' as const, since: ago(ms) })
    expect(liveLabel(at(20_000), NOW)).toBe('Just started focusing')
    expect(liveLabel(at(25 * 60_000), NOW)).toBe('Focusing for 25 min')
    expect(liveLabel({ state: 'pause', since: ago(65 * 60_000) }, NOW)).toBe('Paused for 1h 05m')
  })
  it('never shows negative time when clocks differ', () => {
    expect(liveLabel({ state: 'pause', since: ago(-30_000) }, NOW)).toBe('Just paused')
  })
})
