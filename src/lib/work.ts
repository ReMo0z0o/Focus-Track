import type { Place, Study, WorkKind } from './supcourses'

/**
 * What the focus time is spent on. The clock knows nothing about it: this
 * cuts its focus seconds into periods, one per subject, that SupCourses stores.
 */

export interface Subject {
  kind: WorkKind
  id: string
  title: string
  /** Where it sits: "Statistics, 3. Inference". Empty for a course. */
  path: string
  color: string | null
}

export interface Period {
  id: string
  session: string
  kind: WorkKind
  target: string
  title: string
  color: string | null
  startedAt: string
  /** Value of the focus clock when this period began. */
  base: number
  seconds: number
  /** Seconds SupCourses already has. */
  sent: number
}

export interface WorkState {
  subject: Subject | null
  current: Period | null
  /** Finished periods not stored yet. */
  pending: Period[]
  /** Focus clock up to which this session is already accounted for. */
  mark: { session: string; upTo: number } | null
  /** Deleted FocusGuard sessions whose time must go too. */
  removed: string[]
  /** This session, subject by subject, for the summary. */
  recap: { session: string; items: { target: string; title: string; color: string | null; seconds: number }[] } | null
}

export const EMPTY_WORK: WorkState = { subject: null, current: null, pending: [], mark: null, removed: [], recap: null }

/** Below this, time spent before choosing simply belongs to the subject. */
export const LEEWAY = 60
/** Shorter periods are a misclick, not work. */
export const SHORTEST = 5
const LONGEST = 86_400

const measure = (p: Period, clock: number) => ({ ...p, seconds: Math.min(LONGEST, Math.max(0, clock - p.base)) })

/** Ends the running period where it stands. */
export function close(state: WorkState): WorkState {
  const p = state.current
  if (!p) return state
  // Already sent, even if it shrank since: SupCourses must hear the final value
  const kept = p.seconds >= SHORTEST || p.sent > 0
  const items = state.recap?.session === p.session ? state.recap.items : []
  const known = items.find((i) => i.target === p.target)
  return {
    ...state,
    current: null,
    pending: kept && p.seconds !== p.sent ? [...state.pending, p] : state.pending,
    mark: { session: p.session, upTo: kept ? p.base + p.seconds : p.base },
    recap: {
      session: p.session,
      items: !kept
        ? items
        : known
          ? items.map((i) => (i === known ? { ...i, seconds: i.seconds + p.seconds } : i))
          : [...items, { target: p.target, title: p.title, color: p.color, seconds: p.seconds }],
    },
  }
}

/** Brings the periods in line with the clock and the chosen subject. */
export function advance(
  state: WorkState,
  session: { id: string; startedAt: number },
  clock: number,
  now: number,
  options: { includePast?: boolean; newId: () => string },
): WorkState {
  let s = state
  // Left over from a session that ended without us
  if (s.current && s.current.session !== session.id) s = close(s)
  if (s.mark?.session !== session.id) s = { ...s, mark: { session: session.id, upTo: 0 }, recap: { session: session.id, items: [] } }
  if (s.current) {
    s = { ...s, current: measure(s.current, clock) }
    if (!s.subject || s.subject.id !== s.current!.target || s.subject.kind !== s.current!.kind) s = close(s)
  }
  if (!s.current && s.subject) {
    // The clock can step back a little when a pause is confirmed late
    const upTo = Math.min(s.mark!.upTo, clock)
    const past = clock - upTo
    const base = options.includePast || past < LEEWAY ? upTo : clock
    const started = base === 0 ? session.startedAt : now - (clock - base) * 1000
    s = {
      ...s,
      current: {
        id: options.newId(),
        session: session.id,
        kind: s.subject.kind,
        target: s.subject.id,
        title: s.subject.title,
        color: s.subject.color,
        startedAt: new Date(started).toISOString(),
        base,
        seconds: clock - base,
        sent: 0,
      },
    }
  }
  return s
}

/** Focus seconds of this session that belong to nothing yet. */
export const unassigned = (state: WorkState, sessionId: string | undefined, clock: number) =>
  !sessionId || state.current ? 0 : Math.max(0, clock - (state.mark?.session === sessionId ? state.mark.upTo : 0))

/* ---------------- finding subjects in the study plan ---------------- */

export function subjectOf(study: Study, kind: WorkKind, id: string): Subject | null {
  if (kind === 'task') {
    const task = study.tasks.find((t) => t.id === id)
    if (!task) return null
    const place = deepest(study, task)
    return {
      kind,
      id,
      title: task.title,
      path: place ? [place.path, place.title].filter(Boolean).join(', ') : '',
      color: place?.color ?? null,
    }
  }
  for (const course of study.courses) {
    if (kind === 'course' && course.id === id) return { kind, id, title: course.title, path: '', color: course.color }
    for (const [i, chapter] of course.chapters.entries()) {
      const title = `${i + 1}. ${chapter.title}`
      if (kind === 'chapter' && chapter.id === id) return { kind, id, title, path: course.title, color: course.color }
      const j = kind === 'subchapter' ? chapter.subchapters.findIndex((s) => s.id === id) : -1
      if (j >= 0)
        return { kind, id, title: `${i + 1}.${j + 1} ${chapter.subchapters[j]!.title}`, path: `${course.title}, ${title}`, color: course.color }
    }
  }
  return null
}

/** The most precise thing a task or a planned session points to. */
export function deepest(study: Study, p: Place): Subject | null {
  return (
    (p.task_id ? subjectOf(study, 'task', p.task_id) : null) ??
    (p.subchapter_id ? subjectOf(study, 'subchapter', p.subchapter_id) : null) ??
    (p.chapter_id ? subjectOf(study, 'chapter', p.chapter_id) : null) ??
    (p.course_id ? subjectOf(study, 'course', p.course_id) : null)
  )
}

/** Everything that can be worked on, in order. */
export function allSubjects(study: Study): Subject[] {
  const list: Subject[] = []
  const add = (kind: WorkKind, id: string) => {
    const s = subjectOf(study, kind, id)
    if (s) list.push(s)
  }
  for (const course of study.courses) {
    add('course', course.id)
    for (const chapter of course.chapters) {
      add('chapter', chapter.id)
      for (const sub of chapter.subchapters) add('subchapter', sub.id)
    }
  }
  for (const task of study.tasks) add('task', task.id)
  return list
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
export function search(subjects: Subject[], query: string): Subject[] {
  const words = plain(query).split(/\s+/).filter(Boolean)
  return subjects.filter((s) => {
    const text = plain(`${s.title} ${s.path}`)
    return words.every((w) => text.includes(w))
  })
}
