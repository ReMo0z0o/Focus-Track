import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useSessionEngine } from '@/lib/session-engine'
import { useWork } from '@/lib/work-context'
import { APP_LOCALE, fmtDuration } from '@/lib/stats'
import { LEEWAY, allSubjects, deepest, search, subjectOf } from '@/lib/work'
import type { Subject } from '@/lib/work'

const Dot = ({ color }: { color: string | null }) => <i className="pastille" style={{ background: color ?? 'var(--text-faint)' }} aria-hidden="true" />

const Chevron = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
)

/** Under the clock: what this time is for. Only for those who connected SupCourses. */
export function WorkPill() {
  const { subject, linked, expired, setPicking } = useWork()
  if (!linked && !expired) return null
  return (
    <button type="button" className="sujet verre" data-verre="34" aria-haspopup="dialog" onClick={() => setPicking(true)}>
      {subject ? (
        <>
          <Dot color={subject.color} />
          <span>
            <b>{subject.title}</b>
            {(expired || subject.path) && <small>{expired ? 'Reconnect SupCourses to save this time' : subject.path}</small>}
          </span>
        </>
      ) : (
        <span><b>What are you working on?</b></span>
      )}
      <Chevron />
    </button>
  )
}

const hour = (minutes: number) =>
  new Date(2027, 0, 1, Math.floor(minutes / 60), minutes % 60).toLocaleTimeString(APP_LOCALE, { hour: 'numeric', minute: '2-digit' })
const day = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  const on = new Date(y!, m! - 1, d!)
  const now = new Date()
  const left = Math.round((on.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000)
  return left < 0 ? 'Late' : left === 0 ? 'Today' : left === 1 ? 'Tomorrow' : on.toLocaleDateString(APP_LOCALE, { month: 'short', day: 'numeric' })
}

/** Choosing a course, chapter, subchapter or task from SupCourses. */
export function WorkPicker() {
  const { picking } = useWork()
  return picking ? <Picker /> : null
}

function Picker() {
  const work = useWork()
  const { linked, study, loading, failed, subject, unassigned, setPicking } = work
  const { active } = useSessionEngine()
  const [query, setQuery] = useState('')
  const [past, setPast] = useState(true)
  const [open, setOpen] = useState<string[]>([])
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setPicking(false)
      }
      if (e.key !== 'Tab') return
      const all = [...(box.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input,a[href]') ?? [])]
      const edge = e.shiftKey ? all[0] : all[all.length - 1]
      if (document.activeElement === edge) {
        e.preventDefault()
        ;(e.shiftKey ? all[all.length - 1] : all[0])?.focus()
      }
    }
    addEventListener('keydown', onKey, true)
    return () => {
      removeEventListener('keydown', onKey, true)
      before?.focus()
    }
  }, [setPicking])
  useEffect(() => {
    // A finger should not raise the keyboard before seeing the list
    const el = box.current?.querySelector<HTMLElement>(matchMedia('(pointer: fine)').matches ? 'input[type=search], .btn-primary' : 'button')
    el?.focus()
  }, [linked, !!study])

  const found = useMemo(() => (study && query.trim() ? search(allSubjects(study), query).slice(0, 40) : null), [study, query])
  const planned = useMemo(() => {
    const seen = new Set<string>()
    return (study?.sessions ?? []).flatMap((s) => {
      const on = deepest(study!, s)
      if (!on || seen.has(on.id)) return []
      seen.add(on.id)
      return [{ on, start: s.start, title: s.title }]
    })
  }, [study])
  const due = useMemo(
    () =>
      [...(study?.tasks ?? [])]
        .filter((t) => t.due)
        .sort((a, b) => a.due!.localeCompare(b.due!))
        .slice(0, 5),
    [study],
  )
  const loose = (study?.tasks ?? []).filter((t) => !t.due && !t.course_id && !t.chapter_id && !t.subchapter_id)

  const late = !!active && unassigned >= LEEWAY
  const pick = (s: Subject) => work.choose(s, late && past)
  const row = (s: Subject, end?: ReactNode, name = s.title, place = s.path) => (
    <button key={`${s.kind}${s.id}`} type="button" className="ligne-sujet" aria-pressed={subject?.id === s.id} onClick={() => pick(s)}>
      <Dot color={s.color} />
      <span><b>{name}</b>{place && <small>{place}</small>}</span>
      {end && <em>{end}</em>}
    </button>
  )
  const fold = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const branch = (s: Subject, level: number, inside: ReactNode[]) => {
    const on = open.includes(s.id)
    return (
      <div key={s.id} className="branche" data-niveau={level}>
        <div>
          {row(s, undefined, s.title, '')}
          {inside.length > 0 && (
            <button type="button" className={`deplie${on ? ' ouvert' : ''}`} aria-expanded={on} aria-label={`${on ? 'Hide' : 'Show'} what is in ${s.title}`} onClick={() => fold(s.id)}><Chevron /></button>
          )}
        </div>
        {on && inside}
      </div>
    )
  }
  // A task is listed once, at its most precise place
  const tasksAt = (key: 'course_id' | 'chapter_id' | 'subchapter_id', id: string) =>
    study!.tasks
      .filter((t) => t[key] === id && (key === 'subchapter_id' || !t.subchapter_id) && (key !== 'course_id' || !t.chapter_id))
      .map((t) => subjectOf(study!, 'task', t.id)!)
      .map((s) => <div key={s.id} className="branche est-tache"><div>{row(s, undefined, s.title, '')}</div></div>)

  return (
    <div className="modal-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setPicking(false)}>
      <div className="modal choisir" data-verre="70" role="dialog" aria-modal="true" aria-labelledby="choisir-t" ref={box}>
        <header>
          <h2 id="choisir-t">{linked ? 'What are you working on?' : 'Count your time by course'}</h2>
          <button type="button" className="fermer" aria-label="Close" onClick={() => setPicking(false)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        {!linked ? (
          <div className="relier">
            <p className="modal-text">
              {work.expired
                ? 'SupCourses asks you to sign in again. The time you worked is kept here and will be sent right after.'
                : 'Pick the course, chapter or task you work on, and find the time you spent on it in SupCourses. It is optional: FocusGuard works the same without it.'}
            </p>
            <button type="button" className="btn btn-primary btn-lg" onClick={work.connect}>{work.expired ? 'Reconnect SupCourses' : 'Connect SupCourses'}</button>
            <p className="modal-hint">
              A SupCourses window opens so you can say yes. No account there yet?{' '}
              <a href="https://www.supcourses.com/en" target="_blank" rel="noopener">See SupCourses</a>
            </p>
          </div>
        ) : !study ? (
          <div className="relier">
            {failed && !loading ? (
              <>
                <p className="modal-text">SupCourses did not answer. Your time is still counted here.</p>
                <button type="button" className="btn btn-primary" onClick={work.reload}>Try again</button>
              </>
            ) : (
              <p className="modal-text" role="status">Opening your courses…</p>
            )}
          </div>
        ) : (
          <>
            {study.courses.length + study.tasks.length > 0 && (
              <input className="input" type="search" placeholder="Search a course, chapter or task" aria-label="Search a course, chapter or task" value={query} onChange={(e) => setQuery(e.target.value)} />
            )}
            {late && (
              <label className="avant">
                <input type="checkbox" checked={past} onChange={(e) => setPast(e.target.checked)} />
                Also count the {fmtDuration(unassigned)} already done in this session
              </label>
            )}
            <div className="liste">
              {found ? (
                found.length ? found.map((s) => row(s)) : <p className="modal-text">Nothing with these words in SupCourses.</p>
              ) : (
                <>
                  {planned.length > 0 && <h3>In your timetable today</h3>}
                  {planned.map(({ on, start, title }) => row(on, hour(start), title))}
                  {due.length > 0 && <h3>Due next</h3>}
                  {due.map((t) => row(subjectOf(study, 'task', t.id)!, day(t.due!)))}
                  {study.courses.length > 0 && <h3>Your courses</h3>}
                  {study.courses.map((c) =>
                    branch(subjectOf(study, 'course', c.id)!, 0, [
                      ...c.chapters.map((h) =>
                        branch(subjectOf(study, 'chapter', h.id)!, 1, [
                          ...h.subchapters.map((s) => branch(subjectOf(study, 'subchapter', s.id)!, 2, tasksAt('subchapter_id', s.id))),
                          ...tasksAt('chapter_id', h.id),
                        ]),
                      ),
                      ...tasksAt('course_id', c.id),
                    ]),
                  )}
                  {loose.length > 0 && <h3>Tasks without a course</h3>}
                  {loose.map((t) => row(subjectOf(study, 'task', t.id)!))}
                  {!study.courses.length && !study.tasks.length && (
                    <p className="modal-text">Your SupCourses account is empty. Add a course there, then come back here.</p>
                  )}
                </>
              )}
            </div>
            {subject && (
              <footer>
                <button type="button" className="lien" onClick={() => work.choose(null)}>Work without a subject</button>
              </footer>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/** In Settings: the only place that offers the link to someone who did not ask. */
export function WorkSettings() {
  const { linked, expired, connect, disconnect, habits, shareHabits } = useWork()
  const [busy, setBusy] = useState(false)
  return (
    <section className="card liaison">
      <div className="toggle-text">
        <h2 className="card-title">SupCourses</h2>
        <div className="t-sub">
          {linked
            ? 'Connected. Pick what you work on under the clock, and the time shows up in SupCourses.'
            : expired
              ? 'SupCourses asks you to sign in again. Your time is kept here until then.'
              : 'Optional. If you plan your studies in SupCourses, connect it to see your time by course, chapter and task there.'}
        </div>
      </div>
      {linked ? (
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setBusy(true); void disconnect().finally(() => setBusy(false)) }}>Disconnect</button>
      ) : (
        <button type="button" className="btn btn-ghost" onClick={connect}>{expired ? 'Reconnect' : 'Connect'}</button>
      )}
      {linked && (
        <div className="toggle-row partage">
          <div className="toggle-text">
            <div className="t-label">Share how you work with your study coach</div>
            <div className="t-sub">
              {habits
                ? 'Your sessions go to SupCourses: when, focus and pauses. The AI coach you connected there can use them to help you plan.'
                : 'Off. Your coach only sees the time spent on each course, not your pauses or your concentration.'}
            </div>
          </div>
          <label className="switch"><input type="checkbox" checked={habits} onChange={(e) => shareHabits(e.target.checked)} aria-label="Share how you work with your study coach" /><span className="track-el" /><span className="thumb" /></label>
        </div>
      )}
    </section>
  )
}

/** In the end-of-session summary: where the time went. */
export function WorkRecap({ session }: { session: string | null }) {
  const { recap, linked, waiting } = useWork()
  if (!session || recap?.session !== session || !recap.items.length) return null
  return (
    <div className="recap">
      <ul>
        {recap.items.map((i) => <li key={i.target}><Dot color={i.color} /><span>{i.title}</span><b>{fmtDuration(i.seconds)}</b></li>)}
      </ul>
      <p>{linked && !waiting ? 'Saved in SupCourses' : linked ? 'Sending to SupCourses…' : 'Kept here until you reconnect SupCourses'}</p>
    </div>
  )
}
