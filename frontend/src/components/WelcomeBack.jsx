// "Welcome back, Yusuf": each time GearlyGym opens, a black screen (white in the light theme)
// says "Welcome back" alone, your name comes in two seconds later, and a second after that Home opens out of a circle
// growing from the middle. A tap skips it. Once per launch, never on a route change.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'

let shown = false   // once per launch, not on every route change

const NAME = 2000   // "Welcome back" alone, then the name
const HOLD = 3000   // a second of the name, then the circle opens
const OPEN = 800

export default function WelcomeBack() {
  const name = useStore(s => s.S.online?.name || s.user?.name || '')
  const onboarded = useStore(s => !!s.S.onboarded)
  const [phase, setPhase] = useState(() => (!shown && onboarded && name ? 'hi' : 'off'))
  useEffect(() => {
    if (phase === 'off') return
    shown = true
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const a = setTimeout(() => setPhase('open'), reduce ? 900 : HOLD)
    const b = setTimeout(() => setPhase('off'), (reduce ? 900 : HOLD) + OPEN)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [phase === 'off']) // eslint-disable-line react-hooks/exhaustive-deps
  if (phase === 'off') return null
  return <div className={'wb ' + phase} role="status" aria-live="polite" onClick={() => setPhase('open')}>
    <div className="wb-hole" aria-hidden="true" />
    <div className="wb-card">
      <div className="wb-hi">{t('Welcome back,')}</div>
      <div className="wb-name" aria-label={name}>
        {[...name].map((ch, i) => <span key={i} style={{ animationDelay: (NAME / 1000 + i * 0.05) + 's' }}>{ch === ' ' ? '\u00a0' : ch}</span>)}
      </div>
    </div>
  </div>
}
