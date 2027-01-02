import { useEffect, useRef } from 'react'
import { DAWN_MS, DUSK_MS, FILMS, FIRST_VISIT_MS, picture } from '@/lib/films'
import { isResting } from '@/lib/rest'

const LOOK_AGAIN_MS = 1_000
/** A visit that cannot load is skipped: the place just stays as it is. */
const LOAD_PATIENCE_MS = 40_000
const FADE_MS = 600

/** MP4 first: every recent computer decodes it in hardware. */
const sources = (video: HTMLVideoElement, name: string) => {
  video.replaceChildren(
    ...(['mp4', 'webm'] as const).map((kind) => Object.assign(document.createElement('source'), { src: `/fg/${name}.${kind}`, type: `video/${kind}` })),
  )
  video.load()
}

const empty = (video: HTMLVideoElement) => {
  video.pause()
  video.replaceChildren()
  video.load()
}

const isPaused = () => document.documentElement.dataset.etat === 'pause'

/** Backdrop of the worlds listed in lib/films. Mounted once per world (give it a key). */
export function Film({ theme }: { theme: string }) {
  const world = FILMS[theme]!
  const first = world.scenes[0]!
  const still = useRef<HTMLImageElement>(null)
  const loop = useRef<HTMLVideoElement>(null)
  const visit = useRef<HTMLVideoElement>(null)
  const night = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const root = document.documentElement
    const image = still.current!
    const quiet = loop.current!
    const show = visit.current!
    const dark = night.current!
    const stop = new AbortController()
    let visiting = false

    const wait = (ms: number) =>
      new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(resolve, ms)
        stop.signal.addEventListener('abort', () => { clearTimeout(timer); reject(stop.signal.reason) }, { once: true })
      })
    /** Nobody comes while the tab is hidden or the session paused. */
    const audience = async () => {
      while (document.hidden || isPaused()) await wait(LOOK_AGAIN_MS)
    }
    const setStill = async (name: string) => {
      image.src = picture(name)
      await image.decode().catch(() => {})
      stop.signal.throwIfAborted()
    }
    const once = (video: HTMLVideoElement, event: string) =>
      new Promise<void>((resolve, reject) => {
        video.addEventListener(event, () => resolve(), { once: true, signal: stop.signal })
        stop.signal.addEventListener('abort', () => reject(stop.signal.reason), { once: true })
      })

    /** The quiet loop and the visitor both stop with the session; the loop also stops when you look elsewhere. */
    const follow = () => {
      const still = isPaused()
      if (quiet.childElementCount) {
        if (still || visiting || isResting()) quiet.pause()
        else void quiet.play().catch(() => {})
      }
      if (visiting) {
        if (still) show.pause()
        else void show.play().catch(() => {})
      }
    }

    const receive = async (name: string, after: string) => {
      sources(show, name)
      const ready = await Promise.race([once(show, 'canplaythrough').then(() => true), wait(LOAD_PATIENCE_MS).then(() => false)])
      if (!ready) {
        empty(show)
        return setStill(after)
      }
      await audience()
      visiting = true
      try {
        const over = once(show, 'ended')
        over.catch(() => {}) // leaving the page is handled by the next wait
        await show.play()
        show.classList.add('on')
        root.dataset.visit = theme
        await wait(FADE_MS)
        follow()
        await over
        await setStill(after)
      } catch (error) {
        stop.signal.throwIfAborted()
        console.warn('Visit skipped:', error)
        await setStill(after)
      } finally {
        visiting = false
        delete root.dataset.visit
      }
      follow()
      show.classList.remove('on')
      await wait(FADE_MS)
      empty(show)
    }

    const live = async () => {
      if (first.before) await setStill(first.before)
      await wait(FIRST_VISIT_MS)
      for (let turn = 0; ; turn++) {
        const scene = world.scenes[turn % world.scenes.length]!
        if (!scene.visit) return
        await audience()
        await receive(scene.visit, scene.still)
        const next = world.scenes[(turn + 1) % world.scenes.length]!
        if (next === scene) {
          await wait(world.everyMs)
          continue
        }
        // The dark deepens until nothing is left of this place, then lifts on the next one
        await wait(world.everyMs - DUSK_MS - DAWN_MS)
        await audience()
        dark.style.transition = `opacity ${DUSK_MS}ms cubic-bezier(.5,0,.8,.6)`
        dark.style.opacity = '1'
        await wait(DUSK_MS + 800)
        await setStill(next.before ?? next.still)
        dark.style.transition = `opacity ${DAWN_MS}ms ease-out`
        dark.style.opacity = '0'
        await wait(DAWN_MS)
      }
    }

    if (first.loop) {
      sources(quiet, first.loop)
      quiet.addEventListener('playing', () => quiet.classList.add('on'), { signal: stop.signal })
    }
    follow()
    for (const event of ['focus', 'blur'] as const) addEventListener(event, follow, { signal: stop.signal })
    document.addEventListener('visibilitychange', follow, { signal: stop.signal })
    const state = new MutationObserver(follow)
    state.observe(root, { attributes: true, attributeFilter: ['data-etat'] })
    live().catch((error) => { if (!stop.signal.aborted) console.error('Backdrop stopped:', error) })

    return () => {
      stop.abort()
      state.disconnect()
      delete root.dataset.visit
      empty(quiet)
      empty(show)
    }
  }, [first, theme, world])

  return (
    <div className="film" aria-hidden="true">
      <img ref={still} src={picture(first.still)} alt="" />
      <video ref={loop} muted loop playsInline />
      <video ref={visit} muted playsInline />
      <div className="film-veil" />
      <div className="film-night" ref={night} />
    </div>
  )
}

const PREVIEW_REST_MS = 5_000

/** The same world shown to a visitor of the home page. */
export function FilmPreview({ theme }: { theme: string }) {
  const scene = FILMS[theme]!.scenes[0]!
  // The quiet loop when there is one: who comes by stays a surprise for those who unlock the world
  const clip = scene.loop ?? scene.visit!
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current!
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let seen = false
    let timer = 0
    const again = () => { timer = window.setTimeout(() => seen && void video.play().catch(() => {}), scene.loop ? 0 : PREVIEW_REST_MS) }
    const shown = () => video.classList.add('on')
    const watch = new IntersectionObserver(([entry]) => {
      seen = !!entry?.isIntersecting
      if (!seen) return video.pause()
      if (!video.childElementCount) sources(video, clip)
      if (!video.ended) void video.play().catch(() => {})
      else again()
    }, { threshold: 0.3 })
    watch.observe(video)
    video.addEventListener('playing', shown)
    video.addEventListener('ended', again)
    return () => {
      clearTimeout(timer)
      watch.disconnect()
      video.removeEventListener('playing', shown)
      video.removeEventListener('ended', again)
      empty(video)
    }
  }, [clip, scene])
  return (
    <div className="film lp-film" aria-hidden="true">
      <img src={picture(scene.still)} alt="" loading="lazy" />
      <video ref={ref} muted loop={!!scene.loop} playsInline />
      <div className="film-veil" />
    </div>
  )
}
