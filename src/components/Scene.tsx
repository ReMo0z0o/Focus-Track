import { useEffect, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { Dawn } from '@/components/Dawn'
import { Film } from '@/components/Film'
import { loadFg } from '@/fg'
import { FILMS } from '@/lib/films'

/** Themes that share the sun over the sea (Dawn). The others are filmed (lib/films) or drawn live. */
const SUN = ['amber', 'ember', 'forest', 'ocean', 'violet', 'aurora', 'eco']

/**
 * The full-page backdrop. The light rises with the running session
 * (`--niveau`, set by the session page) and goes cold while paused
 * (`data-etat`, set by the app shell).
 */
export function Scene() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [theme, setTheme] = useState<string | null>(null)
  const path = useRouterState({ select: (s) => s.location.pathname })
  const filmed = theme !== null && theme in FILMS
  const world = theme !== null && !filmed && !SUN.includes(theme)

  useEffect(() => {
    const page = path.split('/')[1] || 'home'
    document.documentElement.dataset.page = page
    delete document.documentElement.dataset.calme
    // The home page draws its own scenes.
    if (ref.current) ref.current.hidden = page === 'home'
  }, [path, world])

  // Glass refraction and highlights, whatever the theme.
  useEffect(() => void loadFg(), [])

  // The theme is set on <html> by applyTheme, outside React.
  useEffect(() => {
    const root = document.documentElement
    const read = () => setTheme(root.dataset.theme ?? 'amber')
    read()
    const watch = new MutationObserver(read)
    watch.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    if (!world) return
    const root = document.documentElement
    let stop: (() => void) | undefined
    let gone = false
    void loadFg().then(() => {
      if (gone || !ref.current) return
      stop = window.horizon(ref.current, () => {
        const css = getComputedStyle(root)
        const session = root.dataset.page === 'app'
        return {
          theme: root.dataset.theme ?? 'amber',
          accent: css.getPropertyValue('--accent'),
          fond: css.getPropertyValue('--bg'),
          pause: css.getPropertyValue('--pause'),
          niveau: parseFloat(css.getPropertyValue('--niveau')) || 0,
          marche: root.dataset.etat !== 'pause',
          force: session ? 1 : 0.55,
        }
      }).stop
    })
    return () => {
      gone = true
      stop?.()
    }
  }, [world])

  return (
    <>
      <Dawn className="est-fond" />
      {world && <canvas ref={ref} id="ciel" aria-hidden="true" />}
      {filmed && path !== '/' && <Film key={theme} theme={theme} />}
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
