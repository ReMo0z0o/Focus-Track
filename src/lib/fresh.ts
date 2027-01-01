import { useEffect, useRef } from 'react'
import { getBuild } from '@/lib/sessions.functions'

declare global {
  /** Set by vite.config.ts. */
  const __BUILD__: string
}

const CHECK_MS = 15 * 60_000

/**
 * A tab can stay open for weeks and miss every fix. When someone comes back to
 * it and a newer version is online, it reloads, but never during a session.
 */
export function useFreshBuild(running: boolean) {
  const busy = useRef(running)
  busy.current = running
  useEffect(() => {
    let last = Date.now()
    const look = async () => {
      if (document.hidden || busy.current || Date.now() - last < CHECK_MS) return
      last = Date.now()
      const online = await getBuild().catch(() => __BUILD__)
      const typing = document.activeElement?.matches('input,textarea,select')
      if (online !== __BUILD__ && !busy.current && !typing) location.reload()
    }
    document.addEventListener('visibilitychange', look)
    window.addEventListener('focus', look)
    return () => {
      document.removeEventListener('visibilitychange', look)
      window.removeEventListener('focus', look)
    }
  }, [])
}
