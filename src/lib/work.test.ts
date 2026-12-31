import { describe, expect, it } from 'vitest'
import { EMPTY_WORK, advance, close, search, allSubjects, deepest, subjectOf, unassigned } from './work'
import type { Subject, WorkState } from './work'
import type { Study } from './supcourses'

const A: Subject = { kind: 'chapter', id: 'a', title: '1. A', path: 'Course', color: null }
const B: Subject = { kind: 'task', id: 'b', title: 'B', path: '', color: null }
const session = { id: 's1', startedAt: 1_000_000 }
let n = 0
const step = (s: WorkState, clock: number, includePast = false, on = session) =>
  advance(s, on, clock, 1_000_000 + clock * 1000, { includePast, newId: () => `p${++n}` })

describe('work periods', () => {
  it('counts a session on the subject chosen before it starts', () => {
    let s = step({ ...EMPTY_WORK, subject: A }, 0)
    s = close(step(s, 1500))
    expect(s.pending.map((p) => [p.target, p.seconds])).toEqual([['a', 1500]])
    expect(s.pending[0]!.startedAt).toBe(new Date(session.startedAt).toISOString())
  })

  it('splits the time when the subject changes, with nothing lost or doubled', () => {
    let s = step({ ...EMPTY_WORK, subject: A }, 0)
    s = step(s, 600)
    s = step({ ...s, subject: B }, 600)
    s = close(step(s, 1000))
    expect(s.pending.map((p) => [p.target, p.seconds])).toEqual([['a', 600], ['b', 400]])
    expect(s.recap!.items.map((i) => i.seconds)).toEqual([600, 400])
  })

  it('keeps earlier time apart unless asked', () => {
    const late = step(EMPTY_WORK, 900)
    expect(unassigned(late, 's1', 900)).toBe(900)
    expect(step({ ...late, subject: A }, 900).current!.seconds).toBe(0)
    expect(step({ ...late, subject: A }, 900, true).current!.seconds).toBe(900)
    // A few seconds to pick a subject are not worth a question
    expect(step({ ...EMPTY_WORK, subject: A }, 40).current!.seconds).toBe(40)
  })

  it('stops counting when the subject is cleared, then starts again from there', () => {
    let s = step(step({ ...EMPTY_WORK, subject: A }, 0), 300)
    s = step({ ...s, subject: null }, 300)
    s = step(s, 800)
    expect(s.current).toBeNull()
    expect(unassigned(s, 's1', 800)).toBe(500)
    s = close(step(step({ ...s, subject: A }, 800, true), 900))
    expect(s.pending.reduce((sum, p) => sum + p.seconds, 0)).toBe(900)
    expect(s.recap!.items).toHaveLength(1)
  })

  it('gives a misclick back to the next subject', () => {
    let s = step(step({ ...EMPTY_WORK, subject: A }, 0), 3)
    s = step({ ...s, subject: B }, 3)
    s = close(step(s, 200))
    expect(s.pending.map((p) => [p.target, p.seconds])).toEqual([['b', 200]])
  })

  it('has nothing left to send when the last minute already went', () => {
    let s = step(step({ ...EMPTY_WORK, subject: A }, 0), 300)
    s = close({ ...s, current: { ...s.current!, sent: 300 } })
    expect(s.pending).toEqual([])
    expect(s.recap!.items[0]!.seconds).toBe(300)
  })

  it('corrects a value sent too high before a late pause', () => {
    let s = step(step({ ...EMPTY_WORK, subject: A }, 0), 60)
    s = close(step({ ...s, current: { ...s.current!, sent: 60 } }, 2))
    expect(s.pending.map((p) => p.seconds)).toEqual([2])
  })

  it('closes what an older session left behind', () => {
    let s = step(step({ ...EMPTY_WORK, subject: A }, 0), 700)
    s = step(s, 0, false, { id: 's2', startedAt: 9_000_000 })
    expect(s.pending.map((p) => [p.session, p.seconds])).toEqual([['s1', 700]])
    expect(s.current).toMatchObject({ session: 's2', seconds: 0 })
  })

  it('follows the clock when a late pause takes focus time back', () => {
    let s = step(step({ ...EMPTY_WORK, subject: A }, 0), 130)
    s = step(s, 75)
    expect(s.current!.seconds).toBe(75)
  })
})

const study: Study = {
  ready: true,
  sessions: [],
  courses: [
    {
      id: 'c', title: 'Économie', color: '#123456',
      chapters: [{ id: 'h', title: 'Élasticité', done: false, subchapters: [{ id: 'u', title: 'Prix', done: false }] }],
    },
  ],
  tasks: [
    { id: 't', title: 'Refaire 1.1', due: null, priority: 'high', course_id: null, chapter_id: null, subchapter_id: 'u' },
    { id: 'l', title: 'Livres', due: null, priority: 'low', course_id: null, chapter_id: null, subchapter_id: null },
  ],
}

describe('subjects', () => {
  it('names a subject with its place', () => {
    expect(subjectOf(study, 'subchapter', 'u')).toMatchObject({ title: '1.1 Prix', path: 'Économie, 1. Élasticité', color: '#123456' })
    expect(subjectOf(study, 'task', 't')).toMatchObject({ path: 'Économie, 1. Élasticité, 1.1 Prix', color: '#123456' })
    expect(subjectOf(study, 'task', 'l')).toMatchObject({ path: '', color: null })
    expect(subjectOf(study, 'course', 'gone')).toBeNull()
  })
  it('falls back to the chapter when a planned task is already done', () => {
    expect(deepest(study, { course_id: 'c', chapter_id: 'h', subchapter_id: null, task_id: 'done' })?.id).toBe('h')
  })
  it('searches without accents, in the place too', () => {
    expect(search(allSubjects(study), 'elasticite').map((s) => s.id)).toEqual(['h', 'u', 't'])
    expect(search(allSubjects(study), 'eco refaire').map((s) => s.id)).toEqual(['t'])
  })
})
