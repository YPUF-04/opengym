// The house coach's card: a round, cheerful coach with a whistle and a speech bubble. A tap
// shows his next tip for today.
import { useState } from 'react'
import { t } from '../lib/i18n.js'
import { obezTips } from '../lib/obez.js'
import { tappable } from '../lib/use-sheet-keyboard.js'
import { fmtNum } from '../lib/format.js'

export function ObezFace({ size = 64 }) {
  return <svg className="obez-face" viewBox="0 0 80 80" width={size} height={size} aria-hidden="true">
    <circle cx="40" cy="44" r="30" fill="#ffd2a8" />
    <ellipse cx="40" cy="70" rx="26" ry="12" fill="#ff5a1f" />
    <path d="M14 30 Q40 6 66 30 L66 26 Q40 0 14 26z" fill="#c6f432" />
    <rect x="12" y="27" width="56" height="6" rx="3" fill="#111" />
    <path d="M44 31 L62 34 L44 35z" fill="#c6f432" />
    <circle cx="23" cy="48" r="5" fill="#ff9e80" opacity=".6" /><circle cx="57" cy="48" r="5" fill="#ff9e80" opacity=".6" />
    <circle cx="31" cy="42" r="2.6" fill="#111" /><circle cx="49" cy="42" r="2.6" fill="#111" />
    <path d="M31 53 Q40 61 49 53" stroke="#7a3b1f" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <path d="M40 58 L40 66" stroke="#111" strokeWidth="1.4" />
    <rect x="35" y="65" width="10" height="5" rx="2" fill="#c0c0c0" />
  </svg>
}

export default function ObezHoca(props) {
  const tips = obezTips(props)
  const [i, setI] = useState(() => (props.seed || 0) % 3)
  const [key, ...args] = tips[i % tips.length]
  return <div className="card obez" {...tappable(() => setI(n => n + 1))} aria-label={t('Coach Obez')}>
    <ObezFace />
    <div className="obez-b">
      <div className="obez-n">{t('Coach Obez')} <span>{t('tap for the next tip')}</span></div>
      <p key={i}>{t(key, ...args.map(a => typeof a === 'number' ? fmtNum(a) : a))}</p>
    </div>
  </div>
}
