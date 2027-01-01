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
    {
      title: 'How much I really worked',
      text: 'Look at my FocusGuard sessions in SupCourses. How much did I really work this week, day by day and course by course, without the pauses? Compare it with last week and with what I had planned.',
    },
    {
      title: 'How well I can focus',
      text: 'From my FocusGuard data in SupCourses, tell me how well I can focus: how long I hold before a pause, at what time of day I focus best, and whether I am getting better from week to week.',
    },
    {
      title: 'What holds me back',
      text: 'Analyse how I work with my FocusGuard data in SupCourses. What works well, what makes me lose time, and which two changes would help me most? Be honest and use my real numbers.',
    },
    {
      title: 'Coach me over time',
      text: 'Become my focus coach. Start from my FocusGuard data in SupCourses, ask me what I want to improve, and set one realistic goal for this week with me. Then follow up every evening: how much I really worked, how I focused, and what to adjust tomorrow.',
    },
  ],
  fr: [
    {
      title: "Ce que j'ai vraiment travaillé",
      text: "Regarde mes séances FocusGuard dans SupCourses. Combien de temps j'ai vraiment travaillé cette semaine, jour par jour et cours par cours, sans compter les pauses\u00a0? Compare avec la semaine dernière et avec ce que j'avais prévu.",
    },
    {
      title: 'Ma capacité de concentration',
      text: "À partir de mes données FocusGuard dans SupCourses, dis-moi quelle est ma capacité de concentration\u00a0: combien de temps je tiens avant une pause, à quel moment de la journée je me concentre le mieux, et si je progresse d'une semaine à l'autre.",
    },
    {
      title: 'Ce qui me freine',
      text: "Analyse ma façon de travailler avec mes données FocusGuard dans SupCourses. Qu'est-ce qui marche bien, qu'est-ce qui me fait perdre du temps, et quels sont les deux changements qui m'aideraient le plus\u00a0? Sois honnête et appuie-toi sur mes vrais chiffres.",
    },
    {
      title: 'Me coacher dans la durée',
      text: "Deviens mon coach de concentration. Pars de mes données FocusGuard dans SupCourses, demande-moi ce que je veux améliorer, et fixe avec moi un objectif réaliste pour cette semaine. Ensuite, fais le point chaque soir\u00a0: ce que j'ai vraiment travaillé, comment je me suis concentré, et quoi ajuster demain.",
    },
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
      await navigator.clipboard.writeText(ASKS[language][i]!.text)
    } catch {
      toast('Your browser blocked the copy. Select the text instead.', 'error')
      return
    }
    clearTimeout(timer.current)
    setCopied(i)
    timer.current = window.setTimeout(() => setCopied(null), COPIED_MS)
  }

  return (
    <section className="card demandes" aria-label="Get coached on your focus">
      <header>
        <span className="muse"><img src="/fg/muse.webp" alt="Muse AI" width={34} height={23} /></span>
        <div>
          <h2 className="card-title">Get coached on your focus</h2>
          <p>Muse AI can read your sessions through SupCourses, tell you how you really work and help you improve. Copy a request and paste it there.</p>
        </div>
        <div className="seg-control" role="group" aria-label="Language of the requests">
          {(['en', 'fr'] as const).map((l) => (
            <button key={l} type="button" lang={l} aria-pressed={language === l} className={language === l ? 'active' : ''} onClick={() => { setLanguage(l); setCopied(null) }}>
              {l === 'en' ? 'English' : 'Français'}
            </button>
          ))}
        </div>
      </header>
      <div className="phrases" lang={language}>
        {ASKS[language].map((ask, i) => (
          <button key={ask.title} type="button" onClick={() => void copy(i)}>
            <b>{ask.title}</b>
            <span>{ask.text}</span>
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
