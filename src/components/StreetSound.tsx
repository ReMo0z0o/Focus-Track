import { useEffect } from 'react'
import { ambienceEnabled, startAmbience, stopAmbience } from '@/lib/audio'

/** The sound of the street, for those who asked for it in Settings. */
export function StreetSound() {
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
