import { useEffect, useRef, useState } from 'react'
import { SITE } from '@/lib/supcourses'
import { useWork } from '@/lib/work-context'
import { useToast } from '@/components/Toaster'

/**
 * What to ask the study coach once it can read how someone works. The app
 * speaks English, but people talk to their coach in their own language.
 * The Muse symbol belongs to Meta and follows its brand rules.
 */
const ASKS = {
  en: [
    'Read my concentration with get_focus in SupCourses. How long do I hold without a pause, when do I work best, and what is the one thing to try this week?',
    'Compare what I planned this week with what I really did, using get_schedule and get_focus. Then suggest sessions of a length I can hold, and ask me before you change anything.',
    'Follow my day. At noon, at 6 pm and at 10 pm, read get_focus and get_schedule, tell me where I stand in two sentences and what to do next.',
  ],
  fr: [
    "Lis ma concentration avec get_focus dans SupCourses. Combien de temps je tiens sans pause, à quel moment je travaille le mieux, et quelle est la seule chose à essayer cette semaine ?",
    "Compare ce que j'avais prévu cette semaine et ce que j'ai vraiment fait, avec get_schedule et get_focus. Propose-moi ensuite des séances d'une durée que je peux tenir, et demande-moi avant de changer quoi que ce soit.",
    "Suis ma journée. À 12 h, 18 h et 22 h, lis get_focus et get_schedule, dis-moi où j'en suis en deux phrases et quoi faire ensuite.",
  ],
}
type Language = keyof typeof ASKS

const HIDDEN = 'focusguard.coach-prompts.hidden'
const COPIED_MS = 2000

/** Shown once SupCourses is connected and sessions are shared. `onStats` can be put away for good. */
export function CoachPrompts({ onStats = false }: { onStats?: boolean }) {
  const { linked, habits } = useWork()
  const toast = useToast().toast
  const [language, setLanguage] = useState<Language>('en')
  const [copied, setCopied] = useState<number | null>(null)
  const [hidden, setHidden] = useState(onStats)
  const timer = useRef(0)

  useEffect(() => {
    if (navigator.language.toLowerCase().startsWith('fr')) setLanguage('fr')
    setHidden(onStats && localStorage.getItem(HIDDEN) === '1')
    return () => clearTimeout(timer.current)
  }, [onStats])

  if (!linked || !habits || hidden) return null

  const copy = async (i: number) => {
    try {
      await navigator.clipboard.writeText(ASKS[language][i]!)
    } catch {
      toast('Your browser blocked the copy. Select the sentence instead.', 'error')
      return
    }
    clearTimeout(timer.current)
    setCopied(i)
    timer.current = window.setTimeout(() => setCopied(null), COPIED_MS)
  }

  return (
    <section className="card demandes" aria-label="Ask your coach">
      <header>
        <span className="muse"><img src="/fg/muse.webp" alt="Muse AI" width={34} height={23} /></span>
        <div>
          <h2 className="card-title">Ask your coach</h2>
          <p>Through SupCourses, it can read how you work. Copy a sentence and paste it in Muse AI.</p>
        </div>
        <div className="seg-control" role="group" aria-label="Language of the sentences">
          {(['en', 'fr'] as const).map((l) => (
            <button key={l} type="button" lang={l} aria-pressed={language === l} className={language === l ? 'active' : ''} onClick={() => { setLanguage(l); setCopied(null) }}>
              {l === 'en' ? 'English' : 'Français'}
            </button>
          ))}
        </div>
      </header>
      <div className="phrases" lang={language}>
        {ASKS[language].map((ask, i) => (
          <button key={ask} type="button" onClick={() => void copy(i)}>
            <span>{ask}</span>
            <em lang="en" aria-live="polite">{copied === i ? <><Tick />Copied</> : <><Sheets />Copy</>}</em>
          </button>
        ))}
      </div>
      <footer>
        <p>
          Muse is not connected to SupCourses yet? <a href={`${SITE}/coach`} target="_blank" rel="noopener">Connect it first</a>. Muse AI is a Meta service, independent from FocusGuard, for people over 18.
        </p>
        {onStats && (
          <button type="button" className="lien" onClick={() => { localStorage.setItem(HIDDEN, '1'); setHidden(true) }}>Hide, it stays in Settings</button>
        )}
      </footer>
    </section>
  )
}

const Sheets = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" /></svg>
)
const Tick = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
)
