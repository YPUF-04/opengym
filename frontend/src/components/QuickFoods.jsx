// The one-tap food row: your own saved foods, then what you eat most, then common ones.
// A tap logs it for today straight away (with Undo in the toast); "+ New" opens the full list,
// where a food with your own values can be saved to this row.
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { fmtNum, uid } from '../lib/format.js'
import { FOODS, withDay } from '../lib/daily.js'
import { quickFoods, toggleFav, isFav } from '../lib/today.js'
import { foodSheet } from '../views/Daily.jsx'
import Icon from './Icon.jsx'
import { Button, NumberField, TextField } from './ui.jsx'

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

// Your own product straight onto this row, with your own values: saved, not logged.
function OwnFoodSheet({ close }) {
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState(null)
  const [protein, setProtein] = useState(null)
  const save = () => {
    const n = name.trim()
    if (!n) return
    if (!isFav(useStore.getState().S, n)) update(s => { s.foodFavs = toggleFav(s.foodFavs, { name: n, kcal: kcal || 0, protein: protein || 0 }) })
    useUI.getState().toast(t('Added to quick foods: {0}', n))
    close()
  }
  return <>
    <h3>{t('Add your own product')}</h3>
    <div className="muted small" style={{ marginBottom: 8 }}>{t('Enter it once with your own values. Then one tap on + logs it.')}</div>
    <TextField autoFocus value={name} onChange={e => setName(e.target.value)} placeholder={t('e.g. My breakfast')} maxLength={60} />
    <div className="row" style={{ gap: 8, margin: '8px 0 12px' }}>
      <label className="dly-num"><span className="muted small">kcal</span><NumberField value={kcal} onChange={setKcal} nullable decimal={false} /></label>
      <label className="dly-num"><span className="muted small">{t('Protein')} (g)</span><NumberField value={protein} onChange={setProtein} nullable /></label>
    </div>
    <Button variant="primary" disabled={!name.trim()} onClick={save}>{t('Save')}</Button>
  </>
}
export const ownFoodSheet = () => useUI.getState().openSheet(close => <OwnFoodSheet close={close} />)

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
    <button className="qf-chip new" onClick={ownFoodSheet}>
      <span className="qf-plus"><Icon name="plus" /></span>
      <span className="qf-n">{t('Add your own product')}</span>
      <span className="qf-k">{t('your own values')}</span>
    </button>
    <button className="qf-chip new" onClick={() => foodSheet(iso)}>
      <span className="qf-plus"><Icon name="magnifier" /></span>
      <span className="qf-n">{t('More foods')}</span>
      <span className="qf-k">{t('or your own')}</span>
    </button>
  </div>
}
