import { useEffect, useState } from 'react'

/**
 * Living backdrops, glass refraction and grade emblems. Browser only, so it is
 * loaded on demand from effects and never reaches the server bundle.
 */
export interface SceneState {
  theme: string
  accent: string
  fond: string
  pause: string
  /** 0..1, how high the light stands: 1 after two hours of focus in the session. */
  niveau: number
  /** false while paused: the scene goes cold. */
  marche: boolean
  h?: number
  x?: number
  force?: number
}

type Stop = { stop: () => void }

declare global {
  interface Window {
    horizon: (canvas: HTMLCanvasElement, read: () => SceneState) => Stop
    embleme: (
      canvas: HTMLCanvasElement,
      read: () => { niveau: number; rx: number; ry: number; verrou?: boolean; anim?: number; recul?: number },
      options?: { aa?: number; serie?: number },
    ) => Stop | null
    grades: {
      poser: (canvas: HTMLCanvasElement, level: number) => () => void
      /** Whether this browser can draw the emblems in 3D. */
      marche: () => Promise<boolean>
    }
  }
}

let loading: Promise<void> | undefined

/** One file refused while the page loads should not leave it without light or grades. */
const RETRY_AFTER_MS = [1000, 4000, 12000]

async function fetchFg(attempt = 0): Promise<void> {
  try {
    await Promise.all([import('./scene.js'), import('./embleme.js')])
  } catch (error) {
    const wait = RETRY_AFTER_MS[attempt]
    if (wait === undefined) {
      console.error('Backdrop and emblems could not be loaded:', error)
      return new Promise(() => {}) // the still pictures stay
    }
    await new Promise((resolve) => setTimeout(resolve, wait))
    return fetchFg(attempt + 1)
  }
}

export function loadFg(): Promise<void> {
  loading ??= fetchFg()
  return loading
}

/** `undefined` until known. When false, use the pre-drawn emblems (`grade-N-anime`, `grade-N-tour`). */
export function useEmblem3D(): boolean | undefined {
  const [works, setWorks] = useState<boolean>()
  useEffect(() => {
    let gone = false
    void loadFg()
      .then(() => window.grades.marche())
      .then((ok) => !gone && setWorks(ok))
    return () => {
      gone = true
    }
  }, [])
  return works
}
