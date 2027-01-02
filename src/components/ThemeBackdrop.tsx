import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { ambienceEnabled, startAmbience, stopAmbience } from '@/lib/audio'

/**
 * Full-screen animated backdrop for the "world" themes (fire, jungle,
 * polar, street, space, future, dragon, abyss, storm, sakura). Pure CSS
 * animations on transform/opacity; particle positions come from a seeded
 * PRNG so the markup is deterministic (SSR-safe, stable across renders).
 *
 * The layer sits at z-index -1 inside <body>: above the body background,
 * below all content, and never intercepts pointer events.
 */

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function gen<T>(seed: number, count: number, make: (r: () => number, i: number) => T): T[] {
  const r = mulberry32(seed)
  return Array.from({ length: count }, (_, i) => make(r, i))
}

type Vars = CSSProperties & Record<`--${string}`, string | number>

/* ---------------- particle sets (deterministic) ---------------- */

const STARS = gen(11, 30, (r) => ({
  left: r() * 100,
  top: r() * 100,
  size: 1 + r() * 1.8,
  delay: r() * 6,
  dur: 2.4 + r() * 4.2,
  big: false,
}))
const BIG_STARS = gen(12, 7, (r) => ({
  left: r() * 100,
  top: r() * 90,
  size: 2.6 + r() * 1.6,
  delay: r() * 5,
  dur: 3 + r() * 3,
  big: true,
}))
/** A whole meteor shower instead of the former lonely pair. */
const SHOOTS = gen(13, 7, (r) => ({
  top: 4 + r() * 66,
  delay: r() * 12,
  dur: 5.5 + r() * 8,
}))

const SNOW = gen(21, 14, (r) => ({
  left: r() * 100,
  size: 2.5 + r() * 4,
  delay: r() * 14,
  dur: 9 + r() * 9,
  sway: 20 + r() * 50,
  opacity: 0.35 + r() * 0.5,
  gustDelay: r() * 0.9,
}))
/** Detailed six-armed flakes (drawn as inline SVG, larger than the dots). */
const FLAKES = gen(22, 10, (r) => ({
  left: r() * 100,
  size: 10 + r() * 12,
  delay: r() * 16,
  dur: 12 + r() * 10,
  sway: 24 + r() * 40,
  opacity: 0.5 + r() * 0.45,
  gustDelay: r() * 0.9,
}))
/** Swirling wind wisps (flowing tails that curl up), swept in with the gust. */
const WISPS = [
  { design: 'curl', top: 20, width: 310, delay: 0.2, strength: 0.85 },
  { design: 'wave', top: 46, width: 350, delay: 0.9, strength: 0.6 },
  { design: 'curl', top: 68, width: 230, delay: 1.5, strength: 0.5 },
] as const

const WISP_PATHS: Record<'curl' | 'wave', { d: string; w: number }[]> = {
  curl: [
    { d: 'M4 58 C50 50 110 42 165 38', w: 2.4 },
    { d: 'M18 70 C70 64 130 56 182 50', w: 1.9 },
    { d: 'M0 44 C46 36 100 30 150 28', w: 1.5 },
    // tails flow into a curling loop, like a gust folding over itself
    { d: 'M150 28 C196 18 242 24 246 44 C249 61 220 71 204 60 C192 52 199 35 216 38', w: 2.8 },
  ],
  wave: [
    { d: 'M2 40 C50 16 110 56 170 32 C205 18 240 26 258 36', w: 2.8 },
    { d: 'M10 52 C60 30 120 64 180 44 C212 32 240 38 256 46', w: 2 },
    { d: 'M0 28 C48 8 108 44 168 22 C200 10 236 16 254 24', w: 1.4 },
  ],
}

const FIRE_EMBERS = gen(41, 22, (r) => ({
  left: r() * 100,
  size: 2.5 + r() * 3.5,
  delay: r() * 7,
  dur: 4.5 + r() * 4.5,
  dx: -40 + r() * 80,
}))
// (One big central flame erupts every 25s — see .tb-big-flame in CSS.)

const ORBS = gen(71, 6, (r) => ({
  left: 5 + r() * 90,
  top: 10 + r() * 60,
  size: 5 + r() * 8,
  delay: r() * 6,
  dur: 7 + r() * 7,
}))

const BUBBLES = gen(81, 24, (r) => ({
  left: r() * 100,
  size: 3 + r() * 7,
  delay: r() * 12,
  dur: 8 + r() * 9,
  dx: -30 + r() * 60,
}))
const FISH = gen(82, 8, (r, i) => ({
  top: 12 + r() * 72,
  size: 9 + r() * 9,
  delay: r() * 24,
  dur: 17 + r() * 17,
  ltr: i % 2 === 0,
}))
const PLANKTON = gen(83, 14, (r) => ({
  left: r() * 100,
  top: r() * 100,
  delay: r() * 8,
  dur: 5 + r() * 6,
  dx: -14 + r() * 28,
  dy: -18 + r() * 36,
}))
const KELP = gen(84, 7, (r, i) => ({
  left: 2 + i * 14.5 + r() * 7,
  height: 70 + r() * 90,
  delay: r() * 5,
  dur: 5.5 + r() * 4,
}))
const VENT_EMBERS = gen(85, 9, (r) => ({
  left: 34 + r() * 60,
  delay: r() * 5,
  dur: 2.6 + r() * 2.4,
  dx: -16 + r() * 32,
}))
/** Hand-placed seafloor garden: coral clusters + anemones (left %, scale, mirror, variant). */
const CORALS = [
  { left: 2, scale: 1, flip: false, v: 0 },
  { left: 16, scale: 0.7, flip: true, v: 1 },
  { left: 44, scale: 0.78, flip: false, v: 1 },
  { left: 71, scale: 1.06, flip: true, v: 0 },
  { left: 89, scale: 0.85, flip: false, v: 1 },
]
const ANEMONES = [
  { left: 11, scale: 1, delay: 0 },
  { left: 81, scale: 0.8, delay: -2.1 },
]

const RAIN = gen(91, 34, (r) => ({
  left: -5 + r() * 112,
  height: 42 + r() * 42,
  delay: r() * 3,
  dur: 0.9 + r() * 0.9,
  opacity: 0.18 + r() * 0.4,
}))
const STORM_CLOUDS = gen(92, 4, (r, i) => ({
  left: -15 + i * 28 + r() * 12,
  top: -14 + r() * 16,
  size: 260 + r() * 220,
  delay: r() * 30,
  dur: 38 + r() * 34,
}))

/* ---------------- per-theme layers ---------------- */

function renderLayers(theme: string): ReactNode | null {
  switch (theme) {
    case 'space':
      return (
        <>
          <div className="tb-nebula tb-nebula-1" />
          <div className="tb-nebula tb-nebula-2" />
          {[...STARS, ...BIG_STARS].map((s, i) => (
            <span
              key={i}
              className={`tb-star${s.big ? ' big' : ''}`}
              style={{
                left: `${s.left}%`,
                top: `${s.top}%`,
                width: s.size,
                height: s.size,
                animationDelay: `-${s.delay}s`,
                animationDuration: `${s.dur}s`,
              }}
            />
          ))}
          {SHOOTS.map((s, i) => (
            <span
              key={i}
              className="tb-shooting"
              style={{
                top: `${s.top}%`,
                animationDelay: `${s.delay}s`,
                animationDuration: `${s.dur}s`,
              }}
            />
          ))}
          {/* the 10s comet: glowing head, twin gradient tails */}
          <span className="tb-comet">
            <span className="tb-comet-tail dust" />
            <span className="tb-comet-tail" />
            <span className="tb-comet-head" />
          </span>
        </>
      )
    case 'polar':
      return (
        <>
          <div className="tb-aurora tb-aurora-1" />
          <div className="tb-aurora tb-aurora-2" />
          {/* the gust wrapper shoves each fall sideways every 16s */}
          {SNOW.map((s, i) => (
            <span
              key={i}
              className="tb-gust"
              style={{ left: `${s.left}%`, animationDelay: `${s.gustDelay}s` }}
            >
              <span
                className="tb-snow"
                style={
                  {
                    width: s.size,
                    height: s.size,
                    opacity: s.opacity,
                    animationDelay: `-${s.delay}s`,
                    animationDuration: `${s.dur}s`,
                    '--sway': `${s.sway}px`,
                  } as Vars
                }
              />
            </span>
          ))}
          {FLAKES.map((f, i) => (
            <span
              key={i}
              className="tb-gust"
              style={{ left: `${f.left}%`, animationDelay: `${f.gustDelay}s` }}
            >
              <svg
                className="tb-flake"
                width={f.size}
                height={f.size}
                viewBox="0 0 24 24"
                style={
                  {
                    opacity: f.opacity,
                    animationDelay: `-${f.delay}s`,
                    animationDuration: `${f.dur}s`,
                    '--sway': `${f.sway}px`,
                  } as Vars
                }
              >
                <g stroke="#eef6ff" strokeWidth="1.5" strokeLinecap="round" fill="none">
                  {[0, 60, 120].map((a) => (
                    <line key={a} x1="12" y1="2" x2="12" y2="22" transform={`rotate(${a} 12 12)`} />
                  ))}
                  {[0, 60, 120, 180, 240, 300].map((a) => (
                    <path
                      key={a}
                      d="M12 4.5 L9.6 7.2 M12 4.5 L14.4 7.2"
                      transform={`rotate(${a} 12 12)`}
                    />
                  ))}
                </g>
              </svg>
            </span>
          ))}
          {WISPS.map((w, i) => (
            <svg
              key={i}
              className="tb-wisp"
              viewBox="0 0 260 90"
              width={w.width}
              height={(w.width * 90) / 260}
              style={{ top: `${w.top}%`, animationDelay: `${w.delay}s` }}
            >
              <defs>
                {/* tails fade out behind the head of the gust */}
                <linearGradient id={`tb-wgr-${i}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#dbeeff" stopOpacity="0" />
                  <stop offset="0.4" stopColor="#dbeeff" stopOpacity="0.45" />
                  <stop offset="0.85" stopColor="#f2f9ff" stopOpacity="1" />
                  <stop offset="1" stopColor="#f2f9ff" stopOpacity="0.75" />
                </linearGradient>
              </defs>
              <g
                fill="none"
                stroke={`url(#tb-wgr-${i})`}
                strokeLinecap="round"
                opacity={w.strength}
              >
                {WISP_PATHS[w.design].map((p, j) => (
                  <path key={j} d={p.d} strokeWidth={p.w} />
                ))}
              </g>
            </svg>
          ))}
        </>
      )
    case 'fire':
      return (
        <>
          <div className="tb-heat" />
          <div className="tb-heat-surge" />
          {/* the 25s eruption: burst envelope outside, raging licks inside */}
          <div className="tb-big-flame">
            <span className="tb-big-flame-body">
              <span className="tb-big-flame-inner" />
              <span className="tb-big-flame-core" />
            </span>
          </div>
          {FIRE_EMBERS.map((e, i) => (
            <span
              key={i}
              className="tb-ember"
              style={
                {
                  left: `${e.left}%`,
                  width: e.size,
                  height: e.size,
                  animationDelay: `-${e.delay}s`,
                  animationDuration: `${e.dur}s`,
                  '--dx': `${e.dx}px`,
                } as Vars
              }
            />
          ))}
        </>
      )
    case 'future':
      return (
        <>
          <div className="tb-grid-wrap">
            <div className="tb-grid" />
          </div>
          <div className="tb-scanline" />
          {ORBS.map((o, i) => (
            <span
              key={i}
              className="tb-orb"
              style={{
                left: `${o.left}%`,
                top: `${o.top}%`,
                width: o.size,
                height: o.size,
                animationDelay: `-${o.delay}s`,
                animationDuration: `${o.dur}s`,
              }}
            />
          ))}
        </>
      )
    case 'abyss':
      return (
        <>
          <div className="tb-ray tb-ray-1" />
          <div className="tb-ray tb-ray-2" />
          <div className="tb-ray tb-ray-3" />
          <RockLine />
          <div className="tb-abyss-floor" />
          <Vent />
          {KELP.map((k, i) => (
            <span
              key={i}
              className="tb-kelp"
              style={{
                left: `${k.left}%`,
                height: k.height,
                animationDelay: `-${k.delay}s`,
                animationDuration: `${k.dur}s`,
              }}
            />
          ))}
          {CORALS.map((c, i) => (
            <span
              key={i}
              className="tb-coral"
              style={
                {
                  left: `${c.left}%`,
                  '--cs': c.scale,
                  '--cf': c.flip ? -1 : 1,
                } as Vars
              }
            >
              <CoralSvg variant={c.v} />
            </span>
          ))}
          {ANEMONES.map((a, i) => (
            <span
              key={i}
              className="tb-anemone"
              style={{ left: `${a.left}%`, '--cs': a.scale } as Vars}
            >
              <AnemoneSvg phase={a.delay} />
            </span>
          ))}
          {FISH.map((f, i) => (
            <span
              key={i}
              className={`tb-fish${f.ltr ? '' : ' rtl'}`}
              style={{
                top: `${f.top}%`,
                width: f.size * 2.4,
                height: f.size,
                animationDelay: `-${f.delay}s`,
                animationDuration: `${f.dur}s`,
              }}
            />
          ))}
          {BUBBLES.map((b, i) => (
            <span
              key={i}
              className="tb-bubble"
              style={
                {
                  left: `${b.left}%`,
                  width: b.size,
                  height: b.size,
                  animationDelay: `-${b.delay}s`,
                  animationDuration: `${b.dur}s`,
                  '--dx': `${b.dx}px`,
                } as Vars
              }
            />
          ))}
          {PLANKTON.map((p, i) => (
            <span
              key={i}
              className="tb-plankton"
              style={
                {
                  left: `${p.left}%`,
                  top: `${p.top}%`,
                  animationDelay: `-${p.delay}s`,
                  animationDuration: `${p.dur}s`,
                  '--dx': `${p.dx}px`,
                  '--dy': `${p.dy}px`,
                } as Vars
              }
            />
          ))}
          <AnglerFish />
        </>
      )
    case 'storm':
      return (
        <>
          <div className="tb-flash tb-flash-1" />
          <div className="tb-flash tb-flash-2" />
          <span className="tb-bolt tb-bolt-1" />
          <span className="tb-bolt tb-bolt-2" />
          {STORM_CLOUDS.map((c, i) => (
            <span
              key={i}
              className="tb-storm-cloud"
              style={{
                left: `${c.left}%`,
                top: `${c.top}%`,
                width: c.size,
                height: c.size * 0.45,
                animationDelay: `-${c.delay}s`,
                animationDuration: `${c.dur}s`,
              }}
            />
          ))}
          {RAIN.map((d, i) => (
            <span
              key={i}
              className="tb-rain"
              style={{
                left: `${d.left}%`,
                height: d.height,
                opacity: d.opacity,
                animationDelay: `-${d.delay}s`,
                animationDuration: `${d.dur}s`,
              }}
            />
          ))}
        </>
      )
    default:
      return null
  }
}

/** The sound of the street, without its scene: the wall is drawn by fg/scene.js now. */
function StreetSound() {
  // Room tone, only if the user asked for it. The audio context is locked
  // until a real gesture, so the first attempt usually fails on a fresh
  // load — keep listening for a click until it takes. This effect always
  // registers its cleanup, even when ambience is off, because the Settings
  // toggle can start the hum while the theme is already mounted and it
  // must not outlive the theme.
  useEffect(() => {
    const begin = () => {
      if (!ambienceEnabled() || document.hidden) return
      if (startAmbience()) {
        window.removeEventListener('pointerdown', begin)
        window.removeEventListener('keydown', begin)
      }
    }
    begin()
    window.addEventListener('pointerdown', begin)
    window.addEventListener('keydown', begin)
    const onVisibility = () => {
      if (document.hidden) stopAmbience()
      else begin()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pointerdown', begin)
      window.removeEventListener('keydown', begin)
      document.removeEventListener('visibilitychange', onVisibility)
      stopAmbience()
    }
  }, [])
  return null
}

export function ThemeBackdrop() {
  const [theme, setTheme] = useState<string | null>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const el = document.documentElement
    const read = () => setTheme(el.dataset.theme ?? 'amber')
    read()
    const observer = new MutationObserver(read)
    observer.observe(el, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  // Stop the GPU work (blurred layers, compositing) while the tab is hidden.
  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden)
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  if (!theme) return null
  if (theme === 'street') return <StreetSound />
  const layers = renderLayers(theme)
  if (!layers) return null

  return (
    <>
      <div
        className={`theme-backdrop tb-${theme}${paused ? ' paused' : ''}`}
        aria-hidden="true"
      >
        {layers}
      </div>
    </>
  )
}

/* ================================================================== */
/* Scripted creatures                                                  */
/* ================================================================== */

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

/* ---------------- abyss: seafloor decor ---------------- */

/** Two staggered ridges of distant rock formations along the horizon. */
function RockLine() {
  return (
    <svg className="tb-rockline" viewBox="0 0 1200 190" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M0 190 L0 130 L70 96 L150 128 L230 84 L330 122 L420 70 L520 118 L600 92 L700 126 L790 78 L880 120 L980 96 L1060 130 L1140 104 L1200 126 L1200 190 Z"
        fill="#08151f"
        opacity="0.85"
      />
      <path
        d="M0 190 L0 156 L90 130 L200 158 L300 118 L420 152 L540 128 L660 156 L780 122 L900 150 L1020 130 L1120 158 L1200 140 L1200 190 Z"
        fill="#0c1e2b"
        opacity="0.9"
      />
    </svg>
  )
}

/** A coral cluster: branching coral + tube sponges (v0) or a sea fan (v1). */
function CoralSvg({ variant }: { variant: number }) {
  if (variant === 0) {
    return (
      <svg viewBox="0 0 120 90" width="100%" height="100%" aria-hidden="true">
        <ellipse cx="58" cy="87" rx="52" ry="7" fill="#0b1b26" />
        {/* branching coral */}
        <path
          d="M60 88 C58 70 60 56 52 42 M56 64 C48 56 44 48 44 38 M60 74 C66 62 70 52 68 40 M67 58 C73 52 77 46 78 38 M52 52 C46 48 42 44 40 44"
          stroke="#8a5a6e"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M60 88 C58 70 60 56 52 42 M56 64 C48 56 44 48 44 38 M60 74 C66 62 70 52 68 40 M67 58 C73 52 77 46 78 38"
          stroke="#a97487"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        <g fill="#c9909f">
          <circle cx="52" cy="41" r="2.6" />
          <circle cx="44" cy="37" r="2.2" />
          <circle cx="68" cy="39" r="2.4" />
          <circle cx="78" cy="37" r="2" />
          <circle cx="40" cy="43" r="1.8" />
        </g>
        {/* tube sponges */}
        <g fill="#3d7d80">
          <path d="M92 88 C91 70 92 60 95 56 C98 60 99 70 98 88 Z" />
          <path d="M102 88 C101 66 102 54 105 50 C108 54 109 66 108 88 Z" />
          <path d="M84 88 C83.5 74 84 68 86.5 65 C89 68 89.5 74 89 88 Z" />
        </g>
        <g fill="#123236">
          <ellipse cx="95" cy="57" rx="1.8" ry="1.1" />
          <ellipse cx="105" cy="51" rx="1.8" ry="1.1" />
          <ellipse cx="86.5" cy="66" rx="1.4" ry="0.9" />
        </g>
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 120 90" width="100%" height="100%" aria-hidden="true">
      <ellipse cx="60" cy="87" rx="46" ry="6" fill="#0b1b26" />
      {/* sea fan */}
      <path
        d="M62 88 C40 72 32 50 40 26 C50 36 56 36 61 29 C66 36 72 36 82 27 C89 50 82 72 62 88 Z"
        fill="#5a4a74"
        opacity="0.9"
      />
      <path
        d="M62 86 C50 70 46 52 48 34 M62 86 C58 66 58 48 56 30 M62 86 C64 66 66 48 66 30 M62 86 C72 68 76 52 76 34 M50 62 C58 58 68 58 76 61 M46 46 C56 42 68 42 78 45"
        stroke="#8e7aa5"
        strokeWidth="1.4"
        fill="none"
        opacity="0.85"
      />
      {/* side branch coral */}
      <path
        d="M22 88 C22 76 24 68 20 60 M22 78 C27 72 29 66 28 60"
        stroke="#8a5a6e"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="20" cy="59" r="2.2" fill="#c9909f" />
      <circle cx="28" cy="59" r="1.9" fill="#c9909f" />
      {/* polyp glints */}
      <circle cx="48" cy="34" r="1.1" fill="#9fd8d0" opacity="0.8" />
      <circle cx="76" cy="36" r="1.1" fill="#9fd8d0" opacity="0.7" />
      <circle cx="66" cy="30" r="0.9" fill="#9fd8d0" opacity="0.75" />
    </svg>
  )
}

/** Anemone with slow-waving tentacles around a squat trunk. */
function AnemoneSvg({ phase = 0 }: { phase?: number }) {
  const tentacles = [
    { d: 'M40 50 C36 40 32 32 25 26', delay: 0 },
    { d: 'M40 50 C38 38 36 28 33 21', delay: -0.7 },
    { d: 'M40 50 C40 36 40 27 40 18', delay: -1.4 },
    { d: 'M40 50 C42 38 44 28 47 21', delay: -2.1 },
    { d: 'M40 50 C44 40 48 32 55 26', delay: -2.8 },
    { d: 'M40 50 C46 44 51 38 59 35', delay: -3.4 },
    { d: 'M40 50 C34 44 29 38 21 35', delay: -0.4 },
  ]
  return (
    <svg viewBox="0 0 80 70" width="100%" height="100%" aria-hidden="true">
      {tentacles.map((t, i) => (
        <path
          key={i}
          className="tb-tentacle"
          d={t.d}
          stroke="#c98299"
          strokeWidth="3.2"
          fill="none"
          strokeLinecap="round"
          style={{ animationDelay: `${t.delay + phase}s` }}
          opacity="0.9"
        />
      ))}
      <path d="M26 70 C25 56 31 47 40 47 C49 47 55 56 54 70 Z" fill="#74495c" />
      <path d="M28 66 C34 62 46 62 52 66 C46 64 34 64 28 66 Z" fill="#8e5c72" opacity="0.8" />
      <ellipse cx="40" cy="69" rx="18" ry="3" fill="#0b1b26" />
    </svg>
  )
}

/** Hydrothermal chimney with a pulsing magma seam and rising embers. */
function Vent() {
  return (
    <div className="tb-vent">
      <span className="tb-vent-glow" />
      <svg viewBox="0 0 140 110" width="100%" height="100%" aria-hidden="true">
        <path d="M14 110 L24 66 L38 46 L52 68 L60 110 Z" fill="#0a1620" />
        <path d="M56 110 L68 78 L82 62 L96 84 L104 110 Z" fill="#0d1b26" />
        <path d="M96 110 L104 88 L116 78 L128 92 L134 110 Z" fill="#0a1620" />
        {/* magma seams */}
        <path
          d="M38 50 L36 66 L42 82 M82 66 L78 82 L84 96"
          stroke="#ff8a4d"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
          opacity="0.75"
        />
      </svg>
      {VENT_EMBERS.map((e, i) => (
        <span
          key={i}
          className="tb-vent-ember"
          style={
            {
              left: e.left,
              animationDelay: `-${e.delay}s`,
              animationDuration: `${e.dur}s`,
              '--dx': `${e.dx}px`,
            } as Vars
          }
        />
      ))}
    </div>
  )
}

/* ---------------- abyss: the anglerfish hunt ---------------- */

const ANGLER_W = 210
const ANGLER_H = 130
/** Lure position in the (left-facing) angler SVG, scaled to element px. */
const LURE_X = 19
const LURE_Y = 23
/** Mouth interior in element px — where caught prey struggles. */
const MOUTH_X = 46
const MOUTH_Y = 82

/**
 * Deep-sea anglerfish after the user's reference art: wrinkled taupe-bronze
 * hide with warts and mottling, a bulging ring-lit eye, X scars, tall ragged
 * spine crest, rayed fan fins, a fleshy stalked esca — and a jutting underbite
 * whose curved needle fangs rise in front of the snout.
 */
function AnglerSvg({ biting }: { biting: boolean }) {
  return (
    <svg
      className={`tb-angler${biting ? ' biting' : ''}`}
      viewBox="0 0 200 124"
      width={ANGLER_W}
      height={ANGLER_H}
    >
      <defs>
        <linearGradient id="tbab-skin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4c443c" />
          <stop offset="0.45" stopColor="#625950" />
          <stop offset="1" stopColor="#7b6f63" />
        </linearGradient>
        <linearGradient id="tbab-fin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a4636" />
          <stop offset="1" stopColor="#332419" />
        </linearGradient>
        <linearGradient id="tbab-jaw" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#77695d" />
          <stop offset="1" stopColor="#52463c" />
        </linearGradient>
      </defs>
      {/* tail fan, ragged trailing edge over strong rays */}
      <path
        d="M156 52 C166 45 176 39 190 36 C186 46 184 54 185 62 L180 60 L183 70 L179 70 L183 82 L177 79 L181 92 L175 88 L178 101 C169 95 162 87 157 78 Z"
        fill="url(#tbab-fin)"
        fillOpacity="0.95"
      />
      <path
        d="M160 56 L186 42 M162 64 L182 58 M162 72 L180 74 M161 78 L176 90"
        stroke="#2c211a"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.8"
      />
      {/* dorsal crest: tall torn spines rising off the back */}
      <path
        d="M70 20 L78 4 L84 17 L92 2 L98 16 L108 4 L114 17 L124 9 L128 20 L138 14 L141 24 L150 20 L152 32 C124 18 96 16 70 20 Z"
        fill="url(#tbab-fin)"
        fillOpacity="0.92"
      />
      <path
        d="M78 5 L81 17 M92 3 L95 16 M108 5 L110 16 M124 10 L125 19 M138 15 L139 23"
        stroke="#6e5844"
        strokeWidth="1.1"
        strokeLinecap="round"
        opacity="0.9"
      />
      {/* pelvic fin under the belly */}
      <path
        d="M56 106 C62 111 64 116 62 122 L58 117 L57 123 L52 116 C51 111 53 107.5 56 106 Z"
        fill="url(#tbab-fin)"
        fillOpacity="0.9"
      />
      {/* body: swollen head-mass, steep blunt snout, tapering peduncle */}
      <path
        d="M18 72 C14 60 16 46 26 34 C38 24 56 19 78 18 C104 17 128 24 146 36 C158 45 165 56 167 66 C168 74 167 82 163 90 C154 106 133 114 110 116 C86 118 60 112 42 100 C28 90 21 82 18 72 Z"
        fill="url(#tbab-skin)"
        stroke="rgba(120, 205, 215, 0.2)"
        strokeWidth="1"
      />
      {/* hide texture: mottling, wrinkle striations, warts, belly sheen */}
      <path d="M84 30 C98 25 112 27 122 34 C108 39 94 39 84 30 Z" fill="rgba(38, 32, 26, 0.45)" />
      <path d="M120 60 C132 56 144 60 150 68 C140 74 128 70 120 60 Z" fill="rgba(38, 32, 26, 0.35)" />
      <path d="M86 92 C96 88 108 90 114 96 C104 102 92 100 86 92 Z" fill="rgba(38, 32, 26, 0.3)" />
      <path
        d="M100 42 C103 58 103 78 98 96 M112 40 C116 58 116 80 111 100 M124 40 C129 58 129 80 124 100 M136 42 C141 58 141 78 137 96 M148 46 C152 60 152 76 148 90"
        stroke="rgba(42, 36, 30, 0.4)"
        strokeWidth="1.2"
        fill="none"
      />
      <path
        d="M60 44 C66 50 70 56 72 62 M50 36 C54 40 57 44 59 48"
        stroke="rgba(42, 36, 30, 0.4)"
        strokeWidth="1"
        fill="none"
      />
      <g fill="#8a7d6f" opacity="0.75">
        <circle cx="46" cy="30" r="1.6" />
        <circle cx="54" cy="25" r="1.2" />
        <circle cx="63" cy="31" r="1.9" />
        <circle cx="38" cy="40" r="1.3" />
        <circle cx="90" cy="54" r="1.4" />
        <circle cx="104" cy="32" r="1.2" />
        <circle cx="130" cy="44" r="1.5" />
        <circle cx="142" cy="56" r="1.1" />
        <circle cx="118" cy="78" r="1.3" />
        <circle cx="100" cy="68" r="1.1" />
      </g>
      <path d="M42 96 C70 110 110 112 140 100 C120 112 70 114 46 104 Z" fill="#8a7d6f" opacity="0.5" />
      {/* X scars */}
      <path
        d="M90 62 L98 70 M98 62 L90 70 M102 46 L109 53 M109 46 L102 53 M44 36 L49 41 M49 36 L44 41"
        stroke="#3f3129"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* nostril pit */}
      <circle cx="34" cy="50" r="2.2" fill="#241c16" />
      <path d="M31.6 48.4 A3 3 0 0 1 36.4 48.6" stroke="#7b6f63" strokeWidth="1" fill="none" />
      {/* mouth: the lip line sweeps from the snout up to a corner right
          below the eye — cavity dark, flesh-pink along the lip */}
      <path d="M14 56 C32 66 52 72 78 76 L80 86 C52 88 30 76 12 62 Z" fill="#150a0e" />
      <path d="M14 56 C32 66 52 72 78 76 L78.8 79.6 C54 76 32 68 13 59 Z" fill="#7d4a44" opacity="0.9" />
      {/* upper needle teeth, clearly hanging into the gape */}
      <path
        d="M21 60 L25.5 76 L28 62.5 Z M30 64.5 L34 81 L37 67 Z M39 68.5 L43 85 L46 70.5 Z M48 71.5 L51.5 87 L54.5 73.5 Z M57 74 L60 88 L62.5 75.5 Z M65 75.5 L67.5 87 L70 76.6 Z M71.5 76.4 L73.5 84 L75.5 77 Z"
        fill="#eae4d4"
      />
      {/* lower jaw: juts past the snout, long curved fangs rising in front
          of the face. Swings open on the hunt, snaps shut on the bite. */}
      <g className="tb-angler-jaw">
        <path
          d="M6 64 C24 80 48 86 78 82 C80 90 76 98 64 102 C46 107 24 100 14 88 C8.5 80 6 72 6 64 Z"
          fill="url(#tbab-jaw)"
          stroke="rgba(120, 205, 215, 0.18)"
          strokeWidth="1"
        />
        <path d="M7 66 C24 80 48 85 77 82 C54 88 28 84 8 70 Z" fill="#7d4a44" opacity="0.85" />
        <path
          d="M9 66 C8 56 9.5 45 13.5 35 C15 47 14.5 58 15 68 Z M17 70 C16.5 56 18.5 42 23.5 30 C25.5 44 24.5 60 25 73 Z M27 74 C27 62 29 50 33 41 C35 52 34 66 34.5 76.5 Z M40 77 C40 67 41.5 58 45 50 C47 60 46 70 46.5 79 Z M52 79.5 C52.5 71 54 63 57 57 C58.5 65 58 73 58.5 81 Z M63 81 C63.5 75 64.5 69 66.5 64 C68 70.5 67.5 76 68 81.5 Z M69.5 81.5 L71 74.5 L72.5 81.6 Z M73.5 81 L74.8 76 L76 80.8 Z"
          fill="#eae4d4"
        />
      </g>
      {/* bulging ring-lit eye above the mouth corner */}
      <circle cx="82" cy="54" r="14" fill="#2b2622" />
      <circle cx="82" cy="54" r="12" fill="#0a0c0f" />
      <circle cx="82" cy="54" r="12" fill="none" stroke="#a9b4b6" strokeWidth="2" opacity="0.8" />
      <circle cx="82" cy="54" r="9.8" fill="none" stroke="#6d7a7d" strokeWidth="0.9" opacity="0.5" />
      <circle cx="77" cy="48" r="3.4" fill="#eef4f4" />
      <circle cx="87" cy="59" r="1.6" fill="#eef4f4" opacity="0.8" />
      <path d="M74 63 A10 10 0 0 0 90 60" stroke="rgba(255, 255, 255, 0.18)" strokeWidth="1.5" fill="none" />
      {/* huge rayed pectoral fan */}
      <g className="tb-angler-fin">
        <path
          d="M118 80 C132 84 144 94 150 108 L144 105 L148 118 L140 112 L142 122 L132 116 L132 122 L122 112 C114 102 112 90 118 80 Z"
          fill="url(#tbab-fin)"
          fillOpacity="0.92"
        />
        <path
          d="M120 84 L146 106 M119 88 L140 114 M118 92 L132 120"
          stroke="#6e5844"
          strokeWidth="1"
          strokeLinecap="round"
          opacity="0.85"
        />
      </g>
      {/* fleshy illicium stalk + drooping esca */}
      <path
        d="M58 30 C50 16 40 8 28 8 C22 8 18 13 18 18"
        stroke="#8a6a5c"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M58 30 C50 16 40 8 28 8 C22 8 18 13 18 18"
        stroke="#b59182"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
        opacity="0.6"
      />
      <circle className="tb-lure-glow" cx="18.5" cy="21.5" r="10" fill="#cfeee8" />
      <path
        d="M18 14 C13.5 17 12.5 22.5 15.5 26.5 C19 30.5 24 28.5 24.5 23.5 C25 19 22 15.5 18 14 Z"
        fill="#f2fffb"
      />
      <circle cx="19" cy="22" r="3" fill="#fff" />
    </svg>
  )
}

/** The little bronze slimehead the esca reels in. */
function PreySvg() {
  return (
    <svg viewBox="0 0 44 26" width="40" height="24">
      <defs>
        <linearGradient id="tbab-prey" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5c4939" />
          <stop offset="1" stopColor="#2f251d" />
        </linearGradient>
      </defs>
      {/* forked tail with rays */}
      <path
        d="M30 13 C34 9 38 6.5 41.5 5.5 C40 9 39.5 11 39.5 13 C39.5 15 40 17 41.5 20.5 C38 19.5 34 17 30 13 Z"
        fill="#40332a"
      />
      <path d="M32 11 L39.5 7.5 M32 15 L39.5 18.5" stroke="#241c16" strokeWidth="0.7" opacity="0.8" />
      {/* deep round body */}
      <path
        d="M4 13 C7 6.5 14 3 21 3.5 C27 4 31.5 8 32.5 13 C31.5 18 27 22 21 22.5 C14 23 7 19.5 4 13 Z"
        fill="url(#tbab-prey)"
      />
      {/* spiny dorsal */}
      <path d="M12 4.5 L14 0.8 L16 4 L18.5 0.5 L20.5 3.8 L23 1.5 L24.5 4.5 Z" fill="#3a2d24" />
      {/* bronze flank sheen + pale belly */}
      <path d="M7 11 C13 8 21 7.5 28 10 C22 12 12 13 7 11 Z" fill="#7a614c" opacity="0.55" />
      <path d="M7 16 C13 19.5 21 20 28 17 C23 20.5 13 21 7 16 Z" fill="#8d7a66" opacity="0.5" />
      {/* fins */}
      <path d="M15 13 L20 17.5 L14 18.5 Z" fill="#3a2d24" opacity="0.9" />
      <path d="M13 20 L15.5 24.5 L18 20.5 Z" fill="#3a2d24" opacity="0.85" />
      <path d="M23 20 L25.5 24 L28 19 Z" fill="#3a2d24" opacity="0.85" />
      {/* gill plate, upturned mouth, ringed eye */}
      <path d="M12 7.5 C14.5 10 14.5 16 12 18.5" stroke="#2c211a" strokeWidth="1" fill="none" />
      <path d="M4.5 11.5 L8 12.5" stroke="#2c211a" strokeWidth="1" strokeLinecap="round" />
      <circle cx="9.5" cy="10.5" r="2.6" fill="#0d0f11" />
      <circle cx="9.5" cy="10.5" r="2.6" fill="none" stroke="#9aa5a6" strokeWidth="0.7" opacity="0.8" />
      <circle cx="8.6" cy="9.6" r="0.9" fill="#eef4f6" />
    </svg>
  )
}

/**
 * A deep-sea anglerfish wanders the dark at random, lamp pulsing. Every
 * 18 seconds a small fish is drawn to the light — and snapped up.
 */
function AnglerFish() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const state = useRef({ x: 0, y: 0, tx: 0, ty: 0, facing: -1, dwell: 0, hunting: false })
  const [prey, setPrey] = useState<{
    id: number
    sx: number
    sy: number
    lx: number
    ly: number
    mx: number
    my: number
  } | null>(null)
  const [biting, setBiting] = useState(false)

  useEffect(() => {
    const s = state.current
    const W = () => window.innerWidth
    const H = () => window.innerHeight
    const pick = () => {
      s.tx = W() * (0.06 + Math.random() * 0.6)
      s.ty = H() * (0.16 + Math.random() * 0.55)
    }
    s.x = W() * 0.35
    s.y = H() * 0.4
    pick()

    const write = () => {
      if (wrapRef.current) {
        wrapRef.current.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) scaleX(${
          s.facing === 1 ? -1 : 1
        })`
      }
    }
    if (prefersReducedMotion()) {
      write()
      return
    }

    let raf = 0
    let last = performance.now()
    const loop = (t: number) => {
      const dt = Math.min(64, t - last)
      last = t
      if (!document.hidden && !s.hunting) {
        const dx = s.tx - s.x
        const dy = s.ty - s.y
        const d = Math.hypot(dx, dy)
        if (d < 12) {
          s.dwell -= dt
          if (s.dwell <= 0) {
            pick()
            s.dwell = 1200 + Math.random() * 2600
          }
        } else {
          const sp = 44 * (dt / 1000)
          s.x += (dx / d) * sp
          s.y += (dy / d) * sp
          if (Math.abs(dx) > 26) s.facing = dx < 0 ? -1 : 1
        }
      }
      write()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    const hunt = window.setInterval(() => {
      if (document.hidden || s.hunting) return
      s.hunting = true
      const lampX = s.x + (s.facing === 1 ? ANGLER_W - LURE_X : LURE_X)
      const lampY = s.y + LURE_Y
      const mouthX = s.x + (s.facing === 1 ? ANGLER_W - MOUTH_X : MOUTH_X)
      const mouthY = s.y + MOUTH_Y
      const fromLeft = s.facing !== 1
      const sx = lampX + (fromLeft ? -1 : 1) * (230 + Math.random() * 120)
      const sy = lampY - 60 + Math.random() * 120
      setPrey({ id: Date.now(), sx, sy, lx: lampX, ly: lampY, mx: mouthX, my: mouthY })
      window.setTimeout(() => setBiting(true), 3300)
      window.setTimeout(() => setPrey(null), 3900)
      window.setTimeout(() => {
        setBiting(false)
        s.hunting = false
      }, 4400)
    }, 18000)

    return () => {
      cancelAnimationFrame(raf)
      clearInterval(hunt)
    }
  }, [])

  return (
    <>
      <div ref={wrapRef} className="tb-angler-wrap">
        <div className="tb-angler-bob">
          <AnglerSvg biting={biting} />
        </div>
      </div>
      {prey && <Prey key={prey.id} {...prey} doomed={biting} />}
      {biting && (
        <span
          className="tb-gulp"
          style={{ transform: `translate3d(${state.current.x + (state.current.facing === 1 ? ANGLER_W - MOUTH_X : MOUTH_X)}px, ${state.current.y + MOUTH_Y - 14}px, 0)` }}
        >
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
    </>
  )
}

function Prey({
  sx,
  sy,
  lx,
  ly,
  mx,
  my,
  doomed,
}: {
  sx: number
  sy: number
  lx: number
  ly: number
  mx: number
  my: number
  doomed: boolean
}) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const flip = lx > sx ? -1 : 1 // svg faces left; flip when swimming right
    el.style.transform = `translate3d(${sx}px, ${sy}px, 0) scaleX(${flip})`
    void el.getBoundingClientRect()
    el.style.transition = 'transform 3.2s cubic-bezier(0.45, 0.1, 0.55, 1)'
    // drift to the esca, hovering just above the waiting jaws
    el.style.transform = `translate3d(${lx - 12}px, ${ly + 30}px, 0) scaleX(${flip})`
  }, [sx, sy, lx, ly])
  useEffect(() => {
    const el = ref.current
    if (!el || !doomed) return
    // snatched: yanked into the gaping mouth, thrashing until the jaws shut
    const flip = lx > sx ? -1 : 1
    el.style.transition = 'transform 0.28s ease-in'
    el.style.transform = `translate3d(${mx - 18}px, ${my - 12}px, 0) scaleX(${flip})`
  }, [doomed, lx, sx, mx, my])
  return (
    <span ref={ref} className={`tb-prey${doomed ? ' doomed' : ''}`}>
      <PreySvg />
    </span>
  )
}
