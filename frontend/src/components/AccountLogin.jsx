// A GearlyGym account with a username and password: securing it (in Profile, where the username
// is picked once) and signing in to it on another phone. The password is checked on the server
// and never kept on the phone; signing in gives back the account's key, as the account code did.
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { rpc, onlineError, cleanUsername } from '../lib/online.js'
import { Button, TextField } from './ui.jsx'
import Icon from './Icon.jsx'

const toast = m => useUI.getState().toast(m)
const update = (...a) => useStore.getState().update(...a)

export function Password({ value, onChange, placeholder, autoComplete }) {
  const [show, setShow] = useState(false)
  return <div className="acc-pw">
    <input type={show ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} maxLength={72} />
    <button type="button" className="iconbtn" aria-label={show ? t('Hide') : t('Show')} onClick={() => setShow(x => !x)}><Icon name={show ? 'eyeSlash' : 'eye'} /></button>
  </div>
}

function LoginSheet({ close, onDone }) {
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try {
      const r = await rpc('gg_login', { p_username: cleanUsername(u), p_password: p })
      if (r?.error) { toast(r.error === 'login locked' ? t('Too many tries. Try again in 15 minutes.') : t('Wrong username or password')); return }
      update(s => { s.online = { secret: r.secret, name: r.name, username: r.username } })
      toast(t('Welcome back, {0}!', r.name))
      close()
      onDone?.(r)
    } catch (e) { toast(t(onlineError(e))) } finally { setBusy(false) }
  }
  return <form onSubmit={e => { e.preventDefault(); go() }}>
    <h3>{t('Sign in')}</h3>
    <div className="muted small" style={{ marginBottom: 10 }}>{t('With the username and password you set in Profile on your other phone.')}</div>
    <div className="wl-at"><span>@</span><input className="wl-at-in" value={cleanUsername(u)} onChange={e => setU(e.target.value)} placeholder={t('username')} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" maxLength={20} /></div>
    <div style={{ height: 8 }} />
    <Password value={p} onChange={setP} placeholder={t('Password')} autoComplete="current-password" />
    <div style={{ height: 12 }} />
    <Button variant="primary" type="submit" disabled={busy || cleanUsername(u).length < 3 || !p}>{busy ? t('Signing in…') : t('Sign in')}</Button>
  </form>
}
export const loginSheet = onDone => useUI.getState().openSheet(close => <LoginSheet close={close} onDone={onDone} />)

/** Profile's card: pick the username (once) and a password, or change the password. */
export function SecureAccount({ me, onDone }) {
  const S = useStore(s => s.S)
  const has = me?.username || S.online?.username || ''
  const [open, setOpen] = useState(false)
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [p2, setP2] = useState('')
  const [free, setFree] = useState(null)
  const [busy, setBusy] = useState(false)
  const clean = cleanUsername(u)
  const check = async v => {
    setU(v); setFree(null)
    const c = cleanUsername(v)
    if (c.length >= 3) try { setFree(!!await rpc('gg_username_free', { p_username: c })) } catch { /* offline */ }
  }
  const save = async () => {
    if (p !== p2) { toast(t('The two passwords are not the same')); return }
    setBusy(true)
    try {
      const r = await rpc('gg_secure', { p_secret: S.online.secret, p_username: has ? null : clean, p_password: p })
      update(s => { s.online = { ...s.online, username: r.username, secured: true } })
      toast(t('Your account is safe. Sign in anywhere with @{0}.', r.username))
      setOpen(false); setP(''); setP2('')
      onDone?.()
    } catch (e) {
      const m = String(e?.message || '')
      toast(/username taken/.test(m) ? t('That username is taken. Pick another one.') : /username invalid/.test(m) ? t('3 to 20 letters, numbers, dot or underscore.')
        : /password too short/.test(m) ? t('At least 6 characters') : t(onlineError(e)))
    } finally { setBusy(false) }
  }
  if (!S.online?.secret || S.online?.pending) return null
  const secured = me?.secured
  if (!open) return <button className={'card acc-card' + (secured ? ' ok' : '')} onClick={() => setOpen(true)}>
    <Icon name={secured ? 'lock' : 'shield'} />
    <span><b>{secured ? t('Your account is safe') : t('Secure your account')}</b>
      <small>{secured ? t('Change your password') : t('Pick a username and a password, so you can sign in on another phone and keep everything.')}</small></span>
    <Icon name="chevronRight" className="muted" />
  </button>
  return <div className="card acc-form">
    <h3 style={{ marginTop: 0 }}>{secured ? t('Change your password') : t('Secure your account')}</h3>
    {!has ? <>
      <div className="muted small" style={{ marginBottom: 6 }}>{t('You pick it once. After that only the admin can change it.')}</div>
      <div className="wl-at"><span>@</span><input className="wl-at-in" value={clean} onChange={e => check(e.target.value)} placeholder="yusuf" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" maxLength={20} /></div>
      <div className="small wl-avail">{clean.length < 3 ? t('3 to 20 letters, numbers, dot or underscore.') : free === true ? <span className="ok"><Icon name="checkCircle" /> {t('Available')}</span> : free === false ? <span className="no"><Icon name="xmark" /> {t('Taken')}</span> : '…'}</div>
    </> : <div className="muted small" style={{ marginBottom: 8 }}>@{has}</div>}
    <Password value={p} onChange={setP} placeholder={t('Password (at least 6 characters)')} autoComplete="new-password" />
    <div style={{ height: 8 }} />
    <Password value={p2} onChange={setP2} placeholder={t('Password again')} autoComplete="new-password" />
    <div className="row" style={{ gap: 8, marginTop: 12 }}>
      <Button variant="primary" disabled={busy || p.length < 6 || !p2 || (!has && (clean.length < 3 || free === false))} onClick={save}>{busy ? t('Saving…') : t('Save')}</Button>
      <Button variant="ghost" onClick={() => setOpen(false)}>{t('Cancel')}</Button>
    </div>
  </div>
}
