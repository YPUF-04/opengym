// Settings → "Send to goals app": shown only to the GearlyGym admin. Pasting the connection key
// from the goals app turns sending on; the switch turns it off again, and "Send now" is for a test. The sending itself is lib/hd-feed.js.
import { useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { feedConf, setFeedConf, flushFeed } from '../lib/hd-feed.js'
import { Button, Row, Section, Switch, TextField } from './ui.jsx'

const toast = m => useUI.getState().toast(m)

export default function HdFeedSection() {
  const admin = useStore(s => !!s.S.online?.admin)
  const [conf, setConf] = useState(() => feedConf())
  const [key, setKey] = useState(conf.key)
  const [busy, setBusy] = useState(false)
  const timer = useRef(null)
  if (!admin) return null
  const save = patch => {
    setConf(setFeedConf(patch))
    // A new key goes out at once, without waiting for the next change in the app.
    if (patch.key) { clearTimeout(timer.current); timer.current = setTimeout(() => flushFeed({ S: useStore.getState().S }), 1500) }
  }
  const sendNow = async () => {
    setBusy(true)
    const r = await flushFeed({ S: useStore.getState().S })
    setBusy(false)
    toast(r === 'sent' ? t('Sent to your goals app') : r === 'idle' ? t('Nothing new to send') : r === 'off' ? t('Turn it on and add the key first') : t('Could not send. It tries again by itself.'))
  }
  return <Section title={t('Goals app')} footer={t('Your weight, steps, step goal, workouts, protein, protein goal and progress photo days go to your goals app, dated by this phone. Nothing of your friends is sent. Only you see this.')}>
    <Row icon="share" iconTint="var(--acc)" title={t('Send to goals app')}>
      <Switch checked={conf.on} onChange={on => save({ on })} aria-label={t('Send to goals app')} />
    </Row>
    <div className="lrow" style={{ display: 'grid', gap: 8 }}>
      <span className="lrow-t">{t('Connection key')}</span>
      {/* Pasting the key is all it takes: it is saved and the sending switches on by itself. */}
      <TextField value={key} onChange={e => { const v = e.target.value; setKey(v); if (v.trim() !== conf.key) save(v.trim() ? { key: v.trim(), on: true } : { key: '' }) }}
        placeholder={t('Paste the key from your goals app')} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <div className="row" style={{ gap: 8 }}>
        <Button size="sm" variant="ghost" disabled={busy || !conf.on || !conf.key} onClick={sendNow}>{busy ? t('Sending…') : t('Send now')}</Button>
      </div>
    </div>
  </Section>
}
