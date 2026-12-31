import { useEffect, useMemo, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { getProfile, getRecentSessions, updateProfile } from '@/lib/sessions.functions'
import { applyTheme } from '@/lib/theme'
import { useSessionEngine } from '@/lib/session-engine'
import {
  APP_LOCALE,
  DAILY_GOAL_SECONDS,
  GRADE_NAMES,
  dailyBuckets,
  filterSince,
  fmtClock,
  fmtDuration,
  fmtPercent,
  startOfDay,
  summarize,
} from '@/lib/stats'
import {
  THEMES,
  isUnlocked,
  computeMilestones,
  mergeMilestones,
  normalizeMilestones,
} from '@/lib/rewards'
import { WorkPill, WorkRecap } from '@/components/Work'
import { GradeEmblem } from '@/components/GradeEmblem'

export const Route = createFileRoute('/_authenticated/app')({
  component: SessionPage,
})

function SessionPage() {
  const {
    active,
    focusSeconds,
    idleSeconds,
    nowTs,
    isIdle,
    idle,
    thresholdSeconds,
    starting,
    ending,
    handleStart,
    handleStop,
    handlePause,
  } = useSessionEngine()

  const getRecentSessionsFn = useServerFn(getRecentSessions)
  const sessionsQuery = useQuery({
    queryKey: ['sessions'],
    queryFn: () => getRecentSessionsFn(),
  })

  const getProfileFn = useServerFn(getProfile)
  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: () => getProfileFn(),
  })

  /* ---------------- grade badge ---------------- */

  // Best grade reached (persisted milestone high-water mark merged with the
  // current session data), same source of truth as Rewards and Friends.
  const grade = useMemo(() => {
    const stored = normalizeMilestones(profileQuery.data?.milestones)
    if (!sessionsQuery.data) return stored.grade
    return mergeMilestones(
      stored,
      computeMilestones(sessionsQuery.data, new Date(nowTs)),
    ).grade
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileQuery.data?.milestones, sessionsQuery.data])

  /* ---------------- today panel ---------------- */

  const today = useMemo(() => {
    const rows = sessionsQuery.data ?? []
    // The running session's row is already in the DB (with zero counters
    // until it ends); exclude it so the live values below aren't doubled.
    const todayRows = filterSince(rows, startOfDay(new Date(nowTs))).filter(
      (s) => s.id !== active?.id,
    )
    return summarize(todayRows)
  }, [sessionsQuery.data, nowTs, active?.id])

  const todayFocus = today.focus + focusSeconds
  const todayIdle = today.idle + idleSeconds
  const todaySessions = today.sessions + (active ? 1 : 0)
  const todayRatio = todayFocus > 0 ? todayIdle / todayFocus : 0
  const goalPct = Math.min(100, Math.round((todayFocus / DAILY_GOAL_SECONDS) * 100))

  /* ---------------- render ---------------- */

  const statusChip = !active ? (
    <span className="status-chip" role="status">
      <span className="status-dot" />
      Ready when you are
    </span>
  ) : isIdle ? (
    <span className="status-chip paused" role="status">
      <span className="status-dot" />
      Paused, the clock is frozen
    </span>
  ) : (
    <span className="status-chip running" role="status">
      <span className="status-dot" />
      Focusing since{' '}
      {new Date(active.startedAt).toLocaleTimeString(APP_LOCALE, { hour: 'numeric', minute: '2-digit' })}
    </span>
  )

  const reste = Math.max(0, DAILY_GOAL_SECONDS - todayFocus)

  const semaine = useMemo(() => dailyBuckets((sessionsQuery.data ?? []).filter((s) => s.id !== active?.id), 7, new Date(nowTs)), [sessionsQuery.data, active?.id, Math.floor(nowTs / 60000)])
  const barres = semaine.map((b, i) => (i === semaine.length - 1 ? b.focus + focusSeconds : b.focus))
  // Drawn by the minute: a bar that grows every second would never let the page rest
  const traits = barres.map((v) => Math.floor(v / 60) * 60)
  const haut = Math.max(DAILY_GOAL_SECONDS * 1.35, ...traits)

  /* ---------------- worlds, one tap away ---------------- */
  const [plateau, setPlateau] = useState<'monde' | 'fin' | null>(null)
  const [bilan, setBilan] = useState<{ id: string | null; focus: number; idle: number } | null>(null)
  // The light rises with this session: under the horizon at the start, fully up after two hours.
  // It stays where it got to while the summary is open.
  const light = Math.min(1, (active ? focusSeconds : (bilan?.focus ?? 0)) / DAILY_GOAL_SECONDS)
  useEffect(() => {
    const root = document.documentElement
    const next = light.toFixed(3)
    const before = root.style.getPropertyValue('--niveau')
    if (next === before) return
    root.dataset.pas = Math.abs(light - Number(before)) < 0.01 ? 'petit' : 'grand'
    root.style.setProperty('--niveau', next)
  }, [light])
  const updateProfileFn = useServerFn(updateProfile)
  const queryClient = useQueryClient()
  const jalons = useMemo(() => mergeMilestones(normalizeMilestones(profileQuery.data?.milestones), computeMilestones(sessionsQuery.data ?? [], new Date())), [profileQuery.data?.milestones, sessionsQuery.data])
  const theme = profileQuery.data?.theme ?? 'amber'
  const choisir = (id: string) => {
    applyTheme(id)
    queryClient.setQueryData(['profile'], (o: any) => (o ? { ...o, theme: id } : o))
    void updateProfileFn({ data: { theme: id } })
  }
  useEffect(() => {
    if (!plateau && !bilan) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setPlateau(null); setBilan(null) } }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [plateau, bilan])
  const terminer = async () => {
    const b = { id: active?.id ?? null, focus: focusSeconds, idle: idleSeconds }
    setPlateau(null)
    await handleStop()
    setBilan(b)
  }

  return (
    <div className={`scene${plateau === 'monde' ? ' choix' : ''}`}>
      <h1 className="hors-vue">Focus session</h1>
      <section className="cadran" aria-label="Current session">
        <div className="timer-top">
          <Link to="/rewards" className="grade-badge verre" title={`${GRADE_NAMES[grade]}, your current grade. Open Rewards.`}>
            <GradeEmblem level={grade} width={34} />
            <span className="gb-name">{GRADE_NAMES[grade]}</span>
          </Link>
          {statusChip}
        </div>
        <Roule texte={fmtClock(focusSeconds)} pause={isIdle} />
        <WorkPill />
      </section>

      <div className="poste">
        <section className="verre piece" data-verre="50" aria-label="Today">
          <h2>Today</h2>
          <div className="objectif">
            <GoalRing percent={goalPct} />
            <div>
              <strong>{fmtDuration(todayFocus)}</strong>
              <span>{reste > 0 ? `${fmtDuration(reste)} to your ${DAILY_GOAL_SECONDS / 3600}h goal` : `${DAILY_GOAL_SECONDS / 3600}h goal reached`}</span>
            </div>
          </div>
          <p className="ligne"><b>{fmtDuration(todayIdle)}</b> of pause, <b>{todaySessions}</b> session{todaySessions === 1 ? '' : 's'}</p>
        </section>

        <div className="commandes">
          {plateau === 'fin' ? (
            <div className="confirme verre" data-verre="60" role="group" aria-label="End this session?">
              <p>End here and keep <b>{fmtDuration(focusSeconds)}</b>?</p>
              <div>
                <button type="button" className="btn btn-ghost" autoFocus onClick={() => setPlateau(null)}>Keep going</button>
                <button type="button" className="btn btn-primary" onClick={() => void terminer()} disabled={ending}>End and save</button>
              </div>
            </div>
          ) : (
            <>
              <button type="button" className="rond" aria-expanded={plateau === 'monde'} onClick={() => setPlateau(plateau === 'monde' ? null : 'monde')}>
                <i className="verre" data-verre="34"><Glyphe d="M3 18.500 9 8.500l4 6 2.500-3.500 5.500 7.500zM16.500 6.500h.01" /></i>
                World
              </button>
              <button
                type="button"
                className={`rond principal${active ? ' marche' : ''}`}
                onClick={active ? handlePause : () => { setBilan(null); void handleStart() }}
                disabled={starting || (!!active && isIdle)}
              >
                <i className="verre" data-verre="60">
                  <svg className="tour" viewBox="0 0 132 132" aria-hidden="true">
                    <circle cx="66" cy="66" r="60" pathLength="60" />
                    <circle cx="66" cy="66" r="60" pathLength="60" className="avance" style={{ strokeDashoffset: 60 - (active ? focusSeconds % 60 || 60 : 0) }} />
                  </svg>
                  <em><Glyphe d={active ? 'M8.500 5.500v13M15.500 5.500v13' : 'M8.500 5.500v13l10-6.500z'} plein={!active} /></em>
                </i>
                {active ? 'Pause' : starting ? 'Starting…' : 'Start'}
              </button>
              <button type="button" className="rond" disabled={!active || ending} onClick={() => setPlateau('fin')}>
                <i className="verre" data-verre="34"><Glyphe d="M7.500 7.500h9v9h-9z" plein /></i>
                End
              </button>
            </>
          )}
        </div>

        <section className="verre piece" data-verre="50" aria-label="This week">
          <h2>This week</h2>
          <div className="barres" role="img" aria-label={semaine.map((b, i) => `${b.date.toLocaleDateString(APP_LOCALE, { weekday: 'long' })} ${fmtDuration(barres[i]!)}`).join(', ')}>
            <u style={{ bottom: `${(DAILY_GOAL_SECONDS / haut) * 100}%` }}><span>{DAILY_GOAL_SECONDS / 3600}h</span></u>
            {traits.map((v, i) => <span key={i} className={`${v >= DAILY_GOAL_SECONDS ? 'ok' : ''}${i === 6 ? ' auj' : ''}`}><i style={{ height: `${Math.max(2.5, (v / haut) * 100)}%` }} /></span>)}
          </div>
          <div className="jours" aria-hidden="true">{semaine.map((b, i) => <span key={i} className={i === 6 ? 'auj' : ''}>{b.date.toLocaleDateString(APP_LOCALE, { weekday: 'narrow' })}</span>)}</div>
        </section>
      </div>

      {plateau === 'monde' && (
        <div className="plateau verre" data-verre="54" role="group" aria-label="Choose a world">
          {THEMES.map((t) => {
            const libre = isUnlocked(t.condition, jalons)
            return (
              <button key={t.id} type="button" disabled={!libre} aria-pressed={theme === t.id} title={libre ? t.tagline : 'Locked, see Rewards'} onClick={() => choisir(t.id)}>
                <img src={`/fg/mini/${t.id}.webp`} alt="" />{t.name}
              </button>
            )
          })}
        </div>
      )}

      <p className="detector-note">
        {idle.support === 'native' && idle.permissionGranted ? (
          <>Watching your whole computer</>
        ) : idle.permissionRequired && !idle.permissionGranted ? (
          <>
            Watching this tab only.{' '}
            <button type="button" onClick={() => void idle.requestPermission()}>
              Watch the whole computer
            </button>
          </>
        ) : (
          <>Watching this tab only</>
        )}
        . Asks after{' '}
        <Link to="/settings">{thresholdSeconds % 60 === 0 ? `${thresholdSeconds / 60} min` : `${(thresholdSeconds / 60).toFixed(1)} min`}</Link>.
        {idle.error && <span style={{ color: 'var(--danger)' }}> {idle.error}</span>}
      </p>

      {bilan && !active && (
        <div className="modal-overlay" role="presentation" onClick={(e) => e.target === e.currentTarget && setBilan(null)}>
          <div className="modal bilan" data-verre="70" role="dialog" aria-modal="true" aria-labelledby="bilan-t">
            <GradeEmblem level={grade} width={132} />
            <h2 id="bilan-t">{fmtDuration(bilan.focus)}, kept</h2>
            <p className="modal-text">{reste > 0 ? `${fmtDuration(reste)} more today and you reach your goal.` : 'Today counts toward your grade.'}</p>
            <div className="pause-facts">
              <div><div className="label">Pause</div><div className="value">{fmtDuration(bilan.idle)}</div></div>
              <div><div className="label">Today</div><div className="value">{fmtDuration(todayFocus)}</div></div>
            </div>
            <WorkRecap session={bilan.id} />
            <button type="button" className="btn btn-primary btn-lg" autoFocus onClick={() => setBilan(null)}>Done</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Odometer digits: each one rolls to its new value instead of blinking. */
function Roule({ texte, pause }: { texte: string; pause: boolean }) {
  const c = [...texte]
  return (
    <div className={`timer-clock${pause ? ' paused' : ''}${c.length > 5 ? ' long' : ''}`} role="timer" aria-label={texte}>
      {c.map((x, i) => {
        const k = c.length - i
        return x === ':' ? (
          <span key={k} className="sep-t" aria-hidden="true"><i /><i /></span>
        ) : (
          <span key={k} className="chf" aria-hidden="true">
            <span style={{ transform: `translateY(${-10 * Number(x)}%)` }}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <i key={n}>{n}</i>)}
            </span>
          </span>
        )
      })}
    </div>
  )
}

function Glyphe({ d, plein }: { d: string; plein?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill={plein ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={plein ? 1.5 : 3.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
  )
}

const GOAL_R = 30
const GOAL_C = 2 * Math.PI * GOAL_R

function GoalRing({ percent }: { percent: number }) {
  return (
    <svg
      className="goal-ring"
      width="84"
      height="84"
      viewBox="0 0 84 84"
      role="img"
      aria-label={`${percent}% of the daily focus goal`}
    >
      <circle className="track" cx="42" cy="42" r={GOAL_R} fill="none" strokeWidth="7" />
      <circle
        className="fill"
        cx="42"
        cy="42"
        r={GOAL_R}
        fill="none"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={GOAL_C}
        strokeDashoffset={GOAL_C * (1 - percent / 100)}
        transform="rotate(-90 42 42)"
      />
      <text x="42" y="42" textAnchor="middle" dominantBaseline="central" fontSize="17">
        {percent}%
      </text>
    </svg>
  )
}
