// The streak flame: a flickering flame with the number of days in a row. Grey until today counts.
import { t } from '../lib/i18n.js'

export default function Flame({ days = 0, lit = true, size = 28, label = true, className = '' }) {
  const on = lit && days > 0
  return <span className={'gg-flame' + (on ? ' on' : '') + (className ? ' ' + className : '')} aria-label={t('{0} days in a row', days)}>
    <svg viewBox="0 0 24 30" width={size * 0.8} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="ggfl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff3d00" /><stop offset=".55" stopColor="#ff7a1f" /><stop offset="1" stopColor="#ffd23f" /></linearGradient>
        <linearGradient id="ggfi" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ffd23f" /><stop offset="1" stopColor="#fff6c2" /></linearGradient>
      </defs>
      <path className="gg-flame-o" d="M12 1C13 7 20 10 20 18.5A8 8 0 0 1 4 18.5C4 14 7 12 8 8.5 9.5 11 10.5 12 11 13 12.5 9 11.5 5 12 1Z" fill={on ? 'url(#ggfl)' : 'currentColor'} />
      {on && <path className="gg-flame-i" d="M12 13c1 3 4.5 4.5 4.5 8a4.5 4.5 0 0 1-9 0c0-2.4 1.6-3.6 2.3-5.3.6 1.1 1.2 1.6 1.6 2.1.4-1.7.4-3.2.6-4.8Z" fill="url(#ggfi)" />}
    </svg>
    {label && <b>{days}</b>}
  </span>
}
