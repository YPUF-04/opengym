// The one-tap food row: your own saved foods, then what you eat most, then common ones.
// A tap logs it for today straight away (with Undo in the toast); "+ New" opens the full list,
// where a food with your own values can be saved to this row.
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { fmtNum, uid } from '../lib/format.js'
import { FOODS, withDay } from '../lib/daily.js'
import { quickFoods } from '../lib/today.js'
import { foodSheet } from '../views/Daily.jsx'
import Icon from './Icon.jsx'

const update = (...a) => useStore.getState().update(...a)

/** Logs `f` on `iso` now; the toast can take it back. */
export function logFood(iso, f) {
  const id = uid()
  update(s => { s.daily = withDay(s.daily, iso, d => { d.food = [...(Array.isArray(d.food) ? d.food : []), { id, name: f.name, kcal: f.kcal || 0, protein: f.protein || 0 }] }) })
  if (navigator.vibrate) try { navigator.vibrate(15) } catch { /* not on iPhone */ }
  useUI.getState().toast(t('Added: {0} · {1} kcal', f.name, fmtNum(f.kcal || 0)), {
    action: t('Undo'),
    onAction: () => update(s => { s.daily = withDay(s.daily, iso, d => { d.food = (d.food || []).filter(x => x.id !== id) }) }),
  })
}

export default function QuickFoods({ iso, n = 8 }) {
  const S = useStore(s => s.S)
  const list = quickFoods(S, iso, { n, foods: FOODS, label: t })
  return <div className="qf" role="list" aria-label={t('Tap to log')}>
    {list.map(f => <button key={f.name} role="listitem" className={'qf-chip' + (f.fav ? ' fav' : '')} onClick={() => logFood(iso, f)}
      aria-label={t('Log {0}', f.name)}>
      <span className="qf-plus"><Icon name="plus" /></span>
      <span className="qf-n">{f.fav && <Icon name="starFill" className="qf-star" />}{f.name}</span>
      <span className="qf-k">{fmtNum(f.kcal)} kcal</span>
    </button>)}
    <button className="qf-chip new" onClick={() => foodSheet(iso)}>
      <span className="qf-plus"><Icon name="magnifier" /></span>
      <span className="qf-n">{t('More foods')}</span>
      <span className="qf-k">{t('or your own')}</span>
    </button>
  </div>
}
