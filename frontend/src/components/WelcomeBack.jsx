// "Welcome back, Yusuf": each time GearlyGym opens, a black screen (white in the light theme)
// greets you by name, letter by letter, with your @username under it, and after about three seconds Home opens out of a circle
// growing from the middle. A tap skips it. Once per launch, never on a route change.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'

let shown = false   // once per launch, not on every route change

const HOLD = 2600   // the greeting, then the circle opens
const OPEN = 800

export default function WelcomeBack() {
  const name = useStore(s => s.S.online?.name || s.user?.name || '')
  const username = useStore(s => s.S.online?.username || '')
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
        {[...name].map((ch, i) => <span key={i} style={{ animationDelay: (0.35 + i * 0.07) + 's' }}>{ch === ' ' ? '\u00a0' : ch}</span>)}
      </div>
      {username && <div className="wb-user">@{username}</div>}
      <div className="wb-line" />
    </div>
  </div>
}
