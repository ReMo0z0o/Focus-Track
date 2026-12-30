import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { loadFg } from '@/fg'
import { useAuth } from '@/routes/__root'

export const Route = createFileRoute('/')({
  component: LandingPage,
})

const WORLDS = [
  { id: 'street', name: 'Street Art', unlock: 'Gold in Attention Span', tint: '#ff9a5c', accent: '#ff7a2f' },
  { id: 'space', name: 'Deep Space', unlock: '40 sessions', tint: '#b3c4ff', accent: '#8fa8ff' },
  { id: 'fire', name: 'Wildfire', unlock: 'a 3-day streak', tint: '#ff9054', accent: '#ff6b1f' },
  { id: 'polar', name: 'Polar Night', unlock: 'Gold in Dead Air', tint: '#b9e6ff', accent: '#9fdcff' },
  { id: 'sakura', name: 'Sakura Drift', unlock: 'a 14-day streak', tint: '#ffb6d0', accent: '#ff9ec0' },
  { id: 'future', name: 'Neon Future', unlock: 'a 7-day streak', tint: '#5ff0f5', accent: '#22e0e8' },
  { id: 'dragon', name: 'Dragon’s Lair', unlock: 'a Diamond badge and Lighthouse', tint: '#ff8a7e', accent: '#ff5346' },
  { id: 'abyss', name: 'The Abyss', unlock: '25 sessions', tint: '#5fe3dc', accent: '#38c8c2' },
  { id: 'jungle', name: 'Deep Jungle', unlock: '15 sessions', tint: '#8fe36c', accent: '#6fce4e' },
  { id: 'storm', name: 'Thunderhead', unlock: 'Platinum in Attention Span', tint: '#bccaff', accent: '#a5b8ff' },
]

const GRADES = [
  ['Ember', 'day one'],
  ['Kindling', '1 day'],
  ['Flame', '3 days'],
  ['Torch', '7 days'],
  ['Beacon', '14 days'],
  ['Lighthouse', '25 days'],
]

/** What the first two hours look like while you scroll. */
const MOMENTS: [number, string][] = [
  [0, 'You sit down'],
  [0.2, '20 minutes in, no drift'],
  [0.42, 'You looked away for 3 minutes, not counted'],
  [0.62, 'Past the first hour'],
  [0.97, 'Two hours of real work, the sun is up'],
]

const STEPS = [
  { title: 'It runs behind your work', text: 'Keep it in a tab. The clock counts while you write, read or code in any other window, and shows in the tab title.' },
  { title: 'Your hands stop, it asks', text: 'After a few quiet minutes, your computer shows a notification and a sound plays. You have fifteen seconds. You choose how many minutes, from 1 to 15.' },
  { title: 'No answer, the clock stops', text: "The light goes cold and the minutes stop counting. Press Resume when you're back at your desk." },
]

const TYPED = 'Producing loses 20, closing loses 36. So it stays open, and it covers part of its fixed costs until they can be avoided.'
const AMBER = { theme: 'amber', accent: '#f6ac3d', fond: '#0b0e14', pause: '#7f96c9', marche: true }
const clamp = (x: number) => Math.min(1, Math.max(0, x))

function LandingPage() {
  const root = useRef<HTMLDivElement>(null)
  const day = useRef<HTMLElement>(null)
  const desk = useRef<HTMLElement>(null)
  const sky = useRef<HTMLCanvasElement>(null)
  const last = useRef<HTMLCanvasElement>(null)
  const progress = useRef(0)
  const [moment, setMoment] = useState(MOMENTS[0]![1])
  const [minutes, setMinutes] = useState(0)
  const [step, setStep] = useState(0)

  useEffect(() => {
    let queued = false
    const follow = () => {
      queued = false
      if (!day.current || !desk.current) return
      const h = innerHeight
      const r = day.current.getBoundingClientRect()
      const p = clamp(-r.top / (r.height - h))
      const worked = clamp((p - 0.2) / 0.68)
      progress.current = worked
      const s = day.current.style
      s.setProperty('--o1', String(1 - clamp(p / 0.16)))
      s.setProperty('--o2', String(clamp((p - 0.15) / 0.08)))
      s.setProperty('--vis', p >= 0.16 ? 'hidden' : 'visible')
      setMinutes(Math.round(worked * 120))
      setMoment([...MOMENTS].reverse().find((m) => worked >= m[0])![1])
      const d = desk.current.getBoundingClientRect()
      setStep(Math.min(2, Math.floor(clamp(-d.top / (d.height - h)) * 3)))
    }
    const onScroll = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(follow)
    }
    follow()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [])

  useEffect(() => {
    const stops: (() => void)[] = []
    let gone = false
    void loadFg().then(() => {
      if (gone) return
      if (sky.current) stops.push(window.horizon(sky.current, () => ({ ...AMBER, niveau: 0.12 + 0.88 * progress.current, h: innerWidth < 761 ? 0.24 : 0.25 })).stop)
      if (last.current) stops.push(window.horizon(last.current, () => ({ ...AMBER, niveau: 1, h: 0.26 })).stop)
    })
    return () => {
      gone = true
      stops.forEach((stop) => stop())
    }
  }, [])

  const jump = (e: React.MouseEvent) => {
    const href = (e.target as HTMLElement).closest('a')?.getAttribute('href')
    if (!href?.startsWith('#')) return
    e.preventDefault()
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    root.current?.querySelector(href)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
  }

  const digits = [Math.floor(minutes / 60), Math.floor((minutes % 60) / 10), minutes % 10]

  return (
    <div className="lp" ref={root} onClick={jump}>
      <header className="lp-nav lp-verre" data-verre="40">
        <a className="lp-lo" href="#top"><Mark size={28} />FocusGuard</a>
        <a href="#how">How it works</a>
        <a href="#week">Your week</a>
        <a href="#worlds">Worlds</a>
        <Go className="lp-btn lp-p" guest="Start" member="Open" />
      </header>

      <main id="top">
        <section className="lp-jour" ref={day}>
          <div>
            <canvas ref={sky} aria-hidden="true" />
            <div className="lp-acc" style={{ visibility: 'var(--vis)' as CSSProperties['visibility'] }}>
              <h1>Know when you actually worked</h1>
              <p>Leave it open on your computer and get on with your work. When your keyboard and mouse go quiet, FocusGuard asks if you're still there, and stops the clock if you're not.</p>
              <div className="lp-duo lp-verre" data-verre="60">
                <Go className="lp-btn lp-p" guest="Create an account" member="Open the app" />
                <a className="lp-btn lp-s" href="#how">See it at work</a>
              </div>
            </div>
            <div className="lp-hor" aria-hidden="true">
              <small>Focusing</small>
              <div className="lp-chr">
                <Digit value={digits[0]!} />
                <u />
                <Digit value={digits[1]!} />
                <Digit value={digits[2]!} />
              </div>
            </div>
            <div className="lp-leg" aria-hidden="true"><span className="lp-verre">{moment}</span></div>
          </div>
        </section>

        <section className="lp-ord" id="how" ref={desk}>
          <div className="lp-cadre">
            <div className="lp-w">
              <div className="lp-mots">
                {STEPS.map((s, i) => (
                  <div key={s.title} className={i === step ? 'lp-on' : ''} inert={i !== step}>
                    <h2>{s.title}</h2>
                    <p>{s.text}</p>
                  </div>
                ))}
              </div>
              <Desk step={step} />
              <ol className="lp-pas" aria-hidden="true">{STEPS.map((s, i) => <li key={s.title} className={i <= step ? 'lp-on' : ''} />)}</ol>
            </div>
          </div>
        </section>

        <section className="lp-w lp-faits">
          <p><b>Nothing to install</b>It opens in your browser, on Windows, Mac or Linux.</p>
          <p><b>Sees the whole computer</b>With your permission, in Chrome and Edge. Elsewhere it watches its own tab.</p>
          <p><b>One key to pause</b>Press P when you get up, and Enter when you sit back down.</p>
        </section>

        <section className="lp-w lp-sec" id="week">
          <h2>Your week, without the flattery</h2>
          <p className="lp-in">Focus in amber, pause in blue, day by day.</p>
          <div className="lp-cad"><img src="/fg/home/stats.webp" alt="Statistics: focus, pause, concentration and daily bars" loading="lazy" /></div>
        </section>

        <section className="lp-w lp-sec">
          <h2>Two good hours make a day count</h2>
          <p className="lp-in">Stack them up over thirty days and your grade climbs, from Ember to Lighthouse at 25 days.</p>
          <div className="lp-grd">
            {GRADES.map(([name, days], i) => (
              <div key={name}>
                <Grade level={i} />
                <b>{name}</b>
                <span>{days}</span>
              </div>
            ))}
          </div>
        </section>

        <Worlds />

        <section className="lp-fin" id="start">
          <canvas ref={last} aria-hidden="true" />
          <h2>Your next hour, counted honestly</h2>
          <div className="lp-duo lp-un lp-verre" data-verre="60"><Go className="lp-btn lp-p" guest="Create an account" member="Open the app" /></div>
        </section>
      </main>

      <footer>
        <div className="lp-w">
          <a href="#top"><Mark size={26} />FocusGuard</a>
          <a href="https://www.supcourses.com">SupCourses</a>
          <Link to="/login">Sign in</Link>
        </div>
      </footer>
    </div>
  )
}

/** The way in: sign-up for visitors, straight to the app for members. */
function Go({ className, guest, member }: { className: string; guest: string; member: string }) {
  const { user } = useAuth()
  return user ? (
    <Link to="/app" className={className}>{member}</Link>
  ) : (
    <Link to="/login" search={{ mode: 'signup' }} className={className}>{guest}</Link>
  )
}

function Digit({ value }: { value: number }) {
  return (
    <span>
      <b style={{ transform: `translateY(${-10 * value}%)` }}>{Array.from({ length: 10 }, (_, k) => <i key={k}>{k}</i>)}</b>
    </span>
  )
}

function Desk({ step }: { step: number }) {
  const [typed, setTyped] = useState(0)
  const [seconds, setSeconds] = useState(2538)
  useEffect(() => {
    if (step !== 0) return
    const id = setInterval(() => !document.hidden && setTyped((n) => (n + 1) % (TYPED.length + 30)), 70)
    return () => clearInterval(id)
  }, [step])
  useEffect(() => {
    if (step === 2) return
    const id = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [step])
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return (
    <div className="lp-ecran" data-e={step} role="img" aria-label="A computer screen: a document in front, FocusGuard running behind it">
      <div className="lp-bureau">
        <img className="lp-fd" src="/fg/polar.webp" alt="" />
        <Pane className="lp-fg" title={step === 2 ? 'Paused, FocusGuard' : `${clock}, FocusGuard`}>
          <div className="lp-vues">
            <img src="/fg/home/pc-seance.webp" alt="" />
            <img src="/fg/home/pc-encore.webp" alt="" />
            <img src="/fg/home/pc-pause.webp" alt="" />
          </div>
        </Pane>
        <Pane className="lp-doc" title="Microeconomics, chapter 5">
          <div className="lp-page">
            <h3>Shutdown in the short run</h3>
            <p>Fixed costs are already paid, so the firm compares the price with average variable cost. Here p is 12 and the minimum of AVC is 4.</p>
            <p className="lp-frappe">{TYPED.slice(0, typed)}</p>
          </div>
        </Pane>
        <div className="lp-notif"><Mark size={38} /><div><b>Still there?</b><span>Your focus session is waiting for you.</span></div></div>
      </div>
    </div>
  )
}

function Pane({ className, title, children }: { className: string; title: string; children: ReactNode }) {
  return (
    <div className={`lp-fen ${className}`}>
      <div className="lp-bar"><i /><i /><i /><span className="lp-tab">{title}</span></div>
      {children}
    </div>
  )
}

function Grade({ level }: { level: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let remove: (() => void) | undefined
    let gone = false
    void loadFg().then(() => {
      if (!gone && ref.current) remove = window.grades.poser(ref.current, level)
    })
    return () => {
      gone = true
      remove?.()
    }
  }, [level])
  return <span className="lp-gv" aria-hidden="true"><canvas ref={ref} style={{ backgroundImage: `url(/fg/grade-${level}.webp)` }} /></span>
}

function Worlds() {
  const [index, setIndex] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const shown = useRef(WORLDS[0]!)
  const world = WORLDS[index]!
  shown.current = world
  useEffect(() => {
    let stop: (() => void) | undefined
    let gone = false
    void loadFg().then(() => {
      if (gone || !canvas.current) return
      stop = window.horizon(canvas.current, () => ({ ...AMBER, theme: shown.current.id, accent: shown.current.accent, niveau: 0.85, force: 0.98 })).stop
    })
    return () => {
      gone = true
      stop?.()
    }
  }, [])
  return (
    <section className="lp-mon" id="worlds" style={{ '--k': world.tint } as CSSProperties}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="lp-w">
        <div>
          <h2>{world.name}</h2>
          <p role="status">Unlocks with <b>{world.unlock}</b></p>
        </div>
        <div className="lp-rail lp-verre" data-verre="56" role="group" aria-label="Worlds">
          {WORLDS.map((w, i) => (
            <button key={w.id} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
              <img src={`/fg/${w.id}.webp`} alt="" />
              {w.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

function Mark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path d="M51 13H25a10 10 0 0 0-10 10v29M15 33h20" fill="none" stroke="#f5f7fb" strokeWidth="10.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="50.5" cy="33" r="5.5" fill="#f6ac3d" />
    </svg>
  )
}
