/**
 * The link with SupCourses, the study planner of the same family. Its accounts
 * and database are separate, so FocusGuard signs in there like any other app:
 * OAuth 2.1 with PKCE, in a popup so a running session is never interrupted.
 */

import { agreeOnLink } from '@/lib/habits'
import type { History } from '@/lib/habits'

export const SITE = (import.meta.env.VITE_SUPCOURSES_URL as string | undefined) || 'https://www.supcourses.com'
/** Public id of FocusGuard at SupCourses. Not a secret. */
const CLIENT_ID = 'e514fad3-5935-4f1e-8cb4-70758cce2ab6'
const TOKENS = 'focusguard.supcourses.v1:'
const ASKED = 'focusguard.supcourses.asked'
const WANTED = 'focusguard.supcourses.wanted'
const ASKED_MAX_AGE_MS = 15 * 60 * 1000

export type WorkKind = 'course' | 'chapter' | 'subchapter' | 'task'

export interface Place {
  course_id: string | null
  chapter_id: string | null
  subchapter_id: string | null
  task_id?: string | null
}
export interface StudySubchapter { id: string; title: string; done: boolean }
export interface StudyChapter { id: string; title: string; done: boolean; subchapters: StudySubchapter[] }
export interface StudyCourse { id: string; title: string; color: string | null; chapters: StudyChapter[] }
export interface StudyTask extends Place { id: string; title: string; due: string | null; priority: string }
export interface StudySession extends Place { title: string; start: number; duration: number }
export interface Study {
  /** False while SupCourses cannot store time yet. */
  ready: boolean
  courses: StudyCourse[]
  tasks: StudyTask[]
  sessions: StudySession[]
}

interface Tokens { access: string; refresh: string; expiresAt: number }

/** SupCourses answered with an error code, or did not answer ('offline'). */
export class SupCoursesError extends Error {
  constructor(public code: 'signed_out' | 'gone' | 'invalid' | 'offline') {
    super(code)
  }
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)))
const redirectUri = () => `${location.origin}/supcourses`

function readTokens(userId: string): Tokens | null {
  try {
    const t = JSON.parse(localStorage.getItem(TOKENS + userId) ?? 'null') as Tokens | null
    return t && typeof t.access === 'string' && typeof t.refresh === 'string' ? t : null
  } catch {
    return null
  }
}

export const isLinked = (userId: string) => readTokens(userId) !== null
export const unlink = (userId: string) => localStorage.removeItem(TOKENS + userId)
/** On sign-out: the next person on this computer must not write to this account. */
export function unlinkEveryone() {
  for (const key of Object.keys(localStorage)) if (key.startsWith(TOKENS)) localStorage.removeItem(key)
}
export const isLinkKey = (key: string | null) => key === null || key.startsWith(TOKENS)

/** Opens SupCourses to ask for access. Must be called from a click. */
export async function link(userId: string) {
  // Opened before any await, or the browser blocks it
  const popup = window.open('', 'supcourses', 'popup,width=500,height=780')
  const verifier = random()
  const state = random()
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  localStorage.setItem(ASKED, JSON.stringify({ verifier, state, userId, at: Date.now() }))
  const url = new URL(`${SITE}/oauth/authorize`)
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: redirectUri(),
    state,
    code_challenge: base64url(new Uint8Array(digest)),
    code_challenge_method: 'S256',
  }).toString()
  if (popup) popup.location.href = url.href
  else location.href = url.href
}

async function tokenRequest(userId: string, params: Record<string, string>): Promise<Tokens> {
  const answer = await fetch(`${SITE}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, client_id: CLIENT_ID }),
  }).catch(() => null)
  if (!answer || answer.status >= 500 || answer.status === 429) throw new SupCoursesError('offline')
  if (!answer.ok) throw new SupCoursesError('signed_out')
  const t = (await answer.json()) as { access_token: string; refresh_token: string; expires_in: number }
  const tokens = { access: t.access_token, refresh: t.refresh_token, expiresAt: Date.now() + t.expires_in * 1000 }
  localStorage.setItem(TOKENS + userId, JSON.stringify(tokens))
  return tokens
}

/** Second half of the sign-in, on the page SupCourses sends back to. */
export async function finishLink(search: string): Promise<'linked' | 'refused' | 'failed'> {
  const params = new URLSearchParams(search)
  let asked: { verifier: string; state: string; userId: string; at: number } | null = null
  try {
    asked = JSON.parse(localStorage.getItem(ASKED) ?? 'null')
  } catch {
    asked = null
  }
  // Only an answer to a question asked from this browser, a moment ago
  if (!asked || params.get('state') !== asked.state || Date.now() - asked.at > ASKED_MAX_AGE_MS) return 'failed'
  localStorage.removeItem(ASKED)
  if (params.get('error') === 'access_denied') return 'refused'
  const code = params.get('code')
  if (!code) return 'failed'
  try {
    await tokenRequest(asked.userId, {
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      code_verifier: asked.verifier,
    })
    agreeOnLink(asked.userId)
    return 'linked'
  } catch {
    return 'failed'
  }
}

/** A refresh token works once: two tabs must not use the same one. */
async function freshToken(userId: string, rejected?: string): Promise<string> {
  const renew = async () => {
    const now = readTokens(userId)
    if (!now) throw new SupCoursesError('signed_out')
    if (now.access !== rejected && now.expiresAt - Date.now() > 60_000) return now.access
    try {
      return (await tokenRequest(userId, { grant_type: 'refresh_token', refresh_token: now.refresh })).access
    } catch (e) {
      if (e instanceof SupCoursesError && e.code === 'signed_out') unlink(userId)
      throw e
    }
  }
  return navigator.locks ? navigator.locks.request('focusguard-supcourses', renew) : renew()
}

async function call<T>(userId: string, query: string, init: RequestInit = {}): Promise<T> {
  const send = async (token: string) =>
    fetch(`${SITE}/focus${query}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
    }).catch(() => null)
  const token = await freshToken(userId)
  let answer = await send(token)
  if (answer?.status === 401) answer = await send(await freshToken(userId, token))
  if (answer?.ok) return (await answer.json()) as T
  if (answer?.status === 401) {
    unlink(userId)
    throw new SupCoursesError('signed_out')
  }
  throw new SupCoursesError(answer?.status === 410 ? 'gone' : answer?.status === 400 ? 'invalid' : 'offline')
}

const localDay = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const fetchStudy = (userId: string) => call<Study>(userId, `?day=${localDay()}`)
export const sendTime = (
  userId: string,
  entry: { id: string; session_id: string; kind: WorkKind; target: string; started_at: string; seconds: number },
) => call(userId, '', { method: 'POST', body: JSON.stringify(entry), keepalive: true })
export const removeTime = (userId: string, session: string) =>
  call(userId, `?session=${encodeURIComponent(session)}`, { method: 'DELETE' })

/** Every finished session since a date, for the study coach. An empty list erases them. */
export const sendHistory = (userId: string, history: History) =>
  call(userId, '', { method: 'PUT', body: JSON.stringify(history) })

/* ---------------- "Start FocusGuard" links in SupCourses ---------------- */

/** Keeps `/app?on=task:…` across the login page, and cleans the address. */
export function keepWanted() {
  const params = new URLSearchParams(location.search)
  const on = params.get('on')
  if (!on) return
  sessionStorage.setItem(WANTED, on.slice(0, 200))
  params.delete('on')
  const rest = params.toString()
  history.replaceState(history.state, '', location.pathname + (rest ? `?${rest}` : '') + location.hash)
}
export function wanted(): { kind: WorkKind; id: string } | 'choose' | null {
  const on = sessionStorage.getItem(WANTED)
  if (!on) return null
  const found = /^(course|chapter|subchapter|task):(.+)$/.exec(on)
  return found ? { kind: found[1] as WorkKind, id: found[2]! } : 'choose'
}
export const forgetWanted = () => sessionStorage.removeItem(WANTED)
