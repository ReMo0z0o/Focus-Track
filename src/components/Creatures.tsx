import { Suspense, lazy, useEffect, useState } from 'react'

/** Worlds that still need the DOM on top of their drawn scene: creatures, vines, sound. */
const WITH_LAYERS = ['jungle', 'abyss', 'dragon', 'street']
const ThemeBackdrop = lazy(() => import('@/components/ThemeBackdrop').then((m) => ({ default: m.ThemeBackdrop })))

/** Loads that code only for the worlds that use it. */
export function Creatures() {
  const [needed, setNeeded] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    const read = () => setNeeded(WITH_LAYERS.includes(root.dataset.theme ?? ''))
    read()
    const watch = new MutationObserver(read)
    watch.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => watch.disconnect()
  }, [])
  return needed ? <Suspense fallback={null}><ThemeBackdrop /></Suspense> : null
}
