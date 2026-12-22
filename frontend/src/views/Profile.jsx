// Your profile in GearlyGym: your photo (shown to friends once the admin approves it), name,
// @username, the admin badge if you are the admin, how much of today is done, your rank and level,
// your run of days, the friend you are most like, and the way to your plan, progress and settings.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { fmtNum, todayISO } from '../lib/format.js'
import { effectiveRoutines, lastBW, streakWeeks } from '../lib/history.js'
import { goalsOf, toKg } from '../lib/daily.js'
import { todayScore } from '../lib/today.js'
import { rpc, rankOf, onlineError } from '../lib/online.js'
import { squarePhoto } from '../lib/photo.js'
import Icon from '../components/Icon.jsx'
import { Button, Row, Section, TextField } from '../components/ui.jsx'
import { Emblem, RankEmblem, AdminBadge, Avatar } from '../components/Emblem.jsx'
import Flame from '../components/Flame.jsx'
import { visitStreak } from '../lib/visits.js'
import { adminSheet } from './OnlineChallenges.jsx'
import { SecureAccount } from '../components/AccountLogin.jsx'
import NotifyCard from '../components/NotifyCard.jsx'

const toast = m => useUI.getState().toast(m)

function RenameSheet({ close, name, onDone }) {
  const [v, setV] = useState(name)
  const save = async () => {
    try {
      await rpc('gg_rename_self', { p_secret: useStore.getState().S.online.secret, p_name: v.trim() })
      useStore.getState().update(s => { s.online = { ...s.online, name: v.trim() } })
      toast(t('Name changed')); close(); onDone?.()
    } catch (e) { toast(/rename off/.test(String(e?.message)) ? t('Only the admin can change names right now.') : t(onlineError(e))) }
  }
  return <>
    <h3>{t('Change name')}</h3>
    <TextField autoFocus value={v} onChange={e => setV(e.target.value)} maxLength={40} />
    <div style={{ height: 12 }} />
    <Button variant="primary" disabled={!v.trim() || v.trim() === name} onClick={save}>{t('Save')}</Button>
  </>
}
const renameSheet = (name, onDone) => useUI.getState().openSheet(close => <RenameSheet close={close} name={name} onDone={onDone} />)

export default function Profile() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const secret = S.online?.secret
  const [p, setP] = useState(null)
  const [who, setWho] = useState(null)
  const [canRename, setCanRename] = useState(false)
  const [busy, setBusy] = useState(false)
  const file = useRef(null)
  const load = () => {
    if (!secret) return
    rpc('gg_profile', { p_secret: secret, p_player: null }).then(setP).catch(() => {})
    rpc('gg_whoami', { p_secret: secret }).then(setWho).catch(() => {})
    rpc('gg_settings_get', {}).then(x => setCanRename(x?.self_rename === true)).catch(() => {})
  }
  useEffect(() => { load() }, [secret]) // eslint-disable-line react-hooks/exhaustive-deps

  const today = todayISO()
  const bw = lastBW(S)
  const goals = goalsOf(S, bw ? toKg(bw.w, S.unit) : null)
  const workout = { due: effectiveRoutines(S, today).length > 0, done: S.workouts.some(w => w.d === today), active: !!S.active }
  const score = todayScore({ S, iso: today, goals, workout })
  const name = p?.name || S.online?.name || user?.name || ''
  const rk = rankOf(p?.xp || 0)

  const pickPhoto = async e => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f || !secret) return
    setBusy(true)
    try {
      const data = await squarePhoto(f)
      const r = await rpc('gg_photo_set', { p_secret: secret, p_data: data })
      toast(r?.pending ? t('Sent. Your photo shows once the admin approves it.') : t('Photo updated'))
      load()
    } catch (err) { toast(t(onlineError(err))) } finally { setBusy(false) }
  }

  return <div className="narrow pf">
    <div className="pf-top">
      <button className="pf-av" onClick={() => secret && file.current?.click()} aria-label={t('Change photo')} disabled={busy}>
        <Avatar name={name} photo={p?.photo} size={96} />
        {secret && <span className="pf-cam"><Icon name="camera" /></span>}
      </button>
      <input ref={file} type="file" accept="image/*" hidden onChange={pickPhoto} />
      <h1 className="pf-name">{name || t('Profile')}
        {secret && (canRename || p?.admin) && <button className="iconbtn pf-edit" aria-label={t('Change name')} onClick={() => renameSheet(name, load)}><Icon name="pencil" /></button>}
      </h1>
      <div className="pf-sub">{(who?.username || S.online?.username) && <span>@{who?.username || S.online.username}</span>}{p?.admin && <AdminBadge />}</div>
      {p?.photo_pending && <div className="muted small">{t('Your new photo is waiting for the admin.')}</div>}
    </div>

    <SecureAccount me={who} onDone={load} />
    {secret && <NotifyCard secret={secret} />}

    <div className="card pf-today">
      <div className="pf-ring" style={{ '--pct': score.pct }}><b>%{fmtNum(score.pct)}</b></div>
      <div style={{ minWidth: 0 }}>
        <div className="pf-today-t">{t('Today')}</div>
        <div className="muted small">{score.total ? t('{0} of {1} done', score.done, score.total) : t('Nothing planned today')}</div>
      </div>
      <button className="linkbtn" onClick={() => nav('/daily')}>{t('Daily')}</button>
    </div>

    {secret && <div className="card pf-rank">
      <RankEmblem xp={p?.xp || 0} size={64} />
      <div className="gg-xpbar"><span style={{ width: rk.pct + '%', background: rk.color }} /></div>
      <div className="muted small">{fmtNum(p?.xp || 0)} XP · {rk.next ? t('{0} XP to {1}', fmtNum(rk.toNext), t(rk.next.key)) : t('Top rank. Legend!')}</div>
    </div>}

    <div className="gg-stats">
      <div><b>{p?.streak ?? 0}</b><span>{t('days in a row')}</span></div>
      <div><b>{streakWeeks(S)}</b><span>{t('weeks in a row')}</span></div>
      <div><b>{S.workouts.length}</b><span>{t('Workouts')}</span></div>
      <div><b>{p?.cheers ?? 0}</b><span>{t('cheers')}</span></div>
    </div>

    <div className="card gg-flame-card">
      <Flame days={visitStreak(S.visits, todayISO())} size={44} />
      <div style={{ minWidth: 0 }}>
        <b>{t('Days in a row in GearlyGym')}</b>
        <div className="muted small">{visitStreak(S.visits, todayISO()) > 0 ? t('Come back tomorrow so the flame keeps burning.') : t('Open GearlyGym every day and the flame grows.')}</div>
      </div>
    </div>

    <Section>
      {p?.admin && <Row icon="crown" iconTint="orange" title={t('Admin panel')} accessory="chevron" onClick={adminSheet} />}
      <Row icon="calendar" iconTint="green" title={t('My plan')} accessory="chevron" onClick={() => nav('/plan')} />
      <Row icon="chart" iconTint="blue" title={t('Progress')} accessory="chevron" onClick={() => nav('/stats')} />
      <Row icon="sparkles" iconTint="purple" title={t('Change my plan')} accessory="chevron" onClick={() => nav('/program')} />
      <Row icon="gear" iconTint="grey" title={t('Settings')} accessory="chevron" onClick={() => nav('/settings')} />
    </Section>
    <div style={{ height: 24 }} />
  </div>
}
