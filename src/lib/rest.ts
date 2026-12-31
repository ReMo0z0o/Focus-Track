import { useEffect } from 'react'

/**
 * Whether someone is looking at the timer. While they work in another window,
 * the scenes slow down so the computer is left to the work.
 */
export const isResting = () => typeof document !== 'undefined' && (document.hidden || !document.hasFocus())

/** Endless decorative animations stop with the window's focus, and go on from where they were. */
export function useRest() {
  useEffect(() => {
    let held: Animation[] = []
    let timer = 0
    const change = () => {
      // Clicking around makes focus blink: wait for it to settle
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        for (const a of held) if (a.playState === 'paused') a.play()
        held = []
        const resting = isResting()
        // The digits then change at once instead of rolling (see verre.css)
        document.documentElement.toggleAttribute('data-repos', resting)
        if (!resting) return
        for (const a of document.getAnimations()) {
          const effect = a.effect as KeyframeEffect | null
          if (a.playState !== 'running' || effect?.getTiming().iterations !== Infinity) continue
          if (effect.target?.closest('.modal,.spinner')) continue
          a.pause()
          held.push(a)
        }
      }, 150)
    }
    change()
    window.addEventListener('blur', change)
    window.addEventListener('focus', change)
    document.addEventListener('visibilitychange', change)
    return () => {
      clearTimeout(timer)
      document.documentElement.removeAttribute('data-repos')
      window.removeEventListener('blur', change)
      window.removeEventListener('focus', change)
      document.removeEventListener('visibilitychange', change)
    }
  }, [])
}
