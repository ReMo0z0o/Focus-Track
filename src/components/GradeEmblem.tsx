import { useEffect, useRef } from 'react'
import { useEmblem3D } from '@/fg'

/** Pointy-top hexagon outline shared by the 2D emblem and the 3D prism. */
export const HEX_POINTS: [number, number][] = [
  [60, 4],
  [112, 34],
  [112, 98],
  [60, 128],
  [8, 98],
  [8, 34],
]

export const HEX_VIEW = { w: 120, h: 132 }

const OUTER = HEX_POINTS.map((p) => p.join(',')).join(' ')
// Inner edge of the metal bezel — the recessed plate that cradles the gem.
const PLATE = '60,14 103,39 103,93 60,118 17,93 17,39'

const CX = 60
const CY = 66

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V']

/** Watch-bezel tick ring (fits inside the hex: inscribed radius ~52). */
const BEZEL_TICKS = Array.from({ length: 24 }, (_, i) => {
  const a = (i * 15 * Math.PI) / 180
  const long = i % 6 === 0
  const r1 = long ? 44.5 : 46.5
  const r2 = 51
  return {
    x1: CX + r1 * Math.cos(a),
    y1: CY + r1 * Math.sin(a),
    x2: CX + r2 * Math.cos(a),
    y2: CY + r2 * Math.sin(a),
    long,
  }
})

/** Engraved rays fanning out from behind the medallion (grade >= 4). */
const BACK_RAYS = Array.from({ length: 12 }, (_, i) => {
  const a = ((i * 30 + 15) * Math.PI) / 180
  return {
    x1: CX + 25 * Math.cos(a),
    y1: CY + 25 * Math.sin(a),
    x2: CX + 40 * Math.cos(a),
    y2: CY + 40 * Math.sin(a),
  }
})

/** Laurel leaves flanking the numeral; the top rows join in at grade 5. */
const SPRIG_LEAVES = [
  { x: 33.5, y: 111, a: -50 },
  { x: 29.5, y: 103.5, a: -66 },
  { x: 27.2, y: 95.5, a: -80 },
  { x: 26.8, y: 87.5, a: -94 },
]
const WREATH_EXTRA = [
  { x: 28.2, y: 79.5, a: -106 },
  { x: 31.2, y: 72, a: -118 },
]

const BACK_STARS = [
  { x: 60, y: 18, r: 2.2, delay: '0s' },
  { x: 99, y: 42, r: 1.8, delay: '1.2s' },
  { x: 99, y: 90, r: 2, delay: '2.1s' },
  { x: 21, y: 42, r: 2, delay: '0.7s' },
  { x: 21, y: 90, r: 1.8, delay: '2.8s' },
]

function starPath(r: number): string {
  return `M0 ${-r * 2} L${r * 0.5} ${-r * 0.5} L${r * 2} 0 L${r * 0.5} ${r * 0.5} L0 ${r * 2} L${-r * 0.5} ${r * 0.5} L${-r * 2} 0 L${-r * 0.5} ${-r * 0.5} Z`
}

// Twinkling sparkle positions (kept inside the viewBox so they aren't clipped).
const SPARKLES = [
  { x: 90, y: 30, r: 2.6, delay: '0s' },
  { x: 30, y: 44, r: 2.0, delay: '1.1s' },
  { x: 96, y: 84, r: 2.3, delay: '0.6s' },
  { x: 22, y: 88, r: 1.8, delay: '1.8s' },
  { x: 74, y: 18, r: 1.6, delay: '2.4s' },
  { x: 60, y: 112, r: 2.0, delay: '3.0s' },
]

/**
 * Jewellery-grade rank emblem: a faceted metal bezel cradling a cut
 * gem-flame that licks and dances. Richness scales with the grade —
 * more flame layers, sparkles, a halo and light beams at the top ranks.
 * `width < 60` renders a compact version (just bezel + animated flame) so
 * small badges stay legible.
 */
/** From this size on, the flame is worth a pre-drawn animation when 3D is not available. */
const ANIMATED_FROM_PX = 100

/** Living flame: the higher the grade, the wilder it burns. A still picture stands in until it is drawn. */
export function GradeEmblem({ level, width = 132 }: { level: number; width?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const works = useEmblem3D()
  const drawn = works === false && width >= ANIMATED_FROM_PX
  useEffect(() => {
    if (!works || !ref.current) return
    return window.grades.poser(ref.current, level)
  }, [works, level])
  return (
    <span className="embleme" style={{ width, height: width }} aria-hidden="true">
      {drawn ? (
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet={`/fg/grade-${level}.webp`} />
          <img src={`/fg/grade-${level}-anime.webp`} alt="" />
        </picture>
      ) : (
        <canvas ref={ref} style={{ backgroundImage: `url(/fg/grade-${level}.webp)` }} />
      )}
    </span>
  )
}
