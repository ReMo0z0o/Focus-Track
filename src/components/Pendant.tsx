import { useEffect, useRef } from 'react'
import { GRADE_NAMES } from '@/lib/stats'

/**
 * The large pendant of the Rewards page: two photographs and a rounded edge
 * between them. It turns on its own, and by hand with a drag or the arrow keys.
 *
 * Nothing is drawn while it turns. The browser only moves pictures it already
 * has, away from the page's own work, so it stays sharp and smooth on any computer.
 */

const SIZE = 300
const THICKNESS = SIZE * 0.07
const EDGE_LAYERS = 20
/** The sides are a little smaller than the middle of the edge, which rounds it. */
const SIDE_SCALE = 0.955

const TURN_MS = 16000
const DEG_PER_MS = 360 / TURN_MS
const DRAG_DEG_PER_PX = 0.55
const REST_TILT = -5
const MAX_TILT = 45
/** Turns already behind at the start, so that dragging back never reaches zero. */
const HEAD_START = 1000 * TURN_MS
const START_DEG = -24

const EDGE = Array.from({ length: EDGE_LAYERS }, (_, i) => {
  const at = (i / (EDGE_LAYERS - 1)) * 2 - 1 // -1 back, 1 front
  const round = Math.sqrt(1 - at * at * 0.96)
  return {
    tone: round > 0.85 ? 2 : round > 0.5 ? 1 : 0,
    transform: `translateZ(${(at * THICKNESS * 0.49).toFixed(2)}px) scale(${(SIDE_SCALE + (1 - SIDE_SCALE) * round).toFixed(4)})`,
  }
})

const side = (deg: number, lift = 0) =>
  `rotateY(${deg}deg) translateZ(${THICKNESS / 2 + lift}px) scale(${SIDE_SCALE})`

/** Darker as a side turns away from the light, for each quarter of a turn. */
const SHADE = [0, 0.34, 0.62, 0.62, 0.62, 0.62, 0.62, 0.2, 0]

export function Pendant({ level, locked = false }: { level: number; locked?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const tilt = useRef<HTMLDivElement>(null)
  const spin = useRef<HTMLDivElement>(null)
  const name = GRADE_NAMES[level]

  useEffect(() => {
    const el = root.current
    if (!el || !tilt.current || !spin.current) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const still = () => calm || document.documentElement.dataset.theme === 'eco'

    const timing = { duration: TURN_MS, iterations: Infinity }
    const shades = el.querySelectorAll('.shade')
    const turns = [
      spin.current.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(360deg)' }], timing),
      ...Array.from(shades, (s, i) => {
        const steps = i === 0 ? SHADE : [...SHADE.slice(4, 8), ...SHADE.slice(0, 5)]
        return s.animate(steps.map((opacity) => ({ opacity })), timing)
      }),
    ]
    let deg = START_DEG
    let rx = REST_TILT
    let speed = 0
    let raf = 0
    let held = false
    let lastX = 0
    let lastY = 0
    let lastT = 0

    const show = () => {
      for (const t of turns) t.currentTime = HEAD_START + deg / DEG_PER_MS
      tilt.current!.style.transform = `rotateX(${rx.toFixed(2)}deg)`
    }
    const hold = () => {
      cancelAnimationFrame(raf)
      raf = 0
      for (const t of turns) t.pause()
      deg = (Number(turns[0]!.currentTime) - HEAD_START) * DEG_PER_MS
    }
    /** Let go: ease from the flick back to the steady turn, then hand over to the browser. */
    const release = () => {
      const goal = still() ? 0 : DEG_PER_MS
      let last = performance.now()
      const step = (now: number) => {
        const dt = Math.min(50, now - last)
        last = now
        const ease = 1 - Math.exp(-dt / 420)
        speed += (goal - speed) * ease
        rx += (REST_TILT - rx) * ease
        deg += speed * dt
        show()
        if (Math.abs(speed - goal) > 0.0008 || Math.abs(rx - REST_TILT) > 0.1) {
          raf = requestAnimationFrame(step)
          return
        }
        raf = 0
        if (goal) for (const t of turns) t.play()
      }
      raf = requestAnimationFrame(step)
    }
    const setAwake = () => {
      const awake = document.hasFocus() && !document.hidden
      el.classList.toggle('paused', !awake)
      el.classList.toggle('still', still())
      if (held) return
      hold()
      if (awake) {
        speed = still() ? 0 : DEG_PER_MS
        release()
      }
    }

    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId)
      hold()
      held = true
      speed = 0
      lastX = e.clientX
      lastY = e.clientY
      lastT = e.timeStamp
    }
    const move = (e: PointerEvent) => {
      if (!held) return
      const dx = (e.clientX - lastX) * DRAG_DEG_PER_PX
      speed = Math.max(-0.6, Math.min(0.6, dx / Math.max(8, e.timeStamp - lastT)))
      deg += dx
      rx = Math.max(-MAX_TILT, Math.min(MAX_TILT, rx - (e.clientY - lastY) * 0.4))
      lastX = e.clientX
      lastY = e.clientY
      lastT = e.timeStamp
      show()
    }
    const up = (e: PointerEvent) => {
      if (!held) return
      held = false
      if (e.timeStamp - lastT > 100) speed = 0 // held still before letting go
      release()
    }
    const key = (e: KeyboardEvent) => {
      const by = { ArrowLeft: -20, ArrowRight: 20 }[e.key]
      if (!by) return
      e.preventDefault()
      hold()
      speed = 0
      deg += by
      show()
      release()
    }

    for (const t of turns) t.pause()
    show()
    setAwake()
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('keydown', key)
    window.addEventListener('focus', setAwake)
    window.addEventListener('blur', setAwake)
    document.addEventListener('visibilitychange', setAwake)
    const themes = new MutationObserver(setAwake)
    themes.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    return () => {
      cancelAnimationFrame(raf)
      for (const t of turns) t.cancel()
      themes.disconnect()
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('keydown', key)
      window.removeEventListener('focus', setAwake)
      window.removeEventListener('blur', setAwake)
      document.removeEventListener('visibilitychange', setAwake)
    }
  }, [])

  const src = (part: string) => `/fg/pendant/${level}${part}.webp`
  return (
    <div
      ref={root}
      className={`pendant grade-${level}${locked ? ' locked' : ''}`}
      role="img"
      tabIndex={0}
      aria-label={`${name} pendant, drag or use the arrow keys to turn it`}
    >
      <div ref={tilt} className="pendant-tilt">
        <div ref={spin} className="pendant-spin">
          {EDGE.map(({ tone, transform }, i) => (
            <img key={i} className="edge" src={src(`-edge${tone}`)} alt="" style={{ transform }} draggable={false} />
          ))}
          <img src={src('')} alt="" style={{ transform: side(0) }} draggable={false} />
          {level > 0 &&
            [0, 1].map((k) => (
              <img
                key={k}
                className="fire"
                src={src(`-fire${k}`)}
                alt=""
                style={{ transform: side(0, 0.4 + k * 0.4), transformOrigin: '50% 33.36%' }}
                draggable={false}
              />
            ))}
          <img className="shade" src={src('')} alt="" style={{ transform: side(0, 1.4) }} draggable={false} />
          <img src={src('-back')} alt="" style={{ transform: side(180) }} draggable={false} />
          <img className="shade" src={src('-back')} alt="" style={{ transform: side(180, 1) }} draggable={false} />
        </div>
      </div>
    </div>
  )
}
