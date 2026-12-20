// GearlyGym's badges, drawn here (no pictures of anyone's characters): a rank emblem with its
// level in Roman numerals, an emblem for the "most like" spirit, and the admin's own badge.
import { rankOf, roman } from '../lib/online.js'
import { safePhoto } from '../lib/photo.js'
import { t } from '../lib/i18n.js'
import Icon from './Icon.jsx'

// A six-sided shield in the given colour, with an icon in the middle.
export function Emblem({ color = '#c6f432', icon = 'star', size = 56, label, glow }) {
  const id = 'em' + String(color).replace(/[^a-z0-9]/gi, '') + size
  return <span className={'gg-em' + (glow ? ' glow' : '')} style={{ '--em': color, width: size, height: size }} aria-label={label} role={label ? 'img' : undefined}>
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="1" />
          <stop offset="1" stopColor={color} stopOpacity=".55" />
        </linearGradient>
      </defs>
      <path d="M32 3 57 17v30L32 61 7 47V17z" fill={'url(#' + id + ')'} />
      <path d="M32 9 52 20.5v23L32 55 12 43.5v-23z" fill="rgba(0,0,0,.28)" />
    </svg>
    <span className="gg-em-ic"><Icon name={icon} /></span>
  </span>
}

/** The rank: its emblem and "Gold · IV". */
export function RankEmblem({ xp, size = 56, showName = true }) {
  const r = rankOf(xp)
  const icon = r.level >= 7 ? 'crown' : r.level >= 4 ? 'medal' : 'shield'
  return <span className="gg-rank-em">
    <Emblem color={r.color} icon={icon} size={size} label={t(r.key) + ' ' + roman(r.level)} glow={r.level >= 5} />
    {showName && <span className="gg-rank-em-t"><b>{t(r.key)}</b><span className="gg-roman">{t('Level')} {roman(r.level)}</span></span>}
  </span>
}

/** The admin's badge: only the admin has it. */
export function AdminBadge({ small }) {
  return <span className={'gg-admin' + (small ? ' sm' : '')} title={t('Admin')}><Icon name="crown" />{!small && t('Admin')}</span>
}

/** A round photo, or the first letter when there is none (or it is still waiting for approval). */
export function Avatar({ name, photo, size = 64 }) {
  const src = safePhoto(photo)
  return <span className="gg-av" style={{ width: size, height: size, fontSize: size * 0.42 }}>
    {src ? <img src={src} alt="" /> : String(name || '?').slice(0, 1).toLocaleUpperCase('tr')}
  </span>
}
