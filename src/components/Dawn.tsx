import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { isResting } from '@/lib/rest'

/** One full shimmer of the light on the water. */
const SHIMMER_MS = 7000
/**
 * Ten small steps a second look the same as sixty on a slow fade, and the glass
 * above does not have to be drawn again in between.
 */
const STEP_MS = 100

const between = (a: number, b: number, k: number) => (a + (b - a) * k).toFixed(3)

/**
 * A sun climbing over a real sea, made of still pictures and gradients so it is
 * sharp everywhere, with or without a graphics card. Its height is the CSS
 * variable `--n`, from 0 (under the horizon) to 1. Styles live in aube.css.
 */
export function Dawn({ className = '', style }: { className?: string; style?: CSSProperties }) {
  const one = useRef<HTMLElement>(null)
  const two = useRef<HTMLElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let seen = false
    const watch = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting })
    watch.observe(one.current!)
    const step = () => {
      if (!seen || isResting() || !one.current || !two.current) return
      const k = (1 - Math.cos((performance.now() / SHIMMER_MS) * 2 * Math.PI)) / 2
      // The two pictures of the reflection take turns, brighter as the sun rises
      one.current.style.opacity = `calc(${between(0.2, 0.06, k)} + ${between(0.8, 0.34, k)}*var(--n,0))`
      two.current.style.opacity = `calc(${between(0.06, 0.2, k)} + ${between(0.3, 0.8, k)}*var(--n,0))`
    }
    const id = window.setInterval(step, STEP_MS)
    return () => {
      window.clearInterval(id)
      watch.disconnect()
    }
  }, [])

  return (
    <div className={`aube ${className}`} style={style} aria-hidden="true">
      <div className="aube-ciel">
        <div className="aube-lueur" />
        <div className="aube-monte">
          <div className="aube-halo" />
          <div className="aube-soleil" />
        </div>
        <div className="aube-brume" />
      </div>
      <div className="aube-mer">
        <div className="aube-teinte" />
        <i className="aube-reflet un" ref={one} />
        <i className="aube-reflet deux" ref={two} />
      </div>
      <div className="aube-ligne" />
      <div className="aube-grain" />
    </div>
  )
}
