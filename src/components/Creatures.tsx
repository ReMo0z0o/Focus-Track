import { Suspense, lazy, useEffect, useState } from 'react'

/** Worlds that need more than their picture: the creatures of the abyss, the sound of the street. */
const WITH_LAYERS = ['abyss', 'street']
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
