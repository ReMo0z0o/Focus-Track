import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '@/routes/__root'

/**
 * On the home page: how FocusGuard, SupCourses and Muse AI fit together, with
 * four things to ask. The answers are examples, and say so.
 * The Muse symbol belongs to Meta and follows its brand rules.
 */
const ASKS = [
  {
    title: 'How much I really worked',
    question: 'How much did I really work this week?',
    answer: '11 h 40 of focus over five days. You were at your desk for 13 h 05, the difference is pauses. Statistics took 5 h, Microeconomics 4 h 10, and the rest had no course picked.',
  },
  {
    title: 'How well I focus',
    question: 'How long can I actually concentrate?',
    answer: 'About 35 minutes before your first pause. Mornings are your best, with 48 minutes on average, against 22 after 6 pm. Keep the hard chapters for before noon.',
  },
  {
    title: 'What holds me back',
    question: 'What is making me lose time?',
    answer: 'Two things. You plan to start at 9:00 and usually start at 9:40. And your evenings are cut into very short pieces. Try one fixed start time, and stop at 8 pm for a week.',
  },
  {
    title: 'Coach me over time',
    question: 'Coach me this week and follow up.',
    answer: 'Goal agreed: three blocks of 45 minutes before noon. Today you did two of them, 42 and 47 minutes. Ask me tomorrow evening and we compare again.',
  },
]

export function LandingCoach() {
  const { user } = useAuth()
  const [shown, setShown] = useState(0)
  const ask = ASKS[shown]!

  return (
    <section className="lp-w lp-sec lp-coach" id="coach">
      <div className="lp-cg">
        <div>
          <h2>Get coached on your focus</h2>
          <p className="lp-in">Connect FocusGuard to SupCourses, your study planner, then let Muse AI read how you really work. It is optional, the timer works fine on its own.</p>

          <ul className="lp-lien" aria-label="How the three fit together">
            <li>
              <span className="lp-jeton lp-j-fg">
                <svg viewBox="0 0 64 64" aria-hidden="true">
                  <path d="M51 13H25a10 10 0 0 0-10 10v29M15 33h20" fill="none" stroke="#f5f7fb" strokeWidth="10.5" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="50.5" cy="33" r="5.5" fill="#f6ac3d" />
                </svg>
              </span>
              <b>FocusGuard</b>
              <small>measures your focus</small>
            </li>
            <li>
              <span className="lp-jeton lp-j-sc"><Thread /></span>
              <b>SupCourses</b>
              <small>holds your courses and plan</small>
            </li>
            <li>
              <span className="lp-jeton lp-j-muse"><img src="/fg/muse.webp" alt="" /></span>
              <b>Muse AI</b>
              <small>coaches you</small>
            </li>
          </ul>

          <ol className="lp-etapes">
            <li>In FocusGuard settings, connect SupCourses.</li>
            <li>Turn on sharing with your coach. Turn it off any time.</li>
            <li>In SupCourses, connect Muse AI.</li>
          </ol>

          <div className="lp-cb">
            {user ? (
              <Link to="/settings" className="lp-btn lp-p">Connect SupCourses</Link>
            ) : (
              <Link to="/login" search={{ mode: 'signup' }} className="lp-btn lp-p">Create an account</Link>
            )}
            <a className="lp-btn lp-s" href="https://www.supcourses.com" target="_blank" rel="noopener">Discover SupCourses</a>
          </div>
        </div>

        <div className="lp-ch">
          <header>
            <span className="lp-jeton lp-j-muse"><img src="/fg/muse.webp" alt="" /></span>
            <b>Muse AI</b>
            <small>Example conversation</small>
          </header>
          <div className="lp-fil" aria-live="polite">
            <p className="lp-q" key={`q${shown}`}>{ask.question}</p>
            <p className="lp-r" key={`r${shown}`}>{ask.answer}</p>
          </div>
          <div className="lp-demandes" role="group" aria-label="What you can ask">
            {ASKS.map((a, i) => (
              <button key={a.title} type="button" aria-pressed={i === shown} onClick={() => setShown(i)}>{a.title}</button>
            ))}
          </div>
        </div>
      </div>
      <p className="lp-mention">Muse AI is a Meta service, independent from FocusGuard and SupCourses, for people over 18. Nothing is shared with it unless you turn it on.</p>
    </section>
  )
}

/** SupCourses' sign, "the thread". */
const Thread = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M52 13H23.5a9.5 9.5 0 0 0 0 19h17a9.5 9.5 0 0 1 0 19H25" fill="none" stroke="#1d3fc9" strokeWidth="10.5" strokeLinecap="round" />
    <circle cx="12" cy="51" r="5.5" fill="#a77fdc" />
  </svg>
)
