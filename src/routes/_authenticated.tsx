import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, Outlet, createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { Brand } from '@/components/Brand'
import { IdleModal } from '@/components/IdleModal'
import { Avatar } from '@/components/avatars'
import { SessionEngineProvider, useSessionEngine } from '@/lib/session-engine'
import {
  getProfile,
  getRecentSessions,
  updateProfile,
} from '@/lib/sessions.functions'
import { getFriends } from '@/lib/friends.functions'
import {
  AVATARS,
  DEFAULT_THEME,
  PREVIEW_THEME_ID,
  THEMES,
  computeMilestones,
  isPreviewing,
  isUnlocked,
  mergeMilestones,
  milestonesEqual,
  normalizeMilestones,
} from '@/lib/rewards'
import { applyTheme } from '@/lib/theme'
import { fmtClock } from '@/lib/stats'
import { ActivityBeacon } from '@/components/ActivityBeacon'
import { WorkPicker } from '@/components/Work'
import { WorkProvider } from '@/lib/work-context'
import { keepWanted } from '@/lib/supcourses'
import { useRest } from '@/lib/rest'
import { useToast } from '@/components/Toaster'
import { useAuth } from '@/routes/__root'

export const Route = createFileRoute('/_authenticated')({
  component: AuthenticatedLayout,
})

function AuthenticatedLayout() {
  const { user, isLoading } = useAuth()
  // Before the login page can lose what SupCourses asked to open
  useEffect(keepWanted, [])

  // Supabase sessions live client-side; while the session is being restored
  // (and during SSR) show a quiet loading state instead of flashing /login.
  if (isLoading) {
    return (
      <div className="loading-screen">
        <span className="spinner" aria-hidden="true" />
        Loading your space…
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" />
  }

  return (
    <SessionEngineProvider>
      <WorkProvider>
        <AppShell />
        <ActivityBeacon />
      </WorkProvider>
    </SessionEngineProvider>
  )
}

/**
 * Keeps profile.milestones as a high-water mark of achievements and toasts
 * newly unlocked rewards. Also applies the user's saved theme.
 */
function useRewardsSync() {
  const toast = useToast().toast
  const queryClient = useQueryClient()
  const getProfileFn = useServerFn(getProfile)
  const getRecentSessionsFn = useServerFn(getRecentSessions)
  const updateProfileFn = useServerFn(updateProfile)

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: () => getProfileFn(),
  })
  const sessionsQuery = useQuery({
    queryKey: ['sessions'],
    queryFn: () => getRecentSessionsFn(),
  })

  // Apply the saved theme whenever the profile (re)loads.
  const theme = profileQuery.data?.theme
  useEffect(() => {
    if (theme) applyTheme(theme)
  }, [theme])

  // Preview expiry — REMOVE WITH THE PREVIEW WINDOW IN rewards.ts.
  // A theme borrowed during the window must not stay applied forever, so
  // once the deadline passes we hand back the default.
  const revertedRef = useRef(false)
  useEffect(() => {
    if (revertedRef.current || !profileQuery.data || !sessionsQuery.data) return
    if (theme !== PREVIEW_THEME_ID || isPreviewing(PREVIEW_THEME_ID, new Date())) {
      return
    }
    const previewTheme = THEMES.find((t) => t.id === PREVIEW_THEME_ID)
    if (!previewTheme) return
    const milestones = mergeMilestones(
      normalizeMilestones(profileQuery.data.milestones),
      computeMilestones(sessionsQuery.data, new Date()),
    )
    if (isUnlocked(previewTheme.condition, milestones)) return // genuinely earned

    revertedRef.current = true
    applyTheme(DEFAULT_THEME)
    updateProfileFn({ data: { theme: DEFAULT_THEME } })
      .then(() => queryClient.invalidateQueries({ queryKey: ['profile'] }))
      .catch(() => {})
    toast(`The ${previewTheme.name} preview has ended, back to the default theme.`)
  }, [
    theme,
    profileQuery.data,
    sessionsQuery.data,
    updateProfileFn,
    queryClient,
    toast,
  ])

  const syncingRef = useRef(false)
  // What this tab last persisted — folded into `stored` so a stale profile
  // cache can't trigger duplicate writes or repeat unlock toasts.
  const lastSyncedRef = useRef<ReturnType<typeof normalizeMilestones> | null>(null)

  useEffect(() => {
    if (!profileQuery.data || !sessionsQuery.data || syncingRef.current) return
    const fromProfile = normalizeMilestones(profileQuery.data.milestones)
    const stored = lastSyncedRef.current
      ? mergeMilestones(fromProfile, lastSyncedRef.current)
      : fromProfile
    const current = computeMilestones(sessionsQuery.data, new Date())
    const merged = mergeMilestones(stored, current)
    if (milestonesEqual(merged, stored)) return

    const newlyUnlocked = [...THEMES, ...AVATARS].filter(
      (r) => !isUnlocked(r.condition, stored) && isUnlocked(r.condition, merged),
    )

    syncingRef.current = true
    updateProfileFn({ data: { milestones: { ...merged } } })
      .then(() => {
        lastSyncedRef.current = merged
        void queryClient.invalidateQueries({ queryKey: ['profile'] })
        if (newlyUnlocked.length > 2) {
          toast(`${newlyUnlocked.length} rewards unlocked, see the Rewards page 🎉`, 'success')
        } else {
          for (const reward of newlyUnlocked) {
            toast(`Reward unlocked: ${reward.name} 🎉`, 'success')
          }
        }
      })
      .catch(() => {
        // Un-migrated database — milestones just won't persist yet.
      })
      .finally(() => {
        syncingRef.current = false
      })
  }, [profileQuery.data, sessionsQuery.data, updateProfileFn, queryClient, toast])

  return profileQuery
}

function AppShell() {
  useRest()
  const { user, signOut } = useAuth()
  const profileQuery = useRewardsSync()

  const getFriendsFn = useServerFn(getFriends)
  const friendsQuery = useQuery({
    queryKey: ['friends'],
    queryFn: () => getFriendsFn(),
    staleTime: 60_000,
  })
  const pendingCount = friendsQuery.data?.incoming.length ?? 0

  const username =
    profileQuery.data?.username ??
    (user?.user_metadata?.username as string | undefined) ??
    user?.email

  return (
    <>
      <SessionLight />
      <header className="site-header">
        <div className="container">
          <Brand to="/app" />
          <nav className="main-nav verre" data-verre="38" aria-label="Main">
            <Pouce />
            <Link to="/app" activeProps={{ className: 'active' }}>
              <Ic n="Session" />Session
            </Link>
            <Link to="/stats" activeProps={{ className: 'active' }}>
              <Ic n="Stats" />Stats
            </Link>
            <Link to="/rewards" activeProps={{ className: 'active' }}>
              <Ic n="Rewards" />Rewards
            </Link>
            <Link to="/friends" activeProps={{ className: 'active' }}>
              <Ic n="Friends" />Friends
              {pendingCount > 0 && (
                <span
                  className="nav-badge"
                  aria-label={`${pendingCount} pending friend request${pendingCount === 1 ? '' : 's'}`}
                >
                  {pendingCount}
                </span>
              )}
            </Link>
            <Link to="/settings" activeProps={{ className: 'active' }}>
              <Ic n="Settings" />Settings
            </Link>
          </nav>
          <MiniTimer />
          <span className="header-spacer" />
          <Link
            to="/rewards"
            className="header-id verre"
            title="Your rewards"
            aria-label="Your avatar, open rewards"
          >
            <Avatar id={profileQuery.data?.avatar ?? 'spark'} size={30} />
            <span className="header-user">@{username}</span>
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-sm sortie verre"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void signOut()}
          >
            <Ic n="Out" />
          </button>
        </div>
      </header>
      <main className="container page">
        <Outlet />
      </main>
      <WorkPicker />
      <IdleModal />
    </>
  )
}

/** Compact live timer shown in the header while a session runs. */
function MiniTimer() {
  const { active, isIdle, focusSeconds } = useSessionEngine()
  if (!active) return null
  return (
    <Link
      to="/app"
      className={`mini-timer verre${isIdle ? ' paused' : ''}`}
      aria-label={isIdle ? 'Session paused, open session page' : 'Session running, open session page'}
    >
      <span className="status-dot" aria-hidden="true" />
      {fmtClock(focusSeconds)}
    </Link>
  )
}

/** Tells the backdrop what the session is doing: the light follows the work. */
function SessionLight() {
  const { active, isIdle } = useSessionEngine()
  useEffect(() => {
    document.documentElement.dataset.etat = !active ? 'arret' : isIdle ? 'pause' : 'marche'
  }, [active, isIdle])
  // Quiet mode: after 8 s without a move, only the clock stays.
  useEffect(() => {
    const d = document.documentElement
    let t = 0
    const reveil = () => {
      delete d.dataset.calme
      clearTimeout(t)
      t = window.setTimeout(() => {
        if (d.dataset.etat === 'marche' && location.pathname === '/app' && !document.querySelector('main :focus-visible, header :focus-visible') && scrollY < 40) d.dataset.calme = ''
      }, 8000)
    }
    reveil()
    const E = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'focusin'] as const
    E.forEach((e) => addEventListener(e, reveil, { passive: true }))
    return () => { clearTimeout(t); delete d.dataset.calme; E.forEach((e) => removeEventListener(e, reveil)) }
  }, [])
  return null
}

/** The lit capsule that slides under the current tab. */
function Pouce() {
  const ref = useRef<HTMLSpanElement>(null)
  const [p, setP] = useState<{ x: number; w: number } | null>(null)
  useLayoutEffect(() => {
    const nav = ref.current!.parentElement!
    const lire = () => { const a = nav.querySelector<HTMLElement>('a.active'); if (a) setP((o) => (o && o.x === a.offsetLeft && o.w === a.offsetWidth ? o : { x: a.offsetLeft, w: a.offsetWidth })) }
    lire()
    const m = new MutationObserver(lire), r = new ResizeObserver(lire)
    m.observe(nav, { attributes: true, subtree: true, attributeFilter: ['class'] }); r.observe(nav)
    return () => { m.disconnect(); r.disconnect() }
  }, [])
  return <span ref={ref} className="pouce" aria-hidden="true" style={p ? { width: p.w, transform: `translateX(${p.x}px)` } : { opacity: 0 }} />
}

const TRAITS: Record<string, string> = {
  Session: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
  Stats: 'M5 20v-7M12 20V5M19 20v-10',
  Rewards: 'M12 3l7.800 4.500v9L12 21l-7.800-4.500v-9zM12 9v6',
  Friends: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.200M18.500 14.500c1.800.9 2.700 2.700 3 5.500',
  Settings: 'M4 7h9M19 7h1M16 4.500v5M4 17h1M11 17h9M8 14.500v5',
  Out: 'M14 4H6v16h8M10 12h11M17.500 8.500 21 12l-3.500 3.500',
}
function Ic({ n }: { n: string }) {
  return (
    <svg className="ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TRAITS[n]} /></svg>
  )
}
