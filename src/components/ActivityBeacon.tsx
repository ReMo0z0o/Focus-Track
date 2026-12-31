import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { BEAT_MS } from '@/lib/activity'
import { getActivity, sendActivity } from '@/lib/activity.functions'
import { useSessionEngine } from '@/lib/session-engine'

/**
 * Tells accepted friends that a session is running or paused: at each change,
 * then once a minute. Sends nothing when the owner turned it off.
 */
export function ActivityBeacon() {
  const { active, isIdle, pauseConfirmedAt } = useSessionEngine()
  const queryClient = useQueryClient()
  const getActivityFn = useServerFn(getActivity)
  const sendActivityFn = useServerFn(sendActivity)
  const { data } = useQuery({ queryKey: ['activity'], queryFn: () => getActivityFn(), staleTime: 25_000 })
  const on = data?.available === true && data.shared

  const state = !active ? 'off' : isIdle ? 'pause' : 'focus'
  /** When the current stretch of focus began: the start, then each resume. */
  const focusFrom = useRef<{ id: string; at: number } | null>(null)
  if (!active || isIdle) focusFrom.current = null
  else if (focusFrom.current?.id !== active.id) {
    focusFrom.current = { id: active.id, at: Date.now() }
  }
  const since = useRef(0)
  since.current = (isIdle ? pauseConfirmedAt : focusFrom.current?.at) ?? Date.now()
  /** Only the tab that runs the session may say that it ended. */
  const told = useRef(false)

  useEffect(() => {
    if (!on || (state === 'off' && !told.current)) return
    told.current = state !== 'off'
    let gone = false
    const beat = () =>
      sendActivityFn({ data: { state, forMs: Date.now() - since.current } })
        .then(() => {
          if (!gone) void queryClient.invalidateQueries({ queryKey: ['activity'] })
        })
        .catch(() => {}) // offline: the next beat will say it
    void beat()
    if (state === 'off') return
    const id = setInterval(() => void beat(), BEAT_MS)
    return () => {
      gone = true
      clearInterval(id)
    }
  }, [on, state, active?.id, sendActivityFn, queryClient])

  return null
}
