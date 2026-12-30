import { useEffect, useRef } from 'react'
import { useEmblem3D } from '@/fg'
import { GRADE_NAMES } from '@/lib/stats'

/**
 * The grade emblem, to spin by hand: click and drag, touch, or arrow keys, with
 * inertia. Drawn live in 3D when the browser can. Otherwise it is a flame filmed
 * in advance, and sixty pictures all around it while it is being turned.
 */

/** Max tilt on the X axis, degrees. */
const MAX_TILT = 80
const DRAG_SENSITIVITY = 0.45
const FRICTION = 0.94
/** Pictures around the emblem, laid out ten to a row. */
const VIEWS = 60
const PER_ROW = 10
/** Where the filmed flame starts, and how long to leave a turned emblem alone before going back to it. */
const FRONT_DEG = 9
const BACK_TO_FRONT_MS = 6000

export function Emblem3D({
  level,
  width = 300,
  locked = false,
}: {
  level: number
  width?: number
  locked?: boolean
}) {
  const stageRef = useRef<HTMLCanvasElement>(null)
  const state = useRef({
    rx: -8,
    ry: 24,
    vy: 0,
    dragging: false,
    interacted: false,
    lastX: 0,
    lastY: 0,
    lastMoveT: 0,
  })

  const height = width
  const vue = useRef(level)
  vue.current = level

  const works = useEmblem3D()
  const around = useRef<HTMLDivElement>(null)
  const film = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (!works || !stageRef.current) return
    return window.embleme(
      stageRef.current,
      () => ({ niveau: vue.current, rx: state.current.rx, ry: state.current.ry, anim: 1, recul: 1.4 }),
      { aa: 1, serie: 1 },
    )?.stop
  }, [works])

  /* Animation loop: idle swing + inertia. Written straight to the DOM, no React state per frame. */
  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = performance.now()
    const loop = (t: number) => {
      const dt = Math.min(64, t - last)
      last = t
      const s = state.current
      if (!s.dragging) {
        if (Math.abs(s.vy) > 0.02) {
          s.ry += s.vy * (dt / 16)
          s.vy *= FRICTION
          s.lastMoveT = t
        } else if (!s.interacted && !reduceMotion) {
          s.ry = 26 * Math.sin(t / 2600)
        }
      }
      if (around.current) {
        // Pre-drawn: after a while, turn back to the front and let the flame play again.
        if (s.interacted && !s.dragging && t - s.lastMoveT > BACK_TO_FRONT_MS) {
          const front = Math.round((s.ry - FRONT_DEG) / 360) * 360 + FRONT_DEG
          const step = 1 - Math.exp(-dt / 260)
          s.ry += (front - s.ry) * step
          s.rx += (-8 - s.rx) * step
          if (Math.abs(front - s.ry) < 1.5) s.interacted = false
        }
        const view = ((Math.round((s.ry * VIEWS) / 360) % VIEWS) + VIEWS) % VIEWS
        const el = around.current
        el.style.visibility = s.interacted ? 'visible' : 'hidden'
        el.style.backgroundPosition = `${((view % PER_ROW) / (PER_ROW - 1)) * 100}% ${(Math.floor(view / PER_ROW) / (VIEWS / PER_ROW - 1)) * 100}%`
        el.style.transform = `perspective(900px) rotateX(${((s.rx + 8) * 0.6).toFixed(1)}deg)`
        if (film.current) film.current.style.visibility = s.interacted ? 'hidden' : 'visible'
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = state.current
    s.dragging = true
    s.interacted = true
    s.vy = 0
    s.lastX = e.clientX
    s.lastY = e.clientY
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = state.current
    if (!s.dragging) return
    const dx = e.clientX - s.lastX
    const dy = e.clientY - s.lastY
    s.lastX = e.clientX
    s.lastY = e.clientY
    s.ry += dx * DRAG_SENSITIVITY
    s.rx = Math.max(-MAX_TILT, Math.min(MAX_TILT, s.rx - dy * DRAG_SENSITIVITY))
    s.vy = dx * DRAG_SENSITIVITY
    s.lastMoveT = performance.now()
  }

  const endDrag = () => {
    const s = state.current
    // A pause before release is a hold, not a flick — drop stale velocity.
    if (performance.now() - s.lastMoveT > 120) s.vy = 0
    s.dragging = false
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const s = state.current
    const step = 12
    if (e.key === 'ArrowLeft') s.ry -= step
    else if (e.key === 'ArrowRight') s.ry += step
    else if (e.key === 'ArrowUp')
      s.rx = Math.min(MAX_TILT, s.rx + step)
    else if (e.key === 'ArrowDown')
      s.rx = Math.max(-MAX_TILT, s.rx - step)
    else return
    e.preventDefault()
    s.interacted = true
    s.lastMoveT = performance.now()
    s.vy = 0
  }

  return (
    <div
      className={`emblem3d grade-${level}${locked ? ' locked' : ''}`}
      style={{ width, height }}
      role="img"
      tabIndex={0}
      aria-label={`${GRADE_NAMES[level]} emblem in 3D, drag or use arrow keys to rotate`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={endDrag}
      onKeyDown={onKeyDown}
    >
{works === false ? (
        <div className="emblem-drawn" style={{ width: width * 1.4, height: height * 1.4, margin: -width * 0.2 }}>
          <picture>
            <source media="(prefers-reduced-motion: reduce)" srcSet={`/fg/grade-${level}.webp`} />
            <img ref={film} src={`/fg/grade-${level}-anime.webp`} alt="" draggable={false} />
          </picture>
          <div ref={around} style={{ backgroundImage: `url(/fg/grade-${level}-tour.webp)` }} />
        </div>
      ) : (
        <canvas
          ref={stageRef}
          style={{ width: width * 1.4, height: height * 1.4, display: 'block', margin: -width * 0.2, background: `url(/fg/grade-${level}.webp) center / 71.4% no-repeat` }}
        />
      )}
    </div>
  )
}
