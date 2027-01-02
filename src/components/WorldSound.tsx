import { Suspense, lazy, useEffect, useState } from 'react'

const StreetSound = lazy(() => import('@/components/StreetSound').then((m) => ({ default: m.StreetSound })))

/** What a world adds to its picture. Only Street Art has something: its sound. */
export function WorldSound() {
  const [needed, setNeeded] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    const read = () => setNeeded(root.dataset.theme === 'street')
    read()
    const watch = new MutationObserver(read)
    watch.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => watch.disconnect()
  }, [])
  return needed ? <Suspense fallback={null}><StreetSound /></Suspense> : null
}
