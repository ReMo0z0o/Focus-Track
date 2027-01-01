import { createServerFn } from '@tanstack/react-start'
import { requireSupabaseAuth } from '@/lib/supabase-auth'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/integrations/supabase/types'
import { canDeleteSession, forgottenSince } from '@/lib/stats'
import type { SessionRow } from '@/lib/stats'

const RECENT_WINDOW_DAYS = 60
const RECENT_LIMIT = 1000
/** Sanity ceiling for session counters (90 days in seconds) — keeps absurd
 * client values out and stays far below the int4 range. */
const MAX_COUNTER = 90 * 24 * 60 * 60

function asNonNegativeInt(value: unknown, field: string): number {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`Invalid ${field}`)
  }
  return Math.min(MAX_COUNTER, Math.floor(n))
}

function asUuid(value: unknown, field: string): string {
  if (
    typeof value !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  ) {
    throw new Error(`Invalid ${field}`)
  }
  return value
}

/**
 * Insert a new focus session and return its id + server-side start time.
 *
 * The caller's current idle threshold is stamped onto the row (read
 * server-side from the profile — not client-supplied) so the profile can
 * later show the threshold they actually work with, not just today's
 * setting.
 */
export const startSession = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: profile } = await context.supabase
      .from('profiles')
      .select('idle_threshold_seconds')
      .eq('id', context.user.id)
      .maybeSingle()
    const threshold = profile?.idle_threshold_seconds ?? null

    const { data, error } = await context.supabase
      .from('focus_sessions')
      .insert({ user_id: context.user.id, idle_threshold_seconds: threshold })
      .select('id, started_at')
      .single()
    if (!error) return data

    // Pre-migration database without the column: never block starting a
    // session over a cosmetic stat — insert the bare row instead.
    if (/idle_threshold_seconds/i.test(error.message)) {
      const { data: bare, error: bareError } = await context.supabase
        .from('focus_sessions')
        .insert({ user_id: context.user.id })
        .select('id, started_at')
        .single()
      if (bareError) throw new Error(bareError.message)
      return bare
    }
    throw new Error(error.message)
  })

/**
 * Close a session with its final counters. If its row was deleted while it ran,
 * it is written again: time worked is never thrown away.
 */
export const endSession = createServerFn({ method: 'POST' })
  .validator(
    (input: {
      id: string
      focus_seconds: number
      idle_seconds: number
      resumes_count: number
      /** How long ago it ended, when it could not be saved at once. */
      ended_ago_ms?: number
      started_ago_ms?: number
    }) => ({
      id: asUuid(input.id, 'session id'),
      focus_seconds: asNonNegativeInt(input.focus_seconds, 'focus_seconds'),
      idle_seconds: asNonNegativeInt(input.idle_seconds, 'idle_seconds'),
      resumes_count: asNonNegativeInt(input.resumes_count, 'resumes_count'),
      ended_ago_ms: Math.min(MAX_COUNTER * 1000, Math.max(0, Number(input.ended_ago_ms) || 0)),
      started_ago_ms: Math.min(MAX_COUNTER * 1000, Math.max(0, Number(input.started_ago_ms) || 0)),
    }),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const now = Date.now()
    const final = {
      ended_at: new Date(now - data.ended_ago_ms).toISOString(),
      focus_seconds: data.focus_seconds,
      idle_seconds: data.idle_seconds,
      resumes_count: data.resumes_count,
    }
    const { data: row, error } = await context.supabase
      .from('focus_sessions')
      .update(final)
      .eq('id', data.id)
      .eq('user_id', context.user.id)
      .select('id')
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (row) return row
    const { error: insertError } = await context.supabase.from('focus_sessions').insert({
      id: data.id,
      user_id: context.user.id,
      started_at: new Date(now - Math.max(data.started_ago_ms, data.ended_ago_ms)).toISOString(),
      ...final,
    })
    if (insertError) throw new Error(insertError.message)
    return { id: data.id }
  })

/** What the running session has counted so far. Never touches one that has ended. */
export const saveProgress = createServerFn({ method: 'POST' })
  .validator((input: { id: string; focus_seconds: number; idle_seconds: number; resumes_count: number }) => ({
    id: asUuid(input.id, 'session id'),
    focus_seconds: asNonNegativeInt(input.focus_seconds, 'focus_seconds'),
    idle_seconds: asNonNegativeInt(input.idle_seconds, 'idle_seconds'),
    resumes_count: asNonNegativeInt(input.resumes_count, 'resumes_count'),
  }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data: { id, ...counters }, context }) => {
    const { error } = await context.supabase
      .from('focus_sessions')
      .update(counters)
      .eq('id', id)
      .eq('user_id', context.user.id)
      .is('ended_at', null)
    return { success: !error }
  })

/**
 * Closes sessions left behind by a computer that never came back, at the last
 * moment they were known to run. If that computer does come back, it saves its
 * own exact counters over these.
 */
async function closeForgotten(supabase: SupabaseClient<Database>, userId: string) {
  const { data } = await supabase
    .from('focus_sessions')
    .select('id, started_at, focus_seconds, idle_seconds')
    .eq('user_id', userId)
    .is('ended_at', null)
    .gt('focus_seconds', 0)
    .limit(20)
  for (const row of data ?? []) {
    const ended = forgottenSince(row, Date.now())
    if (ended === null) continue
    await supabase
      .from('focus_sessions')
      .update({ ended_at: new Date(ended).toISOString() })
      .eq('id', row.id)
      .eq('user_id', userId)
      .is('ended_at', null)
  }
}

/** The build that is online, for tabs left open since an older one. */
export const getBuild = createServerFn({ method: 'GET' }).handler(() => __BUILD__)

/** Last 1000 sessions within the last 60 days, newest first. */
export const getRecentSessions = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SessionRow[]> => {
    await closeForgotten(context.supabase, context.user.id)
    const since = new Date(
      Date.now() - RECENT_WINDOW_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString()
    // select('*') keeps this tolerant of a database that hasn't run the
    // idle_threshold_seconds migration yet — the column simply comes back
    // undefined instead of erroring the whole stats page.
    const { data, error } = await context.supabase
      .from('focus_sessions')
      .select('*')
      // Explicit owner filter: RLS also lets accepted friends read rows, so
      // "my stats" must never rely on RLS alone to scope this query.
      .eq('user_id', context.user.id)
      .gte('started_at', since)
      .order('started_at', { ascending: false })
      .limit(RECENT_LIMIT)
    if (error) throw new Error(error.message)
    return data
  })

/**
 * Delete one of the caller's sessions, within 24h of it ending.
 *
 * The window is enforced here, not just on the button: the stats a friend
 * sees would mean nothing if any client could quietly drop last month's
 * worst days.
 */
export const deleteSession = createServerFn({ method: 'POST' })
  .validator((input: { id: string }) => ({ id: asUuid(input.id, 'session id') }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { data: row, error: readError } = await context.supabase
      .from('focus_sessions')
      .select('ended_at')
      .eq('id', data.id)
      .eq('user_id', context.user.id)
      .maybeSingle()
    if (readError) throw new Error(readError.message)
    if (!row) return { success: true } // already gone — nothing to do
    if (!canDeleteSession(row, new Date())) {
      throw new Error(
        'That session is older than 24 hours, the history is locked now.',
      )
    }

    const { error } = await context.supabase
      .from('focus_sessions')
      .delete()
      .eq('id', data.id)
      .eq('user_id', context.user.id)
    if (error) throw new Error(error.message)
    return { success: true }
  })

/** Current user's profile settings. */
export const getProfile = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // select('*') keeps this tolerant of databases that haven't run the
    // latest migration yet — missing columns simply fall back to defaults.
    const { data, error } = await context.supabase
      .from('profiles')
      .select('*')
      .eq('id', context.user.id)
      .maybeSingle()
    if (error) throw new Error(error.message)
    const row = data as
      | (typeof data & { display_name?: string | null; username?: string })
      | null
    return {
      // Tolerate a pre-migration DB where the column is still display_name.
      username: row?.username ?? row?.display_name ?? null,
      idle_threshold_seconds: row?.idle_threshold_seconds ?? 120,
      sound_enabled: row?.sound_enabled ?? true,
      // Tolerate a pre-migration DB missing the column.
      reminder_sound:
        (row as { reminder_sound?: string } | null)?.reminder_sound ?? 'chime',
      theme: row?.theme ?? 'amber',
      avatar: row?.avatar ?? 'spark',
      milestones: (row?.milestones ?? {}) as Record<string, number>,
    }
  })

const MILESTONE_FIELDS = [
  'grade',
  'streak',
  'sessions',
  'concTier',
  'ratioTier',
  'weekTier',
] as const

function asToken(value: unknown, field: string): string {
  if (typeof value !== 'string' || !/^[a-z0-9-]{1,40}$/.test(value)) {
    throw new Error(`Invalid ${field}`)
  }
  return value
}

export const USERNAME_PATTERN = /^[a-z0-9_.-]{3,24}$/

/** Update profile settings (partial). */
export const updateProfile = createServerFn({ method: 'POST' })
  .validator(
    (input: {
      username?: string
      idle_threshold_seconds?: number
      sound_enabled?: boolean
      reminder_sound?: string
      theme?: string
      avatar?: string
      milestones?: Record<string, number>
    }) => {
      const out: {
        username?: string
        idle_threshold_seconds?: number
        sound_enabled?: boolean
        reminder_sound?: string
        theme?: string
        avatar?: string
        milestones?: Record<string, number>
      } = {}
      if (input.username !== undefined) {
        const name =
          typeof input.username === 'string'
            ? input.username.trim().toLowerCase()
            : ''
        if (!USERNAME_PATTERN.test(name)) {
          throw new Error(
            'Usernames are 3-24 characters: lowercase letters, digits, "_", "." or "-".',
          )
        }
        out.username = name
      }
      if (input.idle_threshold_seconds !== undefined) {
        const t = asNonNegativeInt(
          input.idle_threshold_seconds,
          'idle_threshold_seconds',
        )
        out.idle_threshold_seconds = Math.min(900, Math.max(60, t))
      }
      if (input.sound_enabled !== undefined) {
        out.sound_enabled = Boolean(input.sound_enabled)
      }
      if (input.reminder_sound !== undefined) {
        out.reminder_sound = asToken(input.reminder_sound, 'reminder_sound')
      }
      if (input.theme !== undefined) {
        out.theme = asToken(input.theme, 'theme')
      }
      if (input.avatar !== undefined) {
        out.avatar = asToken(input.avatar, 'avatar')
      }
      if (input.milestones !== undefined) {
        if (typeof input.milestones !== 'object' || input.milestones === null) {
          throw new Error('Invalid milestones')
        }
        const clean: Record<string, number> = {}
        for (const key of MILESTONE_FIELDS) {
          const v = (input.milestones as Record<string, unknown>)[key]
          if (v !== undefined) {
            clean[key] = Math.min(1_000_000, asNonNegativeInt(v, `milestones.${key}`))
          }
        }
        out.milestones = clean
      }
      return out
    },
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    if (Object.keys(data).length === 0) return { success: true }

    // Milestones are high-water marks: merge per-key max with the stored row
    // so no client (stale cache, second device) can ever lower one.
    if (data.milestones) {
      const { data: row, error: readError } = await context.supabase
        .from('profiles')
        .select('milestones')
        .eq('id', context.user.id)
        .maybeSingle()
      if (!readError && row?.milestones && typeof row.milestones === 'object') {
        const existing = row.milestones as Record<string, unknown>
        for (const key of MILESTONE_FIELDS) {
          const prev = Number(existing[key])
          if (Number.isFinite(prev) && prev > (data.milestones[key] ?? 0)) {
            data.milestones[key] = Math.min(1_000_000, Math.floor(prev))
          }
        }
      }
    }

    // UPDATE, not upsert: the signup trigger guarantees the row exists, and an
    // upsert's INSERT arm would violate the NOT NULL username constraint on a
    // partial update (e.g. avatar/theme only) that omits username. Fall back
    // to an insert only if the row is genuinely missing.
    const { data: updated, error } = await context.supabase
      .from('profiles')
      .update(data)
      .eq('id', context.user.id)
      .select('id')
      .maybeSingle()
    if (error) {
      if (/duplicate key|profiles_username_key/i.test(error.message)) {
        throw new Error('That username is already taken, try another one.')
      }
      throw new Error(error.message)
    }
    if (!updated) {
      const { error: insertError } = await context.supabase
        .from('profiles')
        .insert({ id: context.user.id, ...data })
      if (insertError) {
        if (/duplicate key|profiles_username_key/i.test(insertError.message)) {
          throw new Error('That username is already taken, try another one.')
        }
        throw new Error(insertError.message)
      }
    }
    return { success: true }
  })
