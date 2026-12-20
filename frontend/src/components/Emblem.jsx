// GearlyGym's badges, drawn here (no pictures of anyone's characters): a rank emblem with its
// level in Roman numerals, an emblem for the "most like" spirit, and the admin's own badge.
import { rankOf, roman, spiritStage } from '../lib/online.js'
import { safePhoto } from '../lib/photo.js'
import { t } from '../lib/i18n.js'
import Icon from './Icon.jsx'

// A six-sided shield in the given colour, with an icon in the middle.
export function Emblem({ color = '#c6f432', icon = 'star', size = 56, label, glow, stage = 1 }) {
  const id = 'em' + String(color).replace(/[^a-z0-9]/gi, '') + size
  return <span className={'gg-em' + (glow ? ' glow' : '')} style={{ '--em': color, width: size, height: size }} aria-label={label} role={label ? 'img' : undefined}>
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="1" />
          <stop offset="1" stopColor={color} stopOpacity=".55" />
        </linearGradient>
      </defs>
      {stage >= 4 && <path d="M32 0 40 8 52 4 54 16 64 22 58 32 64 42 54 48 52 60 40 56 32 64 24 56 12 60 10 48 0 42 6 32 0 22 10 16 12 4 24 8z" fill={color} opacity=".35" />}
      <path d="M32 3 57 17v30L32 61 7 47V17z" fill={'url(#' + id + ')'} />
      {stage >= 2 && <path d="M32 6.5 54 19v26L32 57.5 10 45V19z" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.4" />}
      {stage >= 3 && <g fill="#fff" opacity=".9"><circle cx="32" cy="12" r="2.2" /><circle cx="14" cy="22" r="1.6" /><circle cx="50" cy="22" r="1.6" /></g>}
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

/** The spirit's emblem, grown to its stage, with the stage written under it. */
export function SpiritEmblem({ sp, days, size = 64 }) {
  const st = spiritStage(days)
  return <span className="gg-spirit-em">
    <Emblem color={sp.color} icon={sp.icon} size={size} label={t(sp.name)} glow={st.stage >= 3} stage={st.stage} />
    <span className="gg-roman">{t(st.key)}</span>
  </span>
}
