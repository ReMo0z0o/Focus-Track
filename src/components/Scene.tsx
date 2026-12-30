import { useEffect, useRef } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { loadFg } from '@/fg'

/** Themes that share the sun over the sea, each in its own accent. */
const SUN = ['amber', 'ember', 'forest', 'ocean', 'violet', 'aurora']

/**
 * The full-page backdrop. The light rises with the running session
 * (`--niveau`, set by the session page) and goes cold while paused
 * (`data-etat`, set by the app shell).
 */
export function Scene() {
  const ref = useRef<HTMLCanvasElement>(null)
  const path = useRouterState({ select: (s) => s.location.pathname })

  useEffect(() => {
    const page = path.split('/')[1] || 'home'
    document.documentElement.dataset.page = page
    delete document.documentElement.dataset.calme
    // The home page draws its own scenes.
    if (ref.current) ref.current.hidden = page === 'home'
  }, [path])

  useEffect(() => {
    const root = document.documentElement
    let stop: (() => void) | undefined
    let gone = false
    void loadFg().then(() => {
      if (gone || !ref.current) return
      stop = window.horizon(ref.current, () => {
        const css = getComputedStyle(root)
        const theme = root.dataset.theme ?? 'amber'
        const session = root.dataset.page === 'app'
        const sun = SUN.includes(theme)
        const level = parseFloat(css.getPropertyValue('--niveau')) || 0
        return {
          theme,
          accent: css.getPropertyValue('--accent'),
          fond: css.getPropertyValue('--bg'),
          pause: css.getPropertyValue('--pause'),
          niveau: level * (session || !sun ? 1 : 0.3),
          marche: root.dataset.etat !== 'pause',
          h: session ? (innerWidth < 761 ? 0.42 : 0.3) : 0.12,
          force: session ? 1 : sun ? 0.9 : 0.55,
        }
      }).stop
    })
    return () => {
      gone = true
      stop?.()
    }
  }, [])

  return (
    <>
      <canvas ref={ref} id="ciel" aria-hidden="true" />
      {/* Enamel relief shared by every avatar (see avatars.tsx). */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="email" x="-12%" y="-12%" width="124%" height="130%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation=".95" result="b" />
          <feDiffuseLighting in="b" surfaceScale="1.9" diffuseConstant="1.30" lightingColor="#fffaf2" result="d">
            <feDistantLight azimuth="238" elevation="56" />
          </feDiffuseLighting>
          <feBlend in="SourceGraphic" in2="d" mode="multiply" result="m" />
          <feComposite in="m" in2="SourceAlpha" operator="in" result="o" />
          <feSpecularLighting in="b" surfaceScale="2.4" specularConstant=".62" specularExponent="24" lightingColor="#fff" result="s">
            <feDistantLight azimuth="238" elevation="44" />
          </feSpecularLighting>
          <feComposite in="s" in2="SourceAlpha" operator="in" result="sp" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="f" />
          <feOffset in="f" dy="1.3" result="g" />
          <feFlood floodColor="#000" floodOpacity=".5" />
          <feComposite in2="g" operator="in" result="n" />
          <feMerge>
            <feMergeNode in="n" />
            <feMergeNode in="o" />
            <feMergeNode in="sp" />
          </feMerge>
        </filter>
      </svg>
    </>
  )
}
