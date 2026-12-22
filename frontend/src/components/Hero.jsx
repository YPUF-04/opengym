// The "most like" hero, drawn here: an original figure in the spirit's colour that grows with
// you. Stage 1 is a slim rookie; by stage 2 the shoulders fill out, stage 3 adds a cape and a
// mask, and after a month (stage 4) the hero stands in a glowing aura. No one's character.
import { spiritStage } from '../lib/online.js'
import { t } from '../lib/i18n.js'

function shade(hex, f) {
  const n = parseInt(String(hex).slice(1), 16)
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f))))
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('')
}

export default function Hero({ color = '#c6f432', days = 0, size = 120, label }) {
  const { stage, key } = spiritStage(days)
  const dark = shade(color, 0.55), light = shade(color, 1.25)
  const w = [0, 18, 23, 27, 30][stage]          // half the shoulder width
  const arm = [0, 6, 8, 9.5, 11][stage]         // arm thickness
  const id = 'hg' + String(color).slice(1) + stage
  return <figure className={'gg-hero st' + stage} style={{ width: size }} aria-label={label || t(key)}>
    <svg viewBox="0 0 120 150" width={size} height={size * 1.25} role="img">
      <defs>
        <radialGradient id={id + 'a'} cx="50%" cy="55%" r="50%"><stop offset="0" stopColor={color} stopOpacity=".55" /><stop offset="1" stopColor={color} stopOpacity="0" /></radialGradient>
        <linearGradient id={id + 's'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={light} /><stop offset="1" stopColor={color} /></linearGradient>
      </defs>
      {stage >= 4 && <ellipse className="gg-hero-aura" cx="60" cy="78" rx="58" ry="70" fill={`url(#${id}a)`} />}
      {stage >= 3 && <path d={`M${60 - w} 50 Q60 44 ${60 + w} 50 L${60 + w + 12} 138 Q60 128 ${60 - w - 12} 138 Z`} fill={dark} />}
      {/* legs */}
      <path d={`M${60 - 12} 96 L${60 - 15} 138 L${60 - 4} 138 L60 102 L64 138 L${60 + 15} 138 L${60 + 12} 96 Z`} fill={dark} />
      <rect x={60 - 17} y="134" width="13" height="7" rx="3" fill="#111" /><rect x={60 + 4} y="134" width="13" height="7" rx="3" fill="#111" />
      {/* arms, fists on the hips */}
      <path d={`M${60 - w} 52 Q${60 - w - arm - 6} 70 ${60 - w + 2} 92`} stroke={color} strokeWidth={arm} strokeLinecap="round" fill="none" />
      <path d={`M${60 + w} 52 Q${60 + w + arm + 6} 70 ${60 + w - 2} 92`} stroke={color} strokeWidth={arm} strokeLinecap="round" fill="none" />
      <circle cx={60 - w + 2} cy="92" r={arm * 0.62} fill="#f1c9a5" /><circle cx={60 + w - 2} cy="92" r={arm * 0.62} fill="#f1c9a5" />
      {/* body */}
      <path d={`M${60 - w} 50 Q60 44 ${60 + w} 50 L${60 + 12} 98 L${60 - 12} 98 Z`} fill={`url(#${id}s)`} />
      <rect x="47" y="88" width="26" height="6" rx="2" fill="#111" opacity=".85" />
      <circle cx="60" cy="66" r={stage >= 2 ? 8 : 6} fill="#111" opacity=".85" />
      <path d="M60 60.5l1.7 3.6 3.9.4-2.9 2.6.8 3.9L60 69l-3.5 2 .8-3.9-2.9-2.6 3.9-.4z" fill={light} />
      {/* head */}
      <circle cx="60" cy="32" r="13" fill="#f1c9a5" />
      <path d="M47 30 Q48 17 60 17 Q72 17 73 30 Q66 24 60 25 Q54 24 47 30z" fill="#222" />
      {stage >= 3 && <path d="M47.5 31 Q60 26 72.5 31 L72 36 Q66 33 60 35 Q54 33 48 36z" fill={dark} />}
      <circle cx="55" cy="33" r="1.4" fill={stage >= 3 ? '#fff' : '#222'} /><circle cx="65" cy="33" r="1.4" fill={stage >= 3 ? '#fff' : '#222'} />
      <path d="M56 39 Q60 41.5 64 39" stroke="#7a4b32" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      {stage >= 4 && <g fill={light}><path d="M40 14l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" /><path d="M82 10l1.5 3.5 3.5.5-2.7 2.3.8 3.7L82 18l-3.1 2 .8-3.7L77 14l3.5-.5z" /></g>}
    </svg>
    <figcaption className="gg-roman">{t(key)}</figcaption>
  </figure>
}
