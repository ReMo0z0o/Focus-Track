import { useEffect, useState } from 'react'
import { Avatar } from '@/components/avatars'
import type { FormEvent } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { getProfile, updateProfile } from '@/lib/sessions.functions'
import {
  DEFAULT_REMINDER_SOUND,
  REMINDER_SOUNDS,
  ambienceEnabled,
  playReminderSound,
  setAmbienceEnabled,
  startAmbience,
  stopAmbience,
} from '@/lib/audio'
import { CoachPrompts } from '@/components/CoachPrompts'
import { WorkSettings } from '@/components/Work'
import { useToast } from '@/components/Toaster'

export const Route = createFileRoute('/_authenticated/settings')({
  component: SettingsPage,
})

const THRESHOLD_MIN = 60
const THRESHOLD_MAX = 900
const THRESHOLD_STEP = 30

const PRESETS = [
  { label: '1 min', value: 60 },
  { label: '2 min', value: 120 },
  { label: '5 min', value: 300 },
  { label: '10 min', value: 600 },
  { label: '15 min', value: 900 },
]

function fmtThreshold(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return s === 0 ? `${m} min` : `${m} min ${s.toString().padStart(2, '0')}s`
}

function SettingsPage() {
  const toast = useToast().toast
  const queryClient = useQueryClient()
  const getProfileFn = useServerFn(getProfile)
  const updateProfileFn = useServerFn(updateProfile)

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: () => getProfileFn(),
  })

  const [username, setUsername] = useState('')
  const [threshold, setThreshold] = useState(120)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [reminderSound, setReminderSound] = useState(DEFAULT_REMINDER_SOUND)
  const [hydrated, setHydrated] = useState(false)
  // device-level, so it lives in localStorage rather than the profile
  const [ambience, setAmbience] = useState(false)
  const [streetTheme, setStreetTheme] = useState(false)

  useEffect(() => {
    setAmbience(ambienceEnabled())
    setStreetTheme(document.documentElement.dataset.theme === 'street')
    const el = document.documentElement
    const read = () => setStreetTheme(el.dataset.theme === 'street')
    const observer = new MutationObserver(read)
    observer.observe(el, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  // Populate the form once the profile arrives (only the first time, so we
  // don't clobber in-progress edits on refetch).
  useEffect(() => {
    if (profileQuery.data && !hydrated) {
      setUsername(profileQuery.data.username ?? '')
      setThreshold(profileQuery.data.idle_threshold_seconds)
      setSoundEnabled(profileQuery.data.sound_enabled)
      setReminderSound(profileQuery.data.reminder_sound ?? DEFAULT_REMINDER_SOUND)
      setHydrated(true)
    }
  }, [profileQuery.data, hydrated])

  const saveMutation = useMutation({
    mutationFn: () => {
      const nextUsername = username.trim().toLowerCase()
      // Only send username when it actually changed — a pre-migration DB has
      // no username column, so an unconditional write would break every save.
      const usernameChanged =
        nextUsername.length > 0 &&
        nextUsername !== (profileQuery.data?.username ?? '')
      // Same guard as username: only send when changed so a pre-migration
      // DB (no reminder_sound column) can still save the other settings.
      const soundChanged =
        reminderSound !==
        (profileQuery.data?.reminder_sound ?? DEFAULT_REMINDER_SOUND)
      return updateProfileFn({
        data: {
          ...(usernameChanged ? { username: nextUsername } : {}),
          ...(soundChanged ? { reminder_sound: reminderSound } : {}),
          idle_threshold_seconds: threshold,
          sound_enabled: soundEnabled,
        },
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['profile'] })
      toast('Settings saved', 'success')
    },
    onError: (err) =>
      toast(
        err instanceof Error && err.message && !/fetch/i.test(err.message)
          ? err.message
          : 'Could not save settings.',
        'error',
      ),
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    saveMutation.mutate()
  }

  if (profileQuery.isLoading) {
    return (
      <div className="loading-screen">
        <span className="spinner" aria-hidden="true" />
        Loading settings…
      </div>
    )
  }

  const p = profileQuery.data
  const modifie = hydrated && !!p && (username !== (p.username ?? '') || threshold !== p.idle_threshold_seconds || soundEnabled !== p.sound_enabled || reminderSound !== (p.reminder_sound ?? DEFAULT_REMINDER_SOUND))
  const annuler = () => { if (!p) return; setUsername(p.username ?? ''); setThreshold(p.idle_threshold_seconds); setSoundEnabled(p.sound_enabled); setReminderSound(p.reminder_sound ?? DEFAULT_REMINDER_SOUND) }

  return (
    <form className="reglages" onSubmit={handleSubmit}>
      <h1 className="page-title">Settings</h1>
      <p className="page-sub">How FocusGuard watches, calls you back, and names you.</p>

      <div className="grille">
        <section className="card veille">
          <h2 className="card-title">When to check on you</h2>
          <div className="seuil">
            <output htmlFor="threshold">{fmtThreshold(threshold)}</output>
            <p>without a click, a key or a scroll. Shorter is stricter, longer suits reading on paper.</p>
          </div>
          <input id="threshold" className="range" type="range" aria-label="Idle threshold" min={THRESHOLD_MIN} max={THRESHOLD_MAX} step={THRESHOLD_STEP} value={threshold} style={{ '--v': `${((threshold - THRESHOLD_MIN) / (THRESHOLD_MAX - THRESHOLD_MIN)) * 100}%` } as any} onChange={(e) => setThreshold(Number(e.target.value))} />
          <div className="seg-control" role="group" aria-label="Quick choices">
            {PRESETS.map((x) => <button key={x.value} type="button" aria-pressed={threshold === x.value} className={threshold === x.value ? 'active' : ''} onClick={() => setThreshold(x.value)}>{x.label}</button>)}
          </div>
          <ol className="frise" aria-label="What happens next">
            <li className="t"><i /><b>You work</b><span>The clock runs</span></li>
            <li className="s" style={{ flexGrow: 0.7 + threshold / 260 }}><i /><b>{fmtThreshold(threshold)} of silence</b><span>Still counted</span></li>
            <li className="q"><i /><b>15 seconds</b><span>Still there?</span></li>
            <li className="p"><i /><b>Paused</b><span>Until you're back</span></li>
          </ol>
        </section>

        <section className="card profil">
          <h2 className="card-title">Your profile</h2>
          <Link to="/rewards" className="portrait" aria-label="Change your avatar"><Avatar id={p?.avatar ?? 'spark'} size={128} /><span>Change avatar</span></Link>
          <label htmlFor="username">Username</label>
          <div className="arobase"><span aria-hidden="true">@</span><input id="username" className="input" type="text" maxLength={24} autoCapitalize="none" autoCorrect="off" spellCheck={false} pattern="[a-z0-9_.\-]{3,24}" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} placeholder="ada.lovelace" /></div>
          <p className="aide">Friends find you with it. 3 to 24 lowercase letters, digits, dots, dashes or underscores.</p>
        </section>

        <section className={`card sons${soundEnabled ? '' : ' muet'}`}>
          <div className="toggle-row">
            <div className="toggle-text"><h2 className="card-title">The sound that calls you back</h2><div className="t-sub">Plays when it checks on you, and when a pause starts. Click one to hear it.</div></div>
            <label className="switch"><input type="checkbox" checked={soundEnabled} onChange={(e) => setSoundEnabled(e.target.checked)} aria-label="Sound on reminders" /><span className="track-el" /><span className="thumb" /></label>
          </div>
          <div className="ondes" role="radiogroup" aria-label="Reminder sound">
            {REMINDER_SOUNDS.map((x, k) => (
              <button key={x.id} type="button" role="radio" aria-checked={reminderSound === x.id} disabled={!soundEnabled} onClick={(e) => { setReminderSound(x.id); playReminderSound(x.id); const b = e.currentTarget; b.classList.remove('joue'); void b.offsetWidth; b.classList.add('joue') }}>
                <span className="onde" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ height: `${Math.max(9, 100 * Math.abs(FORMES[k % FORMES.length]!(i / 21)))}%`, animationDelay: `${i * 32}ms` }} />)}</span>
                <b>{x.name}</b><small>{x.description}</small>
              </button>
            ))}
          </div>
          {streetTheme && (
            <div className="toggle-row ambiance">
              <div className="toggle-text"><div className="t-label">Street ambience</div><div className="t-sub">Steady white noise under the Street Art world. Off by default.</div></div>
              <label className="switch"><input type="checkbox" checked={ambience} onChange={(e) => { const on = e.target.checked; setAmbience(on); setAmbienceEnabled(on); if (on) startAmbience(); else stopAmbience() }} aria-label="Street ambience" /><span className="track-el" /><span className="thumb" /></label>
            </div>
          )}
        </section>
        <WorkSettings />
        <CoachPrompts />
      </div>

      <div className={`sauver verre${modifie ? ' la' : ''}`} data-verre="50" aria-hidden={!modifie} inert={!modifie ? true : undefined}>
        <span>Changes not saved yet</span>
        <button type="button" className="btn btn-ghost" onClick={annuler}>Discard</button>
        <button type="submit" className="btn btn-primary" disabled={saveMutation.isPending}>{saveMutation.isPending ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  )
}

const D = (x: number, c: number, r: number) => (x < c ? 0 : Math.exp(-(x - c) * r))
/** One envelope per sound: two notes, one strike, three taps, chirps, a drip, a pulse. */
const FORMES: ((x: number) => number)[] = [
  (x) => 0.7 * D(x, 0.02, 7) + D(x, 0.42, 5),
  (x) => D(x, 0.02, 2.4),
  (x) => 0.75 * D(x, 0.02, 14) + 0.85 * D(x, 0.32, 14) + D(x, 0.64, 9),
  (x) => (0.25 + 0.75 * Math.sin(x * 23) ** 2) * (x < 0.42 || x > 0.56 ? 1 : 0.05) * (0.6 + 0.4 * x),
  (x) => D(x, 0.05, 9) + 0.42 * D(x, 0.55, 9),
  (x) => (Math.sin(x * 12.6) > 0.1 ? 0.8 : 0.06),
]
