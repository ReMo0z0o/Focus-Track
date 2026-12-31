import { useEffect, useRef, useState } from 'react'
import { GRADE_NAMES } from '@/lib/stats'

/**
 * The large pendant of the Rewards page: a sculpted 3D object, filmed in advance
 * over one full turn. The browser only plays a small video, which any computer
 * does without effort. A drag or the arrow keys move through that same turn.
 */

const DRAG_TURNS_PER_PX = 1 / 620
const KEY_TURN = 1 / 18
/** How long to leave the pendant where it was put before it turns again. */
const REST_MS = 1400
const FLICK_DECAY_MS = 380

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
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const turnsAlone = () =>
      !calm &&
      document.documentElement.dataset.theme !== 'eco' &&
      document.hasFocus() &&
      !document.hidden

    let held = false
    let turn = 0
    let speed = 0
    let lastX = 0
    let lastT = 0
    let raf = 0
    let rest: ReturnType<typeof setTimeout> | undefined

    /** Show the picture for the current turn, one request at a time so a fast drag never queues up. */
    const show = () => {
      if (film.seeking || !film.duration) return
      const at = wrap(turn) * (film.duration - 0.05)
      if (Math.abs(film.currentTime - at) > 0.01) film.currentTime = at
    }
    const play = () => {
      if (!held && turnsAlone()) void film.play().catch(() => {})
      else film.pause()
    }
    const take = () => {
      clearTimeout(rest)
      cancelAnimationFrame(raf)
      if (!film.paused) turn = film.currentTime / (film.duration || 1)
      film.pause()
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
        else rest = setTimeout(play, REST_MS)
      }
      raf = requestAnimationFrame(step)
    }

    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId)
      take()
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
      take()
      turn += by
      speed = 0
      show()
      glide()
    }
    const seeked = () => {
      if (film.paused && film.duration) show()
    }
    const loaded = () => {
      setReady(true)
      play()
    }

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
    film.addEventListener('seeked', seeked)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('keydown', key)
    window.addEventListener('focus', play)
    window.addEventListener('blur', play)
    document.addEventListener('visibilitychange', play)
    const themes = new MutationObserver(play)
    themes.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    return () => {
      request.abort()
      if (url) URL.revokeObjectURL(url)
      clearTimeout(rest)
      cancelAnimationFrame(raf)
      themes.disconnect()
      film.removeEventListener('loadeddata', loaded)
      film.removeEventListener('seeked', seeked)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('keydown', key)
      window.removeEventListener('focus', play)
      window.removeEventListener('blur', play)
      document.removeEventListener('visibilitychange', play)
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
      <video key={level} ref={video} muted loop playsInline preload="auto" />
    </div>
  )
}
