import { createServerFn } from '@tanstack/react-start'
import { requireSupabaseAuth } from '@/lib/supabase-auth'
import { liveFrom } from '@/lib/activity'
import type { Live } from '@/lib/activity'

export interface Activity {
  /** false when the database has no activity table yet: nothing is shown or sent. */
  available: boolean
  /** Whether friends may see it. */
  shared: boolean
  mine: Live | null
  /** Accepted friends who are in a session right now, by user id. */
  friends: Record<string, Live>
}

const NONE: Activity = { available: false, shared: true, mine: null, friends: {} }

export const getActivity = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Activity> => {
    const uid = context.user.id
    // RLS returns our own row and those accepted friends share. Friendship is
    // checked here as well, like everywhere else friends' data is read.
    const [rows, sent, received] = await Promise.all([
      context.supabase.from('activity').select('*'),
      context.supabase.from('friendships').select('addressee_id').eq('requester_id', uid).eq('status', 'accepted'),
      context.supabase.from('friendships').select('requester_id').eq('addressee_id', uid).eq('status', 'accepted'),
    ])
    if (rows.error) return NONE
    const allowed = new Set([
      ...(sent.data ?? []).map((f) => f.addressee_id),
      ...(received.data ?? []).map((f) => f.requester_id),
    ])
    const now = Date.now()
    const own = rows.data.find((r) => r.user_id === uid)
    const friends: Record<string, Live> = {}
    for (const row of rows.data) {
      const live = row.shared && allowed.has(row.user_id) ? liveFrom(row, now) : null
      if (live) friends[row.user_id] = live
    }
    return { available: true, shared: own?.shared ?? true, mine: liveFrom(own, now), friends }
  })

/** One beat. `forMs` is how long the current state has lasted, so no client clock is trusted. */
export const sendActivity = createServerFn({ method: 'POST' })
  .validator((input: { state: 'off' | 'focus' | 'pause'; forMs: number }) => {
    if (!['off', 'focus', 'pause'].includes(input.state)) throw new Error('Invalid state')
    const forMs = Number(input.forMs)
    return { state: input.state, forMs: Number.isFinite(forMs) ? Math.min(86_400_000, Math.max(0, forMs)) : 0 }
  })
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const now = Date.now()
    const { error } = await context.supabase.from('activity').upsert({
      user_id: context.user.id,
      state: data.state,
      since: new Date(now - data.forMs).toISOString(),
      seen_at: new Date(now).toISOString(),
    })
    return { success: !error }
  })

export const shareActivity = createServerFn({ method: 'POST' })
  .validator((input: { shared: boolean }) => ({ shared: input.shared === true }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from('activity')
      .upsert({ user_id: context.user.id, shared: data.shared, ...(data.shared ? {} : { state: 'off' }) })
    if (error) throw new Error(error.message)
    return { success: true }
  })
