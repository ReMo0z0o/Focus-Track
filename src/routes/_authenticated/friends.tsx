import { useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import {
  getFriends,
  getFriendStats,
  removeFriendship,
  respondFriendRequest,
  searchUsers,
  sendFriendRequest,
} from '@/lib/friends.functions'
import type {
  FriendProfile,
  FriendsOverview,
  FriendshipEntry,
} from '@/lib/friends.functions'
import { getProfile, getRecentSessions } from '@/lib/sessions.functions'
import { computeMilestones, mergeMilestones, normalizeMilestones } from '@/lib/rewards'
import {
  APP_LOCALE,
  DAILY_GOAL_SECONDS,
  GRADE_NAMES,
  dailyBuckets,
  favoriteIdleThreshold,
  filterSince,
  fmtDuration,
  fmtSessions,
  fmtThresholdMinutes,
  startOfDay,
  summarize,
  tierMaterial,
} from '@/lib/stats'
import { BADGES, BadgeMedal } from '@/components/BadgeMedal'
import type { BadgeKind } from '@/components/BadgeMedal'
import { GradeEmblem } from '@/components/GradeEmblem'
import { FocusPauseChart } from '@/components/charts'
import { Avatar } from '@/components/avatars'
import { useToast } from '@/components/Toaster'

export const Route = createFileRoute('/_authenticated/friends')({
  component: FriendsPage,
})

function FriendsPage() {
  const toast = useToast().toast
  const queryClient = useQueryClient()
  const getFriendsFn = useServerFn(getFriends)
  const sendRequestFn = useServerFn(sendFriendRequest)
  const respondFn = useServerFn(respondFriendRequest)
  const removeFn = useServerFn(removeFriendship)

  const overviewQuery = useQuery({
    queryKey: ['friends'],
    queryFn: () => getFriendsFn(),
  })

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['friends'] })

  const sendMutation = useMutation({
    mutationFn: (username: string) => sendRequestFn({ data: { username } }),
    onSuccess: (res) => {
      void invalidate()
      toast(
        res.status === 'accepted'
          ? `You and @${res.username} are now friends 🤝`
          : `Request sent to @${res.username}`,
        'success',
      )
    },
    onError: (err) =>
      toast(err instanceof Error ? err.message : 'Could not send the request.', 'error'),
  })

  const respondMutation = useMutation({
    mutationFn: (vars: { id: string; accept: boolean }) =>
      respondFn({ data: vars }),
    onSuccess: (_res, vars) => {
      void invalidate()
      toast(vars.accept ? 'Friend request accepted 🤝' : 'Request declined')
    },
    onError: () => toast('Could not update the request.', 'error'),
  })

  const removeMutation = useMutation({
    mutationFn: (id: string) => removeFn({ data: { id } }),
    onSuccess: () => {
      void invalidate()
      toast('Removed.')
    },
    onError: () => toast('Could not remove it.', 'error'),
  })

  const overview = overviewQuery.data

  if (overviewQuery.isLoading) {
    return (
      <div className="loading-screen">
        <span className="spinner" aria-hidden="true" />
        Calling your friends…
      </div>
    )
  }

  if (overviewQuery.isError) {
    return (
      <div>
        <h1 className="page-title">Friends</h1>
        <div className="card chart-empty" style={{ marginTop: '1rem' }}>
          Couldn't load your friends. If you just deployed, make sure the
          friends database migration has been applied.{' '}
          <button
            type="button"
            style={{ color: 'var(--accent-strong)', textDecoration: 'underline' }}
            onClick={() => void overviewQuery.refetch()}
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="amis">
      <div className="entete">
        <div>
          <h1 className="page-title">Friends</h1>
          <p className="page-sub">This week, you and the people you work alongside.</p>
        </div>
        <AddFriendCard overview={overview} onAdd={(username) => sendMutation.mutate(username)} adding={sendMutation.isPending} />
      </div>

      {overview?.incoming.map((entry) => (
        <section key={entry.friendshipId} className="demande verre" aria-label="Friend request">
          <Avatar id={entry.user.avatar} size={52} />
          <p><b>@{entry.user.username}</b> wants to follow your weeks, and share theirs.</p>
          <button type="button" className="btn btn-ghost" disabled={respondMutation.isPending} onClick={() => respondMutation.mutate({ id: entry.friendshipId, accept: false })}>Decline</button>
          <button type="button" className="btn btn-primary" disabled={respondMutation.isPending} onClick={() => respondMutation.mutate({ id: entry.friendshipId, accept: true })}>Accept</button>
        </section>
      ))}

      <Classement
        friends={overview?.friends ?? []}
        outgoing={overview?.outgoing ?? []}
        onRemove={(id) => removeMutation.mutate(id)}
        removing={removeMutation.isPending}
      />
    </div>
  )
}

const semaineDe = (sessions: any[]) => summarize(filterSince(sessions, new Date(startOfDay(new Date()).getTime() - 6 * 86_400_000))).focus

function Classement({ friends, outgoing, onRemove, removing }: { friends: FriendshipEntry[]; outgoing: FriendshipEntry[]; onRemove: (id: string) => void; removing: boolean }) {
  const getFriendStatsFn = useServerFn(getFriendStats)
  const getProfileFn = useServerFn(getProfile)
  const getRecentSessionsFn = useServerFn(getRecentSessions)
  const moi = useQuery({ queryKey: ['profile'], queryFn: () => getProfileFn() }).data
  const miennes = useQuery({ queryKey: ['sessions'], queryFn: () => getRecentSessionsFn() }).data ?? []
  const stats = useQueries({ queries: friends.map((f) => ({ queryKey: ['friend-stats', f.user.id], queryFn: () => getFriendStatsFn({ data: { userId: f.user.id } }), staleTime: 60_000 })) })
  const [choisi, setChoisi] = useState<string | null>(null)
  const panneau = useRef<HTMLDivElement>(null)

  const lignes = [
    ...(moi ? [{ id: 'moi', nom: moi.username ?? 'you', avatar: moi.avatar ?? 'spark', grade: mergeMilestones(normalizeMilestones(moi.milestones), computeMilestones(miennes, new Date())).grade, focus: semaineDe(miennes) }] : []),
    ...friends.map((f, i) => ({ id: f.user.id, nom: f.user.username, avatar: f.user.avatar, grade: normalizeMilestones(f.user.milestones).grade, focus: semaineDe(stats[i]?.data?.sessions ?? []) })),
  ].sort((a, b) => b.focus - a.focus)
  const max = Math.max(1, ...lignes.map((l) => l.focus))
  const ouvert = friends.find((f) => f.user.id === choisi) ?? friends[0]

  return (
    <div className="duel">
      <section className="card" aria-label="This week">
        <h2 className="card-title">Focus this week</h2>
        <ol className="rangs">
          {lignes.map((l, i) => {
            const contenu = (
              <>
                <span className="rang">{i + 1}</span>
                <Avatar id={l.avatar} size={54} />
                <span className="qui">
                  <b>{l.id === 'moi' ? 'You' : `@${l.nom}`}</b>
                  <small><GradeEmblem level={l.grade} width={24} />{GRADE_NAMES[l.grade]}</small>
                </span>
                <span className="heures">{fmtDuration(l.focus)}</span>
                <span className="piste"><i style={{ width: `${(l.focus / max) * 100}%` }} /></span>
              </>
            )
            return (
              <li key={l.id}>
                {l.id === 'moi' ? <div className="rg moi">{contenu}</div> : (
                  <button type="button" className="rg" aria-pressed={ouvert?.user.id === l.id} onClick={() => { setChoisi(l.id); if (innerWidth < 1000) requestAnimationFrame(() => panneau.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }}>{contenu}</button>
                )}
              </li>
            )
          })}
        </ol>
        {friends.length === 0 && <p className="vide">Nobody here yet. Search a username above and send your first request.</p>}
        {outgoing.length > 0 && (
          <div className="envois">
            <h3>Waiting for an answer</h3>
            {outgoing.map((e) => (
              <div key={e.friendshipId}><Avatar id={e.user.avatar} size={36} /><span>@{e.user.username}</span><button type="button" className="btn btn-ghost btn-sm" disabled={removing} onClick={() => onRemove(e.friendshipId)}>Cancel</button></div>
            ))}
          </div>
        )}
      </section>
      <div ref={panneau} className="fiche">{ouvert && <FriendStatsPanel key={ouvert.user.id} user={ouvert.user} depuis={ouvert.since} onRemove={() => { setChoisi(null); onRemove(ouvert.friendshipId) }} removing={removing} />}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Add friend (search)                                                 */
/* ------------------------------------------------------------------ */

function AddFriendCard({
  overview,
  onAdd,
  adding,
}: {
  overview: FriendsOverview | undefined
  onAdd: (username: string) => void
  adding: boolean
}) {
  const searchUsersFn = useServerFn(searchUsers)
  const [term, setTerm] = useState('')
  const [debounced, setDebounced] = useState('')

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(term.trim().toLowerCase()), 300)
    return () => window.clearTimeout(t)
  }, [term])

  const searchQuery = useQuery({
    queryKey: ['friend-search', debounced],
    queryFn: () => searchUsersFn({ data: { query: debounced } }),
    enabled: debounced.length >= 2,
    staleTime: 10_000,
  })

  const relationOf = useMemo(() => {
    const map = new Map<string, 'friend' | 'incoming' | 'outgoing'>()
    for (const f of overview?.friends ?? []) map.set(f.user.id, 'friend')
    for (const f of overview?.incoming ?? []) map.set(f.user.id, 'incoming')
    for (const f of overview?.outgoing ?? []) map.set(f.user.id, 'outgoing')
    return map
  }, [overview])

  const results = searchQuery.data ?? []

  return (
    <section className="chercher" aria-label="Add a friend">
      <input
        className="input verre"
        type="search"
        placeholder="Add a friend by username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        aria-label="Search users by username"
      />
      {debounced.length >= 2 && (
        <div className="search-results verre" role="list">
          {searchQuery.isLoading ? (
            <div className="sr-empty">Searching…</div>
          ) : searchQuery.isError ? (
            <div className="sr-empty">
              Search isn't available right now, try again in a moment.
            </div>
          ) : results.length === 0 ? (
            <div className="sr-empty">
              Nobody named “{debounced}” yet, check the spelling?
            </div>
          ) : (
            results.map((user) => {
              const relation = relationOf.get(user.id)
              const grade = normalizeMilestones(user.milestones).grade
              return (
                <div key={user.id} className="friend-row" role="listitem">
                  <Avatar id={user.avatar} size={40} />
                  <div className="fr-id">
                    <span className="fr-name">@{user.username}</span>
                    <span className={`fr-sub grade-${grade}`}>
                      <span className="fr-grade">{GRADE_NAMES[grade]}</span>
                    </span>
                  </div>
                  <span className="spacer" />
                  {relation === 'friend' ? (
                    <span className="fr-state">Friends ✓</span>
                  ) : relation === 'outgoing' ? (
                    <span className="fr-state">Request sent</span>
                  ) : relation === 'incoming' ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={adding}
                      onClick={() => onAdd(user.username)}
                    >
                      Accept request
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={adding}
                      onClick={() => onAdd(user.username)}
                    >
                      Add
                    </button>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
    </section>
  )
}

function FriendStatsPanel({ user, depuis, onRemove, removing }: { user: FriendProfile; depuis?: string; onRemove: () => void; removing: boolean }) {
  const [sur, setSur] = useState(false)
  const getFriendStatsFn = useServerFn(getFriendStats)
  const statsQuery = useQuery({
    queryKey: ['friend-stats', user.id],
    queryFn: () => getFriendStatsFn({ data: { userId: user.id } }),
    staleTime: 60_000,
  })

  if (statsQuery.isLoading) {
    return (
      <div className="friend-stats">
        <div className="sr-empty">Loading their numbers…</div>
      </div>
    )
  }

  if (statsQuery.isError || !statsQuery.data) {
    return (
      <div className="friend-stats">
        <div className="sr-empty">Couldn't load their stats right now.</div>
      </div>
    )
  }

  const { profile, sessions } = statsQuery.data
  const milestones = normalizeMilestones(profile.milestones)
  // Best tier ever reached per badge — friends see milestones, not today's form.
  const badgeTiers: Record<BadgeKind, number> = {
    attention: milestones.concTier,
    deadAir: milestones.ratioTier,
    haul: milestones.weekTier,
  }
  const favoriteThreshold = favoriteIdleThreshold(sessions)
  const now = new Date()
  const today = summarize(filterSince(sessions, startOfDay(now)))
  const week = summarize(
    filterSince(sessions, new Date(startOfDay(now).getTime() - 6 * 86_400_000)),
  )
  const weekBuckets = dailyBuckets(sessions, 7, now).map((b) => ({
    label: b.date.toLocaleDateString(APP_LOCALE, { weekday: 'short' }),
    detail: b.date.toLocaleDateString(APP_LOCALE, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
    focus: b.focus,
    idle: b.idle,
    sessions: b.sessions.length,
  }))

  const chiffres: [string, string, string][] = [
    ['Today', fmtDuration(today.focus), fmtSessions(today.sessions)],
    ['This week', fmtDuration(week.focus), fmtSessions(week.sessions)],
    ['Best streak', `${milestones.streak} day${milestones.streak === 1 ? '' : 's'}`, `${DAILY_GOAL_SECONDS / 3600}h or more a day`],
    ['Asks after', favoriteThreshold !== null ? fmtThresholdMinutes(favoriteThreshold) : 'n/a', 'of silence, usually'],
  ]
  return (
    <section className="card" aria-label={`@${user.username}`}>
      <div className="carte-ami">
        <Avatar id={user.avatar} size={92} />
        <div><h2>@{user.username}</h2><p>{GRADE_NAMES[milestones.grade]}{depuis && `, friends since ${new Date(depuis).toLocaleDateString(APP_LOCALE, { month: 'short', day: 'numeric' })}`}</p></div>
        <GradeEmblem level={milestones.grade} width={112} />
      </div>
      <dl className="chiffres">{chiffres.map(([t, v, d]) => <div key={t}><dt>{t}</dt><dd>{v}</dd><small>{d}</small></div>)}</dl>
      <h3>Last 7 days</h3>
      <FocusPauseChart buckets={weekBuckets} />
      <h3>Badges</h3>
      <div className="medailles">
        {BADGES.map((badge) => { const tier = badgeTiers[badge.kind]; return <div key={badge.kind} className={`tier-c${tier}`}><BadgeMedal kind={badge.kind} tier={tier} small /><b>{badge.name}</b><small>{tierMaterial(tier)}</small></div> })}
      </div>
      <div className="retrait">
        {sur ? <><span>Remove @{user.username}?</span><button type="button" className="btn btn-ghost btn-sm" autoFocus onClick={() => setSur(false)}>Keep</button><button type="button" className="btn btn-danger btn-sm" disabled={removing} onClick={onRemove}>Remove</button></> : <button type="button" className="lien" onClick={() => setSur(true)}>Remove friend</button>}
      </div>
    </section>
  )
}
