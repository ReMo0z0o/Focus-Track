import { useEffect, useRef } from 'react'
import { loadFg } from '@/fg'
import { GRADE_NAMES } from '@/lib/stats'

/**
 * A real-3D take on the grade emblem: the hexagonal badge is extruded into
 * a prism with CSS 3D transforms — front face (the emblem), a back face,
 * and six computed side faces. Click & drag (or touch) to spin it on both
 * axes, with inertia; it slowly auto-rotates while idle.
 */

/** Max tilt on the X axis, degrees. */
const MAX_TILT = 80
const DRAG_SENSITIVITY = 0.45
const IDLE_SPIN_DEG_PER_S = 14
const FRICTION = 0.94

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

  useEffect(() => {
    let stop: (() => void) | undefined
    let gone = false
    void loadFg().then(() => {
      if (gone || !stageRef.current) return
      stop = window.embleme(
        stageRef.current,
        () => ({ niveau: vue.current, rx: state.current.rx, ry: state.current.ry, anim: 1, recul: 1.4 }),
        { aa: 1, serie: 1 },
      )?.stop
    })
    return () => {
      gone = true
      stop?.()
    }
  }, [])

  /* Animation loop: idle spin + inertia. Transforms are written straight to
     the DOM node — no React state per frame. */
  useEffect(() => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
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
        } else if (!s.interacted && !reduceMotion) {
          s.ry = 26 * Math.sin(t / 2600)
        }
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
      <canvas ref={stageRef} style={{ width: width * 1.4, height: height * 1.4, display: 'block', margin: -width * 0.2, background: `url(/fg/grade-${level}.webp) center / 71.4% no-repeat` }} />
    </div>
  )
}
