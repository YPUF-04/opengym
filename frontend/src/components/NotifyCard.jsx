// Notifications for this phone: one switch, and on an iPhone that has not added the site to
// the Home Screen, the two steps that make notifications possible there.
import { useEffect, useState } from 'react'
import { t } from '../lib/i18n.js'
import { useUI } from '../store/useUI.js'
import { pushBlocker, pushOnHere, turnOnPush, turnOffPush } from '../lib/ggpush.js'
import Icon from './Icon.jsx'
import { Switch } from './ui.jsx'

const toast = m => useUI.getState().toast(m)

export default function NotifyCard({ secret }) {
  const [on, setOn] = useState(null)
  const [busy, setBusy] = useState(false)
  const why = pushBlocker()
  useEffect(() => { pushOnHere().then(setOn).catch(() => setOn(false)) }, [])
  const flip = async v => {
    setBusy(true)
    try {
      if (v) { await turnOnPush(secret); setOn(true); toast(t('Notifications are on. Friends can poke you now.')) }
      else { await turnOffPush(secret); setOn(false) }
    } catch (e) {
      toast(e.code === 'denied' ? t('Notifications are blocked. Allow them for this site in your phone settings.') : t('Could not turn them on: {0}', e.message))
    } finally { setBusy(false) }
  }
  return <div className="card pf-notify">
    <div className="pf-notify-top">
      <span className="pf-notify-ic"><Icon name={on ? 'bell' : 'bellSlash'} /></span>
      <span style={{ flex: 1, minWidth: 0 }}><b>{t('Notifications')}</b>
        <span className="muted small" style={{ display: 'block' }}>{t('Pokes from friends and duel calls.')}</span></span>
      {!why && <Switch checked={!!on} disabled={busy || on === null} onChange={flip} aria-label={t('Notifications')} />}
    </div>
    {why === 'home-screen' && <ol className="pf-notify-steps">
      <li>{t('In Safari, tap Share, then Add to Home Screen.')}</li>
      <li>{t('Open GearlyGym from the Home Screen and turn this on.')}</li>
    </ol>}
    {why === 'denied' && <div className="muted small" style={{ marginTop: 8 }}>{t('Notifications are blocked. Allow them for this site in your phone settings.')}</div>}
    {why === 'unsupported' && <div className="muted small" style={{ marginTop: 8 }}>{t('This browser cannot show notifications.')}</div>}
  </div>
}
