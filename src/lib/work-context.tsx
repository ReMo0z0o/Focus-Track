import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { NOTHING, forgetHabits, historyOf, isHabitsKey, markOf, markSent, refusesHabits, setSharesHabits, sharesHabits, wasSent } from '@/lib/habits'
import { useSessionEngine } from '@/lib/session-engine'
import { useToast } from '@/components/Toaster'
import { useAuth } from '@/routes/__root'
import { getRecentSessions } from '@/lib/sessions.functions'
import { SupCoursesError, fetchStudy, forgetWanted, isLinkKey, isLinked, link, removeTime, sendHistory, sendTime, unlink, wanted } from '@/lib/supcourses'
import type { Study } from '@/lib/supcourses'
import { EMPTY_WORK, SHORTEST, advance, close, subjectOf, unassigned } from '@/lib/work'
import type { Subject, WorkState } from '@/lib/work'

const HISTORY_RETRY_MS = 5 * 60_000
/** The running session is shared too, this often: a coach may look in the middle of the day. */
const LIVE_SECONDS = 5 * 60
const STORE = 'focusguard.work.v1:'
const SESSION_SNAPSHOT = 'focusguard.active-session.v1'

interface Work {
  linked: boolean
  /** It was connected, and SupCourses asks to sign in again. */
  expired: boolean
  study: Study | undefined
  loading: boolean
  failed: boolean
  reload: () => void
  subject: Subject | null
  /** Focus seconds of the running session that belong to nothing yet. */
  unassigned: number
  recap: WorkState['recap']
  waiting: boolean
  choose: (subject: Subject | null, includePast?: boolean) => void
  connect: () => void
  disconnect: () => Promise<void>
  removeSession: (id: string) => void
  picking: boolean
  setPicking: (open: boolean) => void
  /** Sessions are shared with the study coach in SupCourses. */
  habits: boolean
  shareHabits: (on: boolean) => void
}

const WorkContext = createContext<Work | null>(null)

export function useWork(): Work {
  const work = useContext(WorkContext)
  if (!work) throw new Error('useWork must be used within WorkProvider')
  return work
}

function read(userId: string): WorkState {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE + userId) ?? 'null') as WorkState | null
    if (saved && Array.isArray(saved.pending) && Array.isArray(saved.removed)) return { ...EMPTY_WORK, ...saved }
  } catch {
    // Unreadable: start clean
  }
  return EMPTY_WORK
}

/**
 * Ties the running session to a subject from SupCourses. The state lives in
 * localStorage and is read again before every change, so a closed tab, a lost
 * connection or a second tab never costs time already worked.
 */
export function WorkProvider({ children }: { children: ReactNode }) {
  const { active, focusSeconds, idleSeconds, resumes, isIdle, thresholdSeconds } = useSessionEngine()
  const { user } = useAuth()
  const userId = user?.id ?? ''
  const toast = useToast().toast
  const queryClient = useQueryClient()

  const [state, setState] = useState<WorkState>(EMPTY_WORK)
  const [linked, setLinked] = useState(false)
  const [picking, setPicking] = useState(false)

  const shown = useRef('')
  const edit = useCallback(
    (change: (s: WorkState) => WorkState) => {
      if (!userId) return EMPTY_WORK
      const before = read(userId)
      const after = change(before)
      const text = JSON.stringify(after)
      if (after !== before) {
        try {
          localStorage.setItem(STORE + userId, text)
        } catch {
          // Storage full: best effort
        }
      }
      // Read every second: only a real change is worth drawing again
      if (text !== shown.current) {
        shown.current = text
        setState(after)
      }
      return after
    },
    [userId],
  )

  /* ---------------- sending ---------------- */

  const sending = useRef(false)
  const again = useRef(false)
  const send = useCallback(async () => {
    if (!userId || !isLinked(userId)) return
    if (sending.current) {
      again.current = true
      return
    }
    sending.current = true
    try {
      const now = read(userId)
      for (const p of [...now.pending, ...(now.current ? [now.current] : [])]) {
        if (p.seconds === p.sent || (p.seconds < SHORTEST && !p.sent)) continue
        let gone = false
        try {
          await sendTime(userId, { id: p.id, session_id: p.session, kind: p.kind, target: p.target, started_at: p.startedAt, seconds: p.seconds })
        } catch (e) {
          if (!(e instanceof SupCoursesError) || (e.code !== 'gone' && e.code !== 'invalid')) throw e
          gone = true
        }
        edit((s) => ({
          ...s,
          pending: s.pending
            .map((x) => (x.id === p.id ? { ...x, sent: p.seconds } : x))
            .filter((x) => x.id !== p.id || (!gone && x.seconds !== x.sent)),
          current: s.current?.id === p.id ? (gone ? null : { ...s.current, sent: p.seconds }) : s.current,
          subject: gone && s.subject?.id === p.target ? null : s.subject,
        }))
        if (gone) {
          toast(`“${p.title}” is no longer in SupCourses. Pick something else.`, 'error')
          void queryClient.invalidateQueries({ queryKey: ['study'] })
        }
      }
      for (const id of now.removed) {
        await removeTime(userId, id)
        edit((s) => ({ ...s, removed: s.removed.filter((x) => x !== id) }))
      }
    } catch {
      // Offline or signed out: everything stays here until the next try
      setLinked(isLinked(userId))
    } finally {
      sending.current = false
      if (again.current) {
        again.current = false
        void send()
      }
    }
  }, [userId, edit, toast, queryClient])

  /* ---------------- following the clock ---------------- */

  const seen = useRef(false)
  const includePast = useRef(false)
  const clock = useRef({ active, focusSeconds })
  clock.current = { active, focusSeconds }

  const sync = useCallback(
    (change?: (s: WorkState) => WorkState) => {
      const { active: session, focusSeconds: seconds } = clock.current
      return edit((s) => {
        const next = change ? change(s) : s
        if (!session) return next
        return advance(next, session, seconds, Date.now(), { includePast: includePast.current, newId: () => crypto.randomUUID() })
      })
    },
    [edit],
  )

  useEffect(() => {
    if (active) {
      seen.current = true
      sync()
    } else if (seen.current) {
      // Ended here. On a fresh page the session may still be coming back.
      seen.current = false
      edit(close)
      void send()
    }
  }, [active, focusSeconds, sync, edit, send])

  // Every minute of work, and as soon as it pauses
  const minute = Math.floor(focusSeconds / 60)
  useEffect(() => {
    if (active) void send()
  }, [active, minute, isIdle, send])

  useEffect(() => {
    if (!userId) return
    setLinked(isLinked(userId))
    edit((s) => s)
    void send()
    const onHide = () => {
      if (document.visibilityState === 'hidden') void send()
    }
    const onOnline = () => void send()
    const onStorage = (e: StorageEvent) => {
      if (isLinkKey(e.key)) {
        const now = isLinked(userId)
        setLinked(now)
        if (now) void send()
      }
      if (e.key === STORE + userId) sync()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('online', onOnline)
    window.addEventListener('storage', onStorage)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('storage', onStorage)
    }
  }, [userId, edit, send, sync])

  /* ---------------- how they work, for the coach ---------------- */

  const [habits, setHabits] = useState(false)
  useEffect(() => {
    if (!userId) return
    const look = () => setHabits(sharesHabits(userId))
    look()
    const onStorage = (e: StorageEvent) => {
      if (isHabitsKey(e.key)) look()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [userId, linked])

  const live = useRef<Promise<unknown>>(Promise.resolve())
  const now = useRef({ focusSeconds, idleSeconds, resumes, thresholdSeconds })
  now.current = { focusSeconds, idleSeconds, resumes, thresholdSeconds }
  const step = Math.floor(focusSeconds / LIVE_SECONDS)
  useEffect(() => {
    const { focusSeconds: seconds, idleSeconds: pause, resumes: times, thresholdSeconds: limit } = now.current
    if (!active || !linked || !habits || !userId || seconds < 60) return
    const startedAt = new Date(active.startedAt).toISOString()
    live.current = sendHistory(userId, {
      since: startedAt,
      sessions: [{ id: active.id, started_at: startedAt, seconds, pause_seconds: pause, resumes: times, idle_limit: limit, running: true }],
    }).catch(() => {}) // the next update, or the finished session, will do
  }, [active, linked, habits, userId, step, isIdle])

  const getRecentSessionsFn = useServerFn(getRecentSessions)
  const sessions = useQuery({
    queryKey: ['sessions'],
    queryFn: () => getRecentSessionsFn(),
    enabled: linked && !!userId,
  }).data

  useEffect(() => {
    if (!linked || !userId || !sessions || (!habits && !refusesHabits(userId))) return
    const history = habits ? historyOf(sessions, Date.now()) : NOTHING
    const mark = markOf(history)
    if (wasSent(userId, mark)) return
    let busy = false
    let done = false
    const push = async () => {
      if (busy || done) return
      busy = true
      try {
        // Behind an update of the running session, or that one could land last
        await live.current
        await sendHistory(userId, history)
        markSent(userId, mark)
        done = true
      } catch {
        // Offline, or SupCourses cannot store it yet: the next try will do
      }
      busy = false
    }
    void push()
    const timer = setInterval(() => void push(), HISTORY_RETRY_MS)
    window.addEventListener('online', push)
    return () => {
      done = true
      clearInterval(timer)
      window.removeEventListener('online', push)
    }
  }, [linked, userId, sessions, habits])

  /* ---------------- the study plan ---------------- */

  const studyQuery = useQuery({
    queryKey: ['study', userId],
    queryFn: () => fetchStudy(userId),
    enabled: linked && !!userId,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    retry: (count, e) => count < 2 && !(e instanceof SupCoursesError && e.code === 'signed_out'),
  })
  const study = studyQuery.data
  useEffect(() => {
    if (studyQuery.error && userId) setLinked(isLinked(userId))
  }, [studyQuery.error, userId])

  const choose = useCallback(
    (subject: Subject | null, past = false) => {
      includePast.current = past
      sync((s) => ({ ...s, subject }))
      includePast.current = false
      setPicking(false)
      void send()
    },
    [sync, send],
  )

  // Renamed or recoloured in SupCourses: the pill follows
  useEffect(() => {
    if (!study || !state.subject) return
    const now = subjectOf(study, state.subject.kind, state.subject.id)
    if (now && (now.title !== state.subject.title || now.path !== state.subject.path || now.color !== state.subject.color))
      edit((s) => (s.subject?.id === now.id ? { ...s, subject: now } : s))
  }, [study, state.subject, edit])

  /* ---------------- arriving from "Start FocusGuard" ---------------- */

  const arrived = useRef(false)
  useEffect(() => {
    if (!userId || arrived.current) return
    const on = wanted()
    if (!on) return
    if (on === 'choose' || !isLinked(userId)) {
      setPicking(true)
      if (on === 'choose') {
        forgetWanted()
        arrived.current = true
      }
      return
    }
    if (!study) return
    arrived.current = true
    forgetWanted()
    const subject = subjectOf(study, on.kind, on.id)
    if (!subject) {
      setPicking(true)
      return
    }
    choose(subject)
    // The session may run in another tab: it follows by itself, say so
    window.setTimeout(() => {
      if (clock.current.active) return
      try {
        const running = JSON.parse(localStorage.getItem(SESSION_SNAPSHOT) ?? 'null')
        if (running?.userId === userId && Date.now() - running.lastTick < 90_000)
          toast(`Your session in the other tab now counts on “${subject.title}”.`, 'success')
      } catch {
        // No session anywhere
      }
    }, 1200)
  }, [userId, linked, study, choose, toast])

  const waiting = state.pending.length > 0 || state.removed.length > 0
  const value = useMemo<Work>(
    () => ({
      linked,
      expired: !linked && (waiting || !!state.subject),
      study,
      loading: studyQuery.isLoading,
      failed: studyQuery.isError,
      reload: () => void studyQuery.refetch(),
      subject: state.subject,
      unassigned: unassigned(state, active?.id, focusSeconds),
      recap: state.recap,
      waiting,
      choose,
      connect: () => {
        link(userId).catch(() => toast('Could not open SupCourses. Try again.', 'error'))
      },
      disconnect: async () => {
        choose(null)
        // What was worked until now still goes, then nothing is left here
        await send()
        if (sharesHabits(userId)) await sendHistory(userId, NOTHING).catch(() => {})
        forgetHabits(userId)
        unlink(userId)
        edit(() => EMPTY_WORK)
        setLinked(false)
        queryClient.removeQueries({ queryKey: ['study'] })
      },
      removeSession: (id) => {
        edit((s) => ({ ...s, pending: s.pending.filter((p) => p.session !== id), removed: [...s.removed, id] }))
        void send()
      },
      habits,
      shareHabits: (on) => {
        setSharesHabits(userId, on)
        setHabits(on)
      },
      picking,
      setPicking: (open) => {
        // Closed without connecting: do not ask again on the next page
        if (!open) forgetWanted()
        setPicking(open)
      },
    }),
    [linked, waiting, state, study, studyQuery, active, focusSeconds, choose, userId, toast, queryClient, edit, send, picking, habits],
  )

  return <WorkContext.Provider value={value}>{children}</WorkContext.Provider>
}
