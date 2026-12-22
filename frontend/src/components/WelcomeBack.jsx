// The hello on a black screen (white in the light theme), one thing at a time: "Welcome back"
// comes in and slowly fades away, then your name writes itself in its place, and a moment later
// Home opens out of a circle growing from the middle. A brand-new account says "Welcome" instead.
// A tap skips it. Once per launch, and again right after the setup or a sign-in.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'

let shown = false   // once per launch, not on every route change
let kind = 'back'
/** Shows the hello again on the next Home: 'new' after the setup, 'back' after a sign-in. */
export function helloNext(k = 'back') { shown = false; kind = k }

export const TIMES = { NAME: 2350, HOLD: 3900, OPEN: 800 }

export default function WelcomeBack() {
  const name = useStore(s => s.S.online?.name || s.user?.name || '')
  const onboarded = useStore(s => !!s.S.onboarded)
  const [phase, setPhase] = useState(() => (!shown && onboarded && name ? 'hi' : 'off'))
  useEffect(() => {
    if (phase === 'off') return
    shown = true
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const hold = reduce ? 1200 : TIMES.HOLD
    const a = setTimeout(() => setPhase('open'), hold)
    const b = setTimeout(() => { setPhase('off'); kind = 'back' }, hold + TIMES.OPEN)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [phase === 'off']) // eslint-disable-line react-hooks/exhaustive-deps
  if (phase === 'off') return null
  const hi = kind === 'new' ? t('Welcome') : t('Welcome back')
  return <div className={'wb ' + phase} role="status" aria-live="polite" aria-label={hi + ', ' + name} onClick={() => setPhase('open')}>
    <div className="wb-hole" aria-hidden="true" />
    <div className="wb-card" aria-hidden="true">
      <div className="wb-hi">{hi}</div>
      <div className="wb-name">
        {[...name].map((ch, i) => <span key={i} style={{ animationDelay: (TIMES.NAME / 1000 + i * 0.07) + 's' }}>{ch === ' ' ? '\u00a0' : ch}</span>)}
      </div>
    </div>
  </div>
}
