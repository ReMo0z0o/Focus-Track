import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { useWork } from '@/lib/work-context'
import { CoachPrompts } from '@/components/CoachPrompts'
import { useSessionEngine } from '@/lib/session-engine'
import { forgetUnsaved } from '@/lib/unsaved'
import { deleteSession, getRecentSessions } from '@/lib/sessions.functions'
import {
  APP_LOCALE,
  SESSION_LIST_DAYS,
  addDays,
  canDeleteSession,
  concentrationSeries,
  favoriteIdleThreshold,
  fmtThresholdMinutes,
  dailyBuckets,
  dayKey,
  filterSince,
  fmtDuration,
  fmtPercent,
  hourlyBuckets,
  periodStart,
  startOfDay,
  summarize,
} from '@/lib/stats'
import type { Period, SessionRow } from '@/lib/stats'
import { ConcentrationChart, FocusPauseChart } from '@/components/charts'
import type { StackedBucket } from '@/components/charts'
import { GradeBadges } from '@/components/GradeBadges'
import { useToast } from '@/components/Toaster'

const PERIODS: { key: Period; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
]

const CONCENTRATION_DAYS: Record<Period, number> = {
  day: 7,
  week: 14,
  month: 30,
}

export function StatsView() {
  const toast = useToast().toast
  const queryClient = useQueryClient()
  const getRecentSessionsFn = useServerFn(getRecentSessions)
  const deleteSessionFn = useServerFn(deleteSession)

  const { removeSession } = useWork()

  const [period, setPeriod] = useState<Period>('week')

  const sessionsQuery = useQuery({
    queryKey: ['sessions'],
    queryFn: () => getRecentSessionsFn(),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSessionFn({ data: { id } }),
    onSuccess: (_, id) => {
      removeSession(id)
      forgetUnsaved(id) // deleted on purpose: never write it back
      void queryClient.invalidateQueries({ queryKey: ['sessions'] })
      toast('Session deleted')
    },
    onError: (err) =>
      toast(
        err instanceof Error && err.message
          ? err.message
          : 'Could not delete the session.',
        'error',
      ),
  })

  const sessions = sessionsQuery.data ?? []
  const now = new Date()

  const inPeriod = useMemo(
    () => filterSince(sessions, periodStart(period, now)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessions, period],
  )

  const totals = useMemo(() => summarize(inPeriod), [inPeriod])

  const concentrationPoints = useMemo(
    () => concentrationSeries(sessions, CONCENTRATION_DAYS[period], now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessions, period],
  )

  const stackedBuckets = useMemo<StackedBucket[]>(() => {
    if (period === 'day') {
      return hourlyBuckets(inPeriod, now).map((b) => ({
        label: `${b.hour}h`,
        detail: `${b.hour}:00 to ${b.hour + 1}:00`,
        focus: b.focus,
        idle: b.idle,
      }))
    }
    const days = period === 'week' ? 7 : 30
    return dailyBuckets(inPeriod, days, now).map((b) => ({
      label:
        days === 7
          ? b.date.toLocaleDateString(APP_LOCALE, { weekday: 'short' })
          : `${b.date.getDate()}`,
      detail: b.date.toLocaleDateString(APP_LOCALE, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      focus: b.focus,
      idle: b.idle,
      sessions: b.sessions.length,
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inPeriod, period])

  // Always on screen, whatever period is selected.
  const sessionCounts = useMemo(
    () => ({
      today: filterSince(sessions, startOfDay(now)).length,
      week: filterSince(sessions, periodStart('week', now)).length,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessions],
  )

  const favoriteThreshold = useMemo(
    () => favoriteIdleThreshold(sessions),
    [sessions],
  )

  if (sessionsQuery.isLoading) {
    return (
      <div className="loading-screen">
        <span className="spinner" aria-hidden="true" />
        Crunching your numbers…
      </div>
    )
  }

  if (sessionsQuery.isError) {
    return (
      <div className="chart-empty">
        Couldn't load your sessions.{' '}
        <button
          type="button"
          style={{ color: 'var(--accent-strong)', textDecoration: 'underline' }}
          onClick={() => void sessionsQuery.refetch()}
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <div>
      <div className="stats-header-row">
        <div>
          <h1 className="page-title">Statistics</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Focus vs. pause, honestly accounted.
          </p>
        </div>
        <div className="seg-control" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              className={period === p.key ? 'active' : ''}
              onClick={() => setPeriod(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* period totals */}
      <div className="tile-grid">
        <div className="tile">
          <div className="tile-label">Focus</div>
          <div className="tile-value accent">{fmtDuration(totals.focus)}</div>
        </div>
        <div className="tile">
          <div className="tile-label">Pause</div>
          <div className="tile-value pause">{fmtDuration(totals.idle)}</div>
        </div>
        <div className="tile">
          <div className="tile-label">Sessions</div>
          <div className="tile-value">{totals.sessions}</div>
          <div className="tile-hint">
            {sessionCounts.today} today · {sessionCounts.week} in 7 days
          </div>
        </div>
        <div className="tile">
          <div className="tile-label">Pause / focus</div>
          <div className="tile-value">{fmtPercent(totals.ratio)}</div>
          <div className="tile-hint">lower is better</div>
        </div>
        <div className="tile">
          <div className="tile-label">Concentration</div>
          <div className="tile-value">{totals.concentration}</div>
          <div className="tile-hint">avg run vs 2h target</div>
        </div>
        <div className="tile">
          <div className="tile-label">Idle threshold</div>
          <div className="tile-value">
            {favoriteThreshold !== null
              ? fmtThresholdMinutes(favoriteThreshold)
              : 'n/a'}
          </div>
          <div className="tile-hint">
            {favoriteThreshold !== null
              ? 'most used · last 3 worked days (2h+)'
              : 'needs worked days with 2h+ of focus'}
          </div>
        </div>
      </div>

      {/* charts */}
      <div className="charts-grid">
        <div className="card">
          <h2 className="card-title">
            Concentration, last {CONCENTRATION_DAYS[period]} days
          </h2>
          <ConcentrationChart points={concentrationPoints} />
        </div>
        <div className="card">
          <h2 className="card-title">
            Focus vs pause, {' '}
            {period === 'day' ? 'today by hour' : period === 'week' ? 'last 7 days' : 'last 30 days'}
          </h2>
          <FocusPauseChart buckets={stackedBuckets} />
        </div>
      </div>

      <CoachPrompts onStats />

      <GradeBadges sessions={sessions} now={now} />

      <SessionList
        sessions={sessions}
        now={now}
        onDelete={(id) => deleteMutation.mutate(id)}
        deletingId={deleteMutation.isPending ? (deleteMutation.variables ?? null) : null}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Session list                                                        */
/* ------------------------------------------------------------------ */

function SessionList({
  sessions,
  now,
  onDelete,
  deletingId,
}: {
  sessions: SessionRow[]
  now: Date
  onDelete: (id: string) => void
  deletingId: string | null
}) {
  // The running session is ended from its timer, not deleted from here.
  const runningId = useSessionEngine().active?.id
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  // Only the recent past is listed — older rows live on in the charts.
  const recent = useMemo(
    () => filterSince(sessions, addDays(startOfDay(now), -(SESSION_LIST_DAYS - 1))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessions],
  )

  const groups = useMemo(() => {
    const byDay = new Map<string, { label: string; rows: SessionRow[] }>()
    const todayKey = dayKey(startOfDay(now))
    const yesterdayKey = dayKey(new Date(startOfDay(now).getTime() - 86_400_000))
    for (const s of recent) {
      const d = new Date(s.started_at)
      const key = dayKey(d)
      if (!byDay.has(key)) {
        const label =
          key === todayKey
            ? 'Today'
            : key === yesterdayKey
              ? 'Yesterday'
              : d.toLocaleDateString(APP_LOCALE, {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                })
        byDay.set(key, { label, rows: [] })
      }
      byDay.get(key)!.rows.push(s)
    }
    return [...byDay.values()]
  }, [recent, now])

  if (recent.length === 0) {
    return (
      <div className="card mt-3">
        <h2 className="card-title">Sessions</h2>
        <div className="chart-empty">
          {sessions.length === 0
            ? 'No sessions yet. Start one from the Session page.'
            : `Nothing in the last ${SESSION_LIST_DAYS} days, older sessions still count in the charts above.`}
        </div>
      </div>
    )
  }

  return (
    <div className="session-table">
      <h2 className="card-title mt-3">
        Sessions ({recent.length})
        <span className="session-scope">
          last {SESSION_LIST_DAYS} days · deletable for 24h after they end
        </span>
      </h2>
      {groups.map((g) => (
        <div key={g.label}>
          <div className="day-group-label">{g.label}</div>
          {g.rows.map((s) => (
            <div key={s.id} className="session-row">
              <span className="time">
                {new Date(s.started_at).toLocaleTimeString(APP_LOCALE, {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              <span className="metric focus">
                {fmtDuration(s.focus_seconds)}
                <small>focus</small>
              </span>
              <span className="metric pause">
                {fmtDuration(s.idle_seconds)}
                <small>pause</small>
              </span>
              <span className="resumes">
                {s.ended_at === null
                  ? 'in progress'
                  : `${s.resumes_count} resume${s.resumes_count === 1 ? '' : 's'}`}
              </span>
              <span className="spacer" />
              {s.id === runningId ? null : !canDeleteSession(s, now) ? (
                <span
                  className="row-locked"
                  title={`Sessions can only be deleted within 24 hours of ending.`}
                >
                  locked
                </span>
              ) : confirmingId === s.id ? (
                <>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={deletingId === s.id}
                    autoFocus
                    onClick={() => {
                      onDelete(s.id)
                      setConfirmingId(null)
                    }}
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setConfirmingId(null)}
                  >
                    Keep
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={deletingId === s.id}
                  onClick={() => setConfirmingId(s.id)}
                >
                  {deletingId === s.id ? 'Deleting…' : 'Delete'}
                </button>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
