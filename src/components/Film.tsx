import { useEffect, useRef } from 'react'
import { DAWN_MS, DUSK_MS, FILMS, FIRST_VISIT_MS, picture, visitsDue } from '@/lib/films'
import type { FilmScene } from '@/lib/films'
import { focusClock } from '@/lib/focus-clock'
import { isResting } from '@/lib/rest'

const LOOK_AGAIN_MS = 1_000
/** A visit that cannot load is skipped: the place just stays as it is. */
const LOAD_PATIENCE_MS = 40_000
const FADE_MS = 600
/** Going dark when nobody waits for it: back to the empty place, or a visit that is late. */
const QUICK_DUSK_MS = 2_500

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
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (calm && !world.firstFocusMs) return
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

    /** The dark deepens until nothing is left of this place, then lifts on the next one. */
    const turnTo = async (next: FilmScene, duskMs = DUSK_MS) => {
      if (calm) return setStill(next.before ?? next.still)
      dark.style.transition = `opacity ${duskMs}ms cubic-bezier(.5,0,.8,.6)`
      dark.style.opacity = '1'
      await wait(duskMs + 800)
      await setStill(next.before ?? next.still)
      dark.style.transition = `opacity ${DAWN_MS}ms ease-out`
      dark.style.opacity = '0'
      await wait(DAWN_MS)
    }

    const live = async () => {
      if (!first.visit) return
      await wait(FIRST_VISIT_MS)
      for (;;) {
        await audience()
        await receive(first.visit, first.still)
        await wait(world.everyMs)
      }
    }

    /** Street Art: the walls follow the focus clock, see `firstFocusMs`. */
    const followFocus = async () => {
      const sceneOf = (visit: number) => world.scenes[(visit - 1) % world.scenes.length]!
      let session: string | null = null
      let done = 0
      let here = first
      for (;;) {
        await wait(LOOK_AGAIN_MS)
        const { session: now, focusMs } = focusClock
        const due = now ? visitsDue(world, focusMs) : 0
        if (now !== session) {
          session = now
          const clean = done === 0 && here === first
          done = due
          if (due) await setStill((here = sceneOf(due)).still) // picked up after a reload
          else if (!clean) await turnTo((here = first), QUICK_DUSK_MS)
          continue
        }
        if (!now || document.hidden || isPaused()) continue
        if (due > done) {
          const scene = sceneOf(due)
          if (scene !== here) await turnTo(scene, QUICK_DUSK_MS)
          here = scene
          done = due
          if (calm) await setStill(scene.still)
          else await receive(scene.visit!, scene.still)
        } else if (done && sceneOf(done + 1) !== here && visitsDue(world, focusMs + DUSK_MS + DAWN_MS) > done) {
          await turnTo((here = sceneOf(done + 1)))
        }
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
    const run = world.firstFocusMs ? followFocus : live
    run().catch((error) => { if (!stop.signal.aborted) console.error('Backdrop stopped:', error) })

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
      <img ref={still} src={picture(first.before ?? first.still)} alt="" />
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
