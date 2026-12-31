import { useEffect, useRef, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { finishLink } from '@/lib/supcourses'

export const Route = createFileRoute('/supcourses')({
  head: () => ({ meta: [{ name: 'robots', content: 'noindex' }] }),
  component: BackFromSupCourses,
})

/** SupCourses sends the popup back here. It closes itself when all is well. */
function BackFromSupCourses() {
  const [result, setResult] = useState<'linked' | 'refused' | 'failed' | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const search = window.location.search
    // The code works once: a reload must not try it again
    window.history.replaceState(null, '', window.location.pathname)
    void finishLink(search).then((r) => {
      setResult(r)
      if (r === 'failed') return
      window.close()
      // Not a popup after all: go back to the timer
      if (r === 'linked') window.setTimeout(() => window.location.replace('/app'), 400)
    })
  }, [])

  return (
    <div className="auth-wrap">
      <div className="card auth-card" style={{ textAlign: 'center' }}>
        <h1 style={{ marginBottom: '0.8rem' }}>
          {result === 'linked' ? 'SupCourses is connected' : result === 'refused' ? 'Not connected' : result === 'failed' ? 'That did not work' : 'Connecting…'}
        </h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.4rem' }}>
          {result === 'failed'
            ? 'SupCourses did not confirm the connection. Close this window and connect again from the timer.'
            : result === 'refused'
              ? 'You said no, nothing was shared. You can close this window.'
              : 'You can close this window and go back to your timer.'}
        </p>
        <Link to="/app" className="btn btn-primary">Back to the timer</Link>
      </div>
    </div>
  )
}
