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
    grades: { poser: (canvas: HTMLCanvasElement, level: number) => () => void }
  }
}

let loading: Promise<void> | undefined

export function loadFg(): Promise<void> {
  loading ??= Promise.all([import('./scene.js'), import('./embleme.js')]).then(() => undefined)
  return loading
}
