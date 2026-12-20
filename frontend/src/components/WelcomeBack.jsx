// "Welcome back, Yusuf": a short animated greeting each time GearlyGym opens, over Home. It lets
// every tap through (pointer-events: none) and fades by itself, so it never stands in the way.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import Icon from './Icon.jsx'

let shown = false   // once per launch, not on every route change

export default function WelcomeBack() {
  const name = useStore(s => s.S.online?.name || s.user?.name || '')
  const onboarded = useStore(s => !!s.S.onboarded)
  const [on, setOn] = useState(() => !shown && onboarded && !!name)
  useEffect(() => {
    if (!on) return
    shown = true
    const tm = setTimeout(() => setOn(false), 1900)
    return () => clearTimeout(tm)
  }, [on])
  if (!on) return null
  return <div className="wb" role="status" aria-live="polite">
    <div className="wb-card">
      <div className="wb-ic"><Icon name="dumbbell" /></div>
      <div className="wb-hi">{t('Welcome back,')}</div>
      <div className="wb-name">{name}</div>
    </div>
  </div>
}
