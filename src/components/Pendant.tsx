import { useEffect, useRef, useState } from 'react'
import { GRADE_NAMES } from '@/lib/stats'

/**
 * The large pendant of the Rewards page: a sculpted 3D object, filmed in advance
 * over one full turn. It stays still until a drag or the arrow keys move through
 * that turn, so the browser only has to show pictures it already has.
 */

const DRAG_TURNS_PER_PX = 1 / 620
const KEY_TURN = 1 / 18
const FLICK_DECAY_MS = 380

/** The film starts with the front turned a little to the left. */
const START_DEG = -24
/** From this grade on, the fire also shines through the back. */
const LIT_BACK_FROM = 4
const BACK_LIGHT = 0.4

const wrap = (turn: number) => ((turn % 1) + 1) % 1

export function Pendant({ level, locked = false }: { level: number; locked?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const name = GRADE_NAMES[level]

  useEffect(() => {
    const el = root.current
    const film = video.current
    if (!el || !film) return
    setReady(false)
    let held = false
    let turn = 0
    let speed = 0
    let lastX = 0
    let lastT = 0
    let raf = 0

    /** The light of the fire follows the opening it comes from. */
    const aim = () => {
      const angle = ((START_DEG + turn * 360) * Math.PI) / 180
      const facing = Math.cos(angle)
      const seen = facing > 0 ? facing : level >= LIT_BACK_FROM ? -facing * BACK_LIGHT : 0
      el.style.setProperty('--seen', Math.min(1, seen * 1.3).toFixed(3))
      el.style.setProperty('--wide', Math.max(0.15, Math.abs(facing)).toFixed(3))
      el.style.setProperty('--aside', `${(Math.sin(angle) * 9).toFixed(1)}%`)
    }
    /** Show the picture for the current turn, one request at a time so a fast drag never queues up. */
    const show = () => {
      if (film.seeking || !film.duration) return
      aim()
      const at = wrap(turn) * (film.duration - 0.05)
      if (Math.abs(film.currentTime - at) > 0.01) film.currentTime = at
    }
    const glide = () => {
      let last = performance.now()
      const step = (now: number) => {
        const dt = Math.min(50, now - last)
        last = now
        turn += speed * dt
        speed *= Math.exp(-dt / FLICK_DECAY_MS)
        show()
        if (Math.abs(speed) > 0.00001) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }

    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId)
      cancelAnimationFrame(raf)
      held = true
      speed = 0
      lastX = e.clientX
      lastT = e.timeStamp
    }
    const move = (e: PointerEvent) => {
      if (!held) return
      const by = (e.clientX - lastX) * DRAG_TURNS_PER_PX
      turn += by
      speed = Math.max(-0.0016, Math.min(0.0016, by / Math.max(8, e.timeStamp - lastT)))
      lastX = e.clientX
      lastT = e.timeStamp
      show()
    }
    const up = (e: PointerEvent) => {
      if (!held) return
      held = false
      if (e.timeStamp - lastT > 100) speed = 0 // held still before letting go
      glide()
    }
    const key = (e: KeyboardEvent) => {
      const by = { ArrowLeft: -KEY_TURN, ArrowRight: KEY_TURN }[e.key]
      if (!by) return
      e.preventDefault()
      cancelAnimationFrame(raf)
      turn += by
      speed = 0
      show()
      glide()
    }
    const loaded = () => setReady(true)
    aim()

    // The whole film first: a drag can then jump anywhere in it at once.
    const kind = film.canPlayType('video/mp4; codecs="avc1.64001f"') ? 'mp4' : 'webm'
    const request = new AbortController()
    let url = ''
    void fetch(`/fg/pendant/${level}.${kind}`, { signal: request.signal })
      .then((answer) => (answer.ok ? answer.blob() : Promise.reject(new Error(`${answer.status}`))))
      .then((blob) => {
        url = URL.createObjectURL(blob)
        film.src = url
      })
      .catch(() => {}) // the still picture stays

    film.addEventListener('loadeddata', loaded)
    film.addEventListener('seeked', show)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('keydown', key)
    return () => {
      request.abort()
      if (url) URL.revokeObjectURL(url)
      cancelAnimationFrame(raf)
      film.removeEventListener('loadeddata', loaded)
      film.removeEventListener('seeked', show)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('keydown', key)
    }
  }, [level])

  return (
    <div
      ref={root}
      className={`pendant${locked ? ' locked' : ''}${ready ? ' ready' : ''}`}
      style={{ backgroundImage: `url(/fg/pendant/${level}.webp)` }}
      role="img"
      tabIndex={0}
      aria-label={`${name} pendant, drag or use the arrow keys to turn it`}
    >
      <video key={level} ref={video} muted playsInline preload="auto" />
      {level > 0 && <span className={`fire-light fire-${level}`} />}
    </div>
  )
}
