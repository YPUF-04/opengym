// GearlyGym online challenges (lib/online.js): pick a name once, start a race or join a friend's
// with a 6-letter code, log reps with one tap, and watch the board: places, ranks by XP, the days
// in a row each friend kept going, and a "cheer" button to push each other. The admin (the first
// player) can rename players from the admin panel; nobody else can change a name.
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { fmtNum } from '../lib/format.js'
import { ONLINE_KINDS, RANKS, SPIRIT_STAGES, rankOf, roman, placed, boardLine, onlineError, rpc, newSecret, toStored, fromStored, spiritOf, cleanUsername } from '../lib/online.js'
import Icon from '../components/Icon.jsx'
import { Emblem, RankEmblem, AdminBadge, Avatar } from '../components/Emblem.jsx'
import Hero from '../components/Hero.jsx'
import { poke, testPush } from '../lib/ggpush.js'
import { Button, NumberField, Row, Section, Segmented, Switch, TextField } from '../components/ui.jsx'
import { confirmSheet } from '../sheets.jsx'

const openSheet = fn => useUI.getState().openSheet(fn)
const toast = m => useUI.getState().toast(m)
const update = (...a) => useStore.getState().update(...a)
const secretOf = () => useStore.getState().S.online?.secret
const call = (fn, args = {}) => rpc(fn, { p_secret: secretOf(), ...args })
const fail = e => toast(t(onlineError(e)))
const UNIT = { reps: 'reps', sec: 'sec', steps: 'steps', km: 'km', glasses: 'glasses', workouts: 'workouts' }
const daysLeft = end => Math.max(0, Math.ceil((new Date(end) - Date.now()) / 86400000))

export function RankBadge({ xp, small }) {
  const r = rankOf(xp)
  return <span className={'gg-rank' + (small ? ' sm' : '')} style={{ '--rk': r.color }} title={fmtNum(xp || 0) + ' XP'}>
    <Emblem color={r.color} icon={r.level >= 7 ? 'crown' : r.level >= 4 ? 'medal' : 'shield'} size={small ? 16 : 20} />{t(r.key)} <span className="gg-roman">{roman(r.level)}</span>
  </span>
}

/* ------------------------------- name, once ------------------------------- */

function NameSheet({ close, onDone }) {
  const [name, setName] = useState(useStore.getState().S.online?.name || useStore.getState().user?.name || '')
  const [uname, setUname] = useState(useStore.getState().S.online?.username || '')
  const [busy, setBusy] = useState(false)
  const clean = cleanUsername(uname)
  return <>
    <h3>{t('Your name in challenges')}</h3>
    <div className="muted small" style={{ marginBottom: 10 }}>{t('Your friends see this name on the board. You pick it once; only the admin can change it later.')}</div>
    <TextField autoFocus value={name} onChange={e => setName(e.target.value)} placeholder={t('e.g. Yusuf')} maxLength={40} />
    <div className="wl-at" style={{ marginTop: 10 }}><span>@</span>
      <input className="wl-at-in" value={clean} onChange={e => setUname(e.target.value)} placeholder={t('username')} maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div>
    <div className="muted small">{t('3 to 20 letters, numbers, dot or underscore.')}</div>
    <div style={{ height: 14 }} />
    <Button variant="primary" disabled={busy || !name.trim() || clean.length < 3} onClick={async () => {
      setBusy(true)
      const secret = secretOf() || newSecret()
      try {
        await rpc('gg_hello', { p_secret: secret, p_name: name.trim(), p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone, p_username: clean })
        update(s => { s.online = { secret, name: name.trim(), username: clean } })
        close(); onDone()
      } catch (e) { fail(e); setBusy(false) }
    }}>{t('Continue')}</Button>
  </>
}

/* ------------------------------- start / join ------------------------------- */

function CreateSheet({ close, onDone }) {
  const [kind, setKind] = useState('pushups')
  const [days, setDays] = useState(7)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const title = name.trim() || t(ONLINE_KINDS[kind].title)
  return <>
    <h3>{t('Start a challenge')}</h3>
    <div className="muted small" style={{ marginBottom: 10 }}>{t('1. Pick what to compete in')}</div>
    <div className="gear-grid">
      {Object.entries(ONLINE_KINDS).map(([k, i]) => <button key={k} className={'gear-tile' + (kind === k ? ' on' : '')} aria-pressed={kind === k} onClick={() => setKind(k)}>
        <Icon name={i.icon} /><span>{t(i.name)}</span>
      </button>)}
    </div>
    <div className="muted small" style={{ margin: '16px 0 6px' }}>{t('2. How long?')}</div>
    <Segmented value={days} onChange={setDays} options={[1, 7, 14, 30].map(d => ({ value: d, label: d === 1 ? t('1 day') : t('{0} days', d) }))} />
    <div className="muted small" style={{ margin: '16px 0 6px' }}>{t('3. A name (optional)')}</div>
    <TextField value={name} onChange={e => setName(e.target.value)} placeholder={t(ONLINE_KINDS[kind].title)} maxLength={60} />
    <div style={{ height: 16 }} />
    <Button variant="primary" disabled={busy} onClick={async () => {
      setBusy(true)
      try {
        const code = await call('gg_create', { p_title: title, p_kind: kind, p_days: days })
        close(); onDone(); shareSheet({ code, title })
      } catch (e) { fail(e); setBusy(false) }
    }}>{t('Start')}</Button>
  </>
}

function JoinSheet({ close, onDone }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  return <>
    <h3>{t('Join with a code')}</h3>
    <div className="muted small" style={{ marginBottom: 10 }}>{t('Ask your friend for the 6-letter code of their challenge and type it here.')}</div>
    <TextField autoFocus className="ch-code-in" value={clean} onChange={e => setCode(e.target.value)} placeholder="ABC234" autoCapitalize="characters" maxLength={8} />
    <div style={{ height: 14 }} />
    <Button variant="primary" disabled={busy || clean.length !== 6} onClick={async () => {
      setBusy(true)
      try { await call('gg_join', { p_code: clean }); close(); onDone(); toast(t('You are in!')) }
      catch (e) { fail(e); setBusy(false) }
    }}>{t('Join')}</Button>
  </>
}

function ShareSheet({ code, title, close }) {
  const text = t('Join my GearlyGym challenge "{0}" with the code {1}', title, code) + '\nhttps://ypuf-04.github.io/opengym/'
  return <div style={{ textAlign: 'center' }}>
    <h3>{t('Share the code')}</h3>
    <div className="muted small">{t('Your friends open GearlyGym, tap Challenges, then Join with a code.')}</div>
    <div className="ch-code">{code}</div>
    <Button variant="primary" icon="share" onClick={async () => {
      try {
        if (navigator.share) await navigator.share({ text })
        else { await navigator.clipboard.writeText(text); toast(t('Copied')) }
      } catch { /* dismissed */ }
    }}>{t('Send to friends')}</Button>
    <div style={{ height: 8 }} />
    <Button onClick={close}>{t('Done')}</Button>
  </div>
}
const shareSheet = c => openSheet(close => <ShareSheet code={c.code} title={c.title} close={close} />)

function LogSheet({ c, close, onDone }) {
  const info = ONLINE_KINDS[c.kind] || ONLINE_KINDS.pushups
  const [v, setV] = useState(null)
  const send = async value => {
    try {
      await call('gg_log', { p_code: c.code, p_value: toStored(c.kind, value) })
      onDone(); close()
      toast(t('Saved: {0}', fmtNum(value) + ' ' + t(UNIT[info.unit])))
    } catch (e) { fail(e) }
  }
  return <>
    <h3>{c.kind === 'plank' ? t('How long did you hold it?') : t('How many did you do?')}</h3>
    <div className="ch-quick">{info.quick.map(q => <button key={q} className="ch-q" onClick={() => send(q)}>+{fmtNum(q)}</button>)}</div>
    <div className="dly-field"><span>{c.kind === 'plank' ? t('Seconds') : t('Other amount')}</span>
      <NumberField value={v} onChange={setV} nullable decimal={c.kind === 'running'} placeholder="0" /><i>{t(UNIT[info.unit])}</i></div>
    <Button variant="primary" disabled={!v} onClick={() => send(v)}>{t('Save')}</Button>
  </>
}

/* ------------------------------- profiles ------------------------------- */

function ProfileSheet({ id, close }) {
  const [p, setP] = useState(null)
  useEffect(() => { call('gg_profile', { p_player: id || null }).then(setP).catch(e => { fail(e); close() }) }, [id])
  if (!p) return <div className="muted" style={{ padding: 20, textAlign: 'center' }}>{t('Loading…')}</div>
  const rk = rankOf(p.xp)
  const sp = spiritOf(p)
  const totals = Object.entries(p.totals || {}).filter(([k]) => ONLINE_KINDS[k]).sort((a, b) => b[1] - a[1])
  return <>
    <div className="gg-prof-top" style={{ '--rk': rk.color }}>
      <Avatar name={p.name} photo={p.photo} size={64} />
      <div style={{ minWidth: 0 }}>
        <h3 style={{ margin: 0 }}>{p.name}{p.admin && <> <AdminBadge /></>}</h3>
        {p.username && <div className="muted small">@{p.username}</div>}
      </div>
    </div>
    <div style={{ margin: '12px 0 8px' }}><RankEmblem xp={p.xp} size={56} /></div>
    <div className="gg-xpbar"><span style={{ width: rk.pct + '%', background: rk.color }} /></div>
    <div className="muted small">{fmtNum(p.xp)} XP · {rk.next ? t('{0} XP to {1}', fmtNum(rk.toNext), t(rk.next.key)) : t('Top rank. Legend!')}</div>
    <div className="gg-spirit">
      <Hero color={sp.color} days={p.days} size={96} label={t(sp.name)} />
      <div style={{ minWidth: 0 }}>
        <div className="g-lbl">{t('Most like')}</div>
        <b>{t(sp.name)}</b>
        <div className="muted small">{t(sp.why)}</div>
      </div>
    </div>
    <div className="gg-stats">
      <div><b>{p.streak}</b><span>{t('days in a row')}</span></div>
      <div><b>{p.best_streak}</b><span>{t('best run')}</span></div>
      <div><b>{p.days}</b><span>{t('active days')}</span></div>
      <div><b>{p.cheers}</b><span>{t('cheers')}</span></div>
    </div>
    {!!totals.length && <>
      <div className="g-lbl" style={{ margin: '12px 0 4px' }}>{t('All time')}</div>
      {totals.map(([k, v]) => <div key={k} className="gg-total"><Icon name={ONLINE_KINDS[k].icon} /><span>{t(ONLINE_KINDS[k].name)}</span>
        <b>{fmtNum(fromStored(k, v))} <small className="muted">{t(UNIT[ONLINE_KINDS[k].unit])}</small></b></div>)}
    </>}
    <div style={{ height: 12 }} />
    {!p.me && <PokeButton p={p} />}
    <Button onClick={close}>{t('Done')}</Button>
  </>
}
// "Dürt": a friendly nudge that lands as a notification on their phone.
function PokeButton({ p }) {
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  return <Button variant="tinted" className={'gg-poke' + (done ? ' done' : '')} disabled={busy || done} onClick={async () => {
    setBusy(true)
    try {
      const r = await poke(secretOf(), p.id)
      setDone(true)
      if (navigator.vibrate) navigator.vibrate(30)
      toast(r.sent ? t('You poked {0}!', p.name) : t('{0} has notifications off, so they will not see it.', p.name))
    } catch (e) {
      toast(e.code === 'too soon' ? t('Wait a little: one poke every 10 minutes.') : e.code === 'too many' ? t('That is enough pokes for today.') : t('Could not send: {0}', e.message))
    } finally { setBusy(false) }
  }}><span className="gg-poke-f" aria-hidden="true">👉</span>{done ? t('Poked') : t('Poke {0}', p.name)}</Button>
}
export const profileSheet = id => openSheet(close => <ProfileSheet id={id} close={close} />)

// Every rank with its level and the XP it takes, and how the spirit grows with the days.
function LevelsSheet({ xp }) {
  const cur = rankOf(xp || 0)
  return <>
    <h3>{t('Levels')}</h3>
    <div className="muted small" style={{ marginBottom: 10 }}>{t('XP comes from every set in a challenge, every day in a row, cheers and duels.')}</div>
    <div className="gg-levels">{RANKS.map((r, i) => <div key={r.key} className={'gg-level' + (i + 1 === cur.level ? ' on' : '') + (i + 1 < cur.level ? ' done' : '')}>
      <Emblem color={r.color} icon={i >= 6 ? 'crown' : i >= 3 ? 'medal' : 'shield'} size={40} glow={i >= 4} />
      <span><b>{t(r.key)}</b><small className="gg-roman">{t('Level')} {roman(i + 1)}</small></span>
      <span className="muted small">{fmtNum(r.xp)} XP</span>
    </div>)}</div>
    <div className="g-lbl" style={{ margin: '16px 0 6px' }}>{t('Your spirit grows')}</div>
    <div className="muted small" style={{ marginBottom: 8 }}>{t('The more days you show up, the stronger your spirit. After a month it reaches its final form.')}</div>
    <div className="gg-levels">{SPIRIT_STAGES.map((st, i) => <div key={st.key} className="gg-level">
      <Hero color="#c6f432" days={st.days} size={44} />
      <span><b>{t(st.key)}</b></span>
      <span className="muted small">{st.days ? t('{0} active days', st.days) : t('From day one')}</span>
    </div>)}</div>
  </>
}
const levelsSheet = xp => openSheet(close => <LevelsSheet close={close} xp={xp} />)

function League({ reloadKey }) {
  const [rows, setRows] = useState(null)
  useEffect(() => { call('gg_league').then(setRows).catch(() => setRows(null)) }, [reloadKey])
  if (!rows?.length) return null
  const top = k => [...rows].sort((x, y) => (y[k] || 0) - (x[k] || 0))[0]
  const rec = [
    { k: 'best_pushups', icon: 'boxing', label: t('Most push-ups in a minute') },
    { k: 'wins', icon: 'trophy', label: t('Most duel wins') },
    { k: 'best_streak', icon: 'flame', label: t('Longest run of days') },
  ].map(r => ({ ...r, who: top(r.k) })).filter(r => r.who && r.who[r.k] > 0)
  return <div className="card">
    {!!rec.length && <>
      <h2 style={{ marginTop: 0 }}>{t('Records')}</h2>
      <div className="gg-recs">{rec.map(r => <button key={r.k} className="gg-rec" onClick={() => profileSheet(r.who.id)}>
        <Icon name={r.icon} /><b>{fmtNum(r.who[r.k])}</b><span>{r.label}</span><small>{r.who.me ? t('You') : r.who.name}</small>
      </button>)}</div>
    </>}
    <div className="row between" style={{ margin: '14px 0 6px' }}>
      <h2 style={{ margin: 0 }}>{t('League')}</h2>
      <Button size="sm" variant="ghost" onClick={() => levelsSheet(rows.find(r => r.me)?.xp)}>{t('Levels')}</Button>
    </div>
    <ol className="ch-board gg-board">
      {rows.map((r, i) => <li key={r.id} className={r.me ? 'me' : ''} onClick={() => profileSheet(r.id)} style={{ cursor: 'pointer' }}>
        <span className={'ch-place p' + (i + 1)}>{i + 1}</span>
        <span className="ch-who"><span className="gg-who-n">{r.me ? t('You') : r.name}</span>
          <span className="gg-who-s"><RankBadge xp={r.xp} small />{r.admin && <AdminBadge small />}{r.streak > 0 && <span className="gg-streak"><Icon name="flame" />{t('{0} days', r.streak)}</span>}{r.wins > 0 && <span className="gg-streak"><Icon name="trophy" />{r.wins}</span>}</span></span>
        <span className="ch-score">{fmtNum(r.xp)} <small>XP</small></span>
      </li>)}
    </ol>
  </div>
}

/* ------------------------------- admin ------------------------------- */

// Profile photos wait here until the admin lets them show.
function AdminPhotos() {
  const [list, setList] = useState(null)
  const load = () => call('gg_admin_photos').then(setList).catch(fail)
  useEffect(() => { load() }, [])
  if (!list?.length) return null
  const decide = async (id, ok) => { try { await call('gg_admin_photo', { p_player: id, p_ok: ok }); toast(ok ? t('Photo approved') : t('Photo rejected')); load() } catch (e) { fail(e) } }
  return <>
    <div className="g-lbl" style={{ margin: '4px 0 6px' }}>{t('Photos to approve')}</div>
    {list.map(p => <div key={p.id} className="gg-adm-row">
      <Avatar name={p.name} photo={p.photo} size={48} />
      <span style={{ flex: 1, minWidth: 0 }}><b>{p.name}</b>{p.username && <span className="muted small"> @{p.username}</span>}</span>
      <Button size="sm" variant="tinted" onClick={() => decide(p.id, true)}>{t('Approve')}</Button>
      <Button size="sm" variant="ghost" onClick={() => decide(p.id, false)}>{t('Reject')}</Button>
    </div>)}
  </>
}

// What the admin allows everyone: for now, changing your own display name.
function AdminSettings() {
  const [set, setSet] = useState(null)
  useEffect(() => { rpc('gg_settings_get', {}).then(setSet).catch(fail) }, [])
  if (!set) return null
  const flip = async v => { try { await call('gg_admin_setting', { p_key: 'self_rename', p_value: v }); setSet(x => ({ ...x, self_rename: v })) } catch (e) { fail(e) } }
  return <div className="gg-adm-row" style={{ marginBottom: 10 }}>
    <span style={{ flex: 1 }}><b>{t('Everyone can change their own name')}</b><span className="muted small" style={{ display: 'block' }}>{t('Off: only you change names.')}</span></span>
    <Switch checked={set.self_rename === true} onChange={flip} aria-label={t('Everyone can change their own name')} />
  </div>
}

// The admin panel: a header with the group at a glance, then four tabs. Players open into
// their own card (name, @username, bonus XP, password, test message, remove).
function AdminPlayer({ p, bell, open, onOpen, load }) {
  const [name, setName] = useState(p.name)
  const [user, setUser] = useState(p.username || '')
  const changed = (name.trim() && name.trim() !== p.name) || (user.length >= 3 && user !== (p.username || ''))
  const rk = rankOf(p.xp)
  return <div className={'gg-adp' + (open ? ' open' : '')}>
    <button className="gg-adp-top" onClick={onOpen} aria-expanded={open}>
      <Avatar name={p.name} photo={p.photo} size={42} />
      <span className="gg-adp-who"><b>{p.name}{p.admin && <> <AdminBadge small /></>}</b>
        <span className="muted small">{p.username ? '@' + p.username + ' · ' : ''}{t(rk.key)} · {fmtNum(p.xp)} XP</span></span>
      <span className="gg-adp-ic">
        <Icon name={p.secured ? 'lock' : 'shield'} className={p.secured ? 'on' : ''} aria-label={p.secured ? t('Has a password') : t('No password yet')} />
        <Icon name={bell ? 'bell' : 'bellSlash'} className={bell ? 'on' : ''} aria-label={bell ? t('Notifications on') : t('Notifications off')} />
        <Icon name={open ? 'chevronUp' : 'chevronDown'} />
      </span>
    </button>
    {open && <div className="gg-adp-body">
      <div className="gg-adm-names">
        <TextField value={name} onChange={e => setName(e.target.value)} maxLength={40} aria-label={t('Name')} />
        <div className="wl-at sm"><span>@</span><input className="wl-at-in" value={user} onChange={e => setUser(cleanUsername(e.target.value))} maxLength={20} autoCapitalize="none" aria-label={t('username')} /></div>
      </div>
      <Button size="sm" variant="tinted" disabled={!changed} onClick={async () => {
        try { await call('gg_admin_rename', { p_player: p.id, p_name: name.trim() || p.name, p_username: user }); toast(t('Name changed')); load() } catch (e) { fail(e) }
      }}>{t('Save name')}</Button>
      <div className="g-lbl" style={{ margin: '12px 0 6px' }}>{t('Bonus XP')}</div>
      <div className="gg-adp-xp">{[-50, 50, 100, 250].map(x => <Button key={x} size="sm" variant={x > 0 ? 'tinted' : 'ghost'} onClick={async () => {
        try { await call('gg_admin_bonus', { p_player: p.id, p_xp: x }); toast(t('{0} XP for {1}', (x > 0 ? '+' : '') + x, p.name)); load() } catch (e) { fail(e) }
      }}>{x > 0 ? '+' + x : x}</Button>)}</div>
      <div className="gg-adp-acts">
        <Button size="sm" variant="ghost" disabled={!bell} onClick={() => sendTest(p.id, p.name)}><Icon name="bell" />{t('Test message')}</Button>
        {p.secured && !p.admin && <Button size="sm" variant="ghost" onClick={() => confirmSheet({
          title: t('Clear the password of {0}?', p.name), message: t('For a friend who forgot it: they set a new one in Profile. Their scores stay.'),
          confirmText: t('Clear'),
          onConfirm: async () => { try { await call('gg_admin_clear_password', { p_player: p.id }); toast(t('Password cleared')); load() } catch (e) { fail(e) } },
        })}><Icon name="key" />{t('Clear password')}</Button>}
        {!p.admin && <Button size="sm" variant="ghost" className="danger" onClick={() => confirmSheet({
          title: t('Remove {0}?', p.name), message: t('Their scores in every challenge are deleted. They can join again with a new name.'),
          confirmText: t('Remove'), danger: true,
          onConfirm: async () => { try { await call('gg_admin_remove', { p_player: p.id }); load() } catch (e) { fail(e) } },
        })}><Icon name="trash" />{t('Remove')}</Button>}
      </div>
    </div>}
  </div>
}

async function sendTest(to, name) {
  try {
    const r = await testPush(secretOf(), to)
    toast(r.sent ? t('Test message sent to {0}', name || t('you')) : t('{0} has no device with notifications on', name || t('You')))
  } catch (e) { toast(t('Could not send: {0}', e.message)) }
}

function AdminSheet({ close }) {
  const [tab, setTab] = useState('players')
  const [list, setList] = useState(null)
  const [chs, setChs] = useState(null)
  const [bells, setBells] = useState([])
  const [photos, setPhotos] = useState(0)
  const [open, setOpen] = useState(null)
  const load = () => Promise.all([call('gg_admin_players'), call('gg_admin_challenges'), call('gg_push_on').catch(() => null), call('gg_admin_photos').catch(() => [])])
    .then(([p, c, b, ph]) => { setList(p); setChs(c); setBells(b?.players || []); setPhotos((ph || []).length) }).catch(fail)
  useEffect(() => { load() }, [])
  const me = useStore.getState().S.online
  return <div className="gg-admin">
    <div className="gg-admin-hd">
      <AdminBadge />
      <h3>{t('Admin panel')}</h3>
      <div className="muted small">{t('Only you see this.')}</div>
    </div>
    <div className="gg-admin-tiles">
      <div><b>{list ? list.length : '…'}</b><span>{t('players')}</span></div>
      <div><b>{bells.length}</b><span>{t('notifications on')}</span></div>
      <div><b>{chs ? chs.length : '…'}</b><span>{t('challenges')}</span></div>
      <div className={photos ? 'hot' : ''}><b>{photos}</b><span>{t('photos waiting')}</span></div>
    </div>
    <Segmented value={tab} onChange={setTab} options={[
      { value: 'players', label: t('Players') }, { value: 'notify', label: t('Notify') },
      { value: 'rules', label: t('Rules') }, { value: 'games', label: t('Challenges') },
    ]} />
    <div style={{ height: 10 }} />
    {tab === 'players' && <>
      <AdminPhotos />
      {!list ? <div className="muted">{t('Loading…')}</div> : list.map(p => <AdminPlayer key={p.id + ':' + p.name + ':' + (p.username || '') + ':' + p.xp} p={p} bell={bells.includes(p.id)}
        open={open === p.id} onOpen={() => setOpen(o => o === p.id ? null : p.id)} load={load} />)}
    </>}
    {tab === 'notify' && <div className="gg-admin-notify">
      <div className="card gg-admin-test">
        <Icon name="bell" />
        <div style={{ flex: 1, minWidth: 0 }}><b>{t('Send yourself a test')}</b><div className="muted small">{t('Checks that notifications reach your phone. Turn them on in Profile first.')}</div></div>
        <Button size="sm" variant="tinted" onClick={() => sendTest(me?.id || null, null)}>{t('Send')}</Button>
      </div>
      <div className="g-lbl" style={{ margin: '12px 0 6px' }}>{t('Who gets notifications')}</div>
      {(list || []).map(p => <div key={p.id} className="gg-adm-row">
        <Avatar name={p.name} photo={p.photo} size={32} />
        <span style={{ flex: 1, minWidth: 0 }}>{p.name}</span>
        {bells.includes(p.id) ? <Button size="sm" variant="ghost" onClick={() => sendTest(p.id, p.name)}>{t('Test')}</Button>
          : <span className="muted small">{t('off')}</span>}
      </div>)}
      <div className="muted small" style={{ marginTop: 8 }}>{t('On iPhone, friends add the site to the Home Screen and turn notifications on in their Profile.')}</div>
    </div>}
    {tab === 'rules' && <AdminSettings />}
    {tab === 'games' && <>
      {(chs || []).map(c => <div key={c.code} className="gg-adm-row">
        <span style={{ flex: 1, minWidth: 0 }}><b>{c.title}</b><span className="muted small"> · {c.code} · {t('{0} players', c.members)}</span></span>
        <button className="iconbtn" aria-label={t('Delete {0}', c.title)} onClick={() => confirmSheet({
          title: t('Delete this challenge?'), message: t('It is removed for everyone, with all scores.'), confirmText: t('Delete'), danger: true,
          onConfirm: async () => { try { await call('gg_admin_delete_challenge', { p_code: c.code }); load() } catch (e) { fail(e) } },
        })}><Icon name="trash" /></button>
      </div>)}
      {chs && !chs.length && <div className="muted small">{t('No challenges yet.')}</div>}
    </>}
    <div style={{ height: 12 }} />
    <Button onClick={close}>{t('Done')}</Button>
  </div>
}
export const adminSheet = () => openSheet(close => <AdminSheet close={close} />)

/* ------------------------- Settings: who you are online ------------------------- */

function RestoreSheet({ close }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const clean = code.trim().toLowerCase()
  return <>
    <h3>{t('Sign in with your account code')}</h3>
    <div className="muted small" style={{ marginBottom: 10 }}>{t('On a new phone, or after the app lost its data: paste the code you saved, and your name, rank and admin role come back.')}</div>
    <TextField autoFocus value={code} onChange={e => setCode(e.target.value)} placeholder="xxxxxxxx-xxxx-…" autoCapitalize="none" />
    <div style={{ height: 12 }} />
    <Button variant="primary" disabled={busy || !/^[0-9a-f-]{36}$/.test(clean)} onClick={async () => {
      setBusy(true)
      try {
        const w = await rpc('gg_whoami', { p_secret: clean })
        if (!w) { toast(t('No account has this code.')); setBusy(false); return }
        update(s => { s.online = { secret: clean, name: w.name, username: w.username, admin: !!w.admin } })
        toast(t('Welcome back, {0}!', w.name)); close()
      } catch (e) { fail(e); setBusy(false) }
    }}>{t('Sign in')}</Button>
  </>
}

/** The top of Settings: your name, @username and whether you are the admin; keep your code safe. */
export function OnlineAccountSection() {
  const o = useStore(s => s.S.online)
  useEffect(() => {
    if (!o?.secret || o.pending) return
    rpc('gg_whoami', { p_secret: o.secret }).then(w => {
      if (w && (w.admin !== !!o.admin || w.name !== o.name || w.username !== o.username)) update(s => { s.online = { ...s.online, name: w.name, username: w.username, admin: !!w.admin } })
    }).catch(() => {})
  }, [o?.secret])
  if (!o?.secret) return <Section title={t('Challenges')}>
    <Row icon="key" iconTint="var(--acc)" title={t('Sign in with your account code')} accessory="chevron" onClick={() => openSheet(close => <RestoreSheet close={close} />)} />
  </Section>
  return <Section title={t('Challenges')} footer={t('Your account lives on this code. Copy it somewhere safe (Notes) so a new phone or an app update never loses your name or admin role.')}>
    <Row icon="personCircle" iconTint="var(--acc)" title={o.name} subtitle={o.username ? '@' + o.username : null}
      value={o.admin ? t('Admin') : null} accessory="chevron" onClick={() => profileSheet(null)} />
    {o.admin && <Row icon="shield" iconTint="var(--orange)" title={t('Admin panel')} subtitle={t('Players, names, bonus XP and challenges')} accessory="chevron" onClick={adminSheet} />}
    <Row icon="copy" iconTint="var(--indigo)" title={t('Copy my account code')} accessory="chevron" onClick={async () => {
      try { await navigator.clipboard.writeText(o.secret); toast(t('Copied. Keep it private.')) } catch { toast(t('Could not copy')) }
    }} />
    <Row icon="key" iconTint="var(--gray, #8a94a6)" title={t('Sign in with your account code')} accessory="chevron" onClick={() => openSheet(close => <RestoreSheet close={close} />)} />
  </Section>
}

/* ------------------------------- the board ------------------------------- */

function ChallengeCard({ c, reload }) {
  const info = ONLINE_KINDS[c.kind] || ONLINE_KINDS.pushups
  const [sortBy, setSortBy] = useState('score')
  const rows = sortBy === 'streak'
    ? [...placed(c.board)].sort((a, b) => b.streak - a.streak || b.score - a.score).map((r, i) => ({ ...r, place: i + 1 }))
    : placed(c.board)
  const me = rows.find(r => r.me)
  const ended = new Date(c.ends_at) <= Date.now()
  const left = daysLeft(c.ends_at)
  const line = boardLine(c.board)
  const val = v => fmtNum(fromStored(c.kind, v))
  return <div className={'card ch gg-ch' + (ended ? ' ended' : '')}>
    <div className="row between" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 10, minWidth: 0 }}>
        <span className="lrow-i" style={{ background: 'var(--acc)' }}><Icon name={info.icon} /></span>
        <div style={{ minWidth: 0 }}>
          <div className="ch-name">{c.title}</div>
          <div className="muted small">{ended ? t('Ended') : left <= 1 ? t('Last day') : t('{0} days left', left)} · {t(c.mode === 'best' ? 'best try counts' : 'everything adds up')}</div>
        </div>
      </div>
      <button className="ch-codechip" onClick={() => shareSheet(c)} aria-label={t('Share the code')}>{c.code}<Icon name="share" /></button>
    </div>
    {line && <div className="gg-line">{t(line.key, ...line.args.map(a => typeof a === 'number' ? val(a) : a))}</div>}
    <Segmented value={sortBy} onChange={setSortBy} options={[{ value: 'score', label: t('Score') }, { value: 'streak', label: t('Days in a row') }]} />
    <ol className="ch-board gg-board">
      {rows.map(r => <li key={r.id || r.name} className={r.me ? 'me' : ''}>
        <span className={'ch-place p' + r.place}>{r.place}</span>
        <span className="ch-who">
          <button className="gg-who-n linkish" onClick={() => profileSheet(r.id)}>{r.me ? t('You') : r.name}</button>
          <span className="gg-who-s"><RankBadge xp={r.xp} small />
            {r.streak > 0 && <span className="gg-streak"><Icon name="flame" />{t('{0} days', r.streak)}</span>}
            {r.cheers > 0 && <span className="gg-cheers"><Icon name="bolt" />{r.cheers}</span>}
          </span>
        </span>
        <span className="ch-score">{sortBy === 'streak' ? <>{r.streak} <small>{t('days')}</small></> : <>{val(r.score)} <small>{t(UNIT[info.unit])}</small></>}</span>
        {!r.me && !ended && <button className="gg-cheer" aria-label={t('Cheer {0}', r.name)} onClick={async () => {
          try { await call('gg_cheer', { p_code: c.code, p_to: r.id }); toast(t('You cheered {0}!', r.name)); reload() } catch (e) { fail(e) }
        }}><Icon name="flame" /></button>}
      </li>)}
    </ol>
    {c.board.length === 1 && <div className="muted small" style={{ marginTop: 6 }}>{t('Only you so far. Share the code so friends can join.')}</div>}
    {!ended && <Button variant="primary" icon="plus" onClick={() => openSheet(close => <LogSheet c={c} close={close} onDone={reload} />)}>
      {c.kind === 'plank' ? t('Log my plank') : t('Log what I did')}
    </Button>}
    <div className="row between" style={{ marginTop: 8 }}>
      <span className="muted small">{me ? t('Today: {0}', val(me.today) + ' ' + t(UNIT[info.unit])) : ''}</span>
      <div className="row" style={{ gap: 4 }}>
        {!ended && me?.today > 0 && <Button size="sm" variant="ghost" onClick={async () => { try { await call('gg_undo', { p_code: c.code }); reload(); toast(t('Removed')) } catch (e) { fail(e) } }}>{t('Undo last')}</Button>}
        <Button size="sm" variant="ghost" className="dim" onClick={() => confirmSheet({
          title: t('Leave this challenge?'), message: t('You can join again with the code.'), confirmText: t('Leave'), danger: true,
          onConfirm: async () => { try { await call('gg_leave', { p_code: c.code }); reload() } catch (e) { fail(e) } },
        })}>{t('Leave')}</Button>
      </div>
    </div>
  </div>
}

export default function OnlineChallenges() {
  const nav = useNavigate()
  const online = useStore(s => s.S.online)
  const [me, setMe] = useState(null)
  const [list, setList] = useState(null)
  const [err, setErr] = useState(null)
  const reload = useCallback(async () => {
    if (!secretOf()) return
    const o = useStore.getState().S.online
    if (o?.pending) {
      // Picked on the first-open screen without internet: sign up now with the same choices.
      try {
        await rpc('gg_hello', { p_secret: o.secret, p_name: o.name, p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone, p_username: o.username })
        update(s => { s.online = { secret: o.secret, name: o.name, username: o.username } })
      } catch (e) {
        if (/username/.test(String(e?.message))) { update(s => { s.online = null }); toast(t(onlineError(e))) }
        else { setErr(t(onlineError(e))); return }
      }
    }
    Promise.all([call('gg_whoami'), call('gg_mine'), call('gg_my_cheers')]).then(([w, l, ch]) => {
      setMe(w ? { ...w, xp: ch?.xp ?? w.xp, cheers: ch?.cheers || [] } : null); setList(l || []); setErr(null)
      if (!w) update(s => { s.online = null })
      else if (!!w.admin !== !!useStore.getState().S.online?.admin) update(s => { s.online = { ...s.online, admin: !!w.admin } })
    }).catch(e => setErr(t(onlineError(e))))
  }, [])
  useEffect(() => { reload() }, [online?.secret, reload])

  if (!online?.secret) return <div className="card gg-hello">
    <div className="row" style={{ gap: 10, marginBottom: 8 }}>
      <span className="lrow-i" style={{ background: 'var(--orange)' }}><Icon name="trophy" /></span>
      <div className="ch-name">{t('Race your friends online')}</div>
    </div>
    <div className="muted" style={{ lineHeight: 1.5 }}>{t('Push-ups, plank, running, steps and more. Climb the ranks, keep your streak and cheer each other on. No account: just pick a name.')}</div>
    <div style={{ height: 12 }} />
    <Button variant="primary" onClick={() => openSheet(close => <NameSheet close={close} onDone={reload} />)}>{t('Pick my name')}</Button>
  </div>

  const rk = rankOf(me?.xp)
  return <>
    {me && <div className="card gg-me">
      <div className="row between">
        <div onClick={() => profileSheet(null)} style={{ cursor: 'pointer' }}><div className="muted small">{t('Signed in as')} · {t('My profile')} ›</div><b className="gg-me-n">{me.name}</b></div>
        <div className="row" style={{ gap: 6 }}>
          <RankBadge xp={me.xp} />
          {me.admin && <button className="iconbtn" onClick={adminSheet} aria-label={t('Admin panel')}><Icon name="shield" /></button>}
        </div>
      </div>
      <div className="gg-xpbar"><span style={{ width: rk.pct + '%', background: rk.color }} /></div>
      <div className="muted small">{rk.next ? t('{0} XP to {1}', fmtNum(rk.toNext), t(rk.next.key)) : t('Top rank. Legend!')}</div>
      {!!me.cheers?.length && <div className="gg-got"><Icon name="flame" /> {me.cheers.length === 1 ? t('{0} cheered you on!', me.cheers[0].from) : t('{0} and {1} more cheered you on!', me.cheers[0].from, me.cheers.length - 1)}</div>}
    </div>}
    <button className="dl-hero dl-hero-btn" onClick={() => nav('/duel')}>
      <Icon name="boxing" /><b>{t('Push-up duel')}</b><span className="muted">{t('Find an opponent or open a lobby for a friend. 1 minute, the camera counts.')}</span>
    </button>
    <div className="ch-actions">
      <button className="ch-big" onClick={() => openSheet(close => <CreateSheet close={close} onDone={reload} />)}>
        <Icon name="flag" /><b>{t('Start a challenge')}</b><span>{t('Push-ups, plank, running, steps')}</span>
      </button>
      <button className="ch-big" onClick={() => openSheet(close => <JoinSheet close={close} onDone={reload} />)}>
        <Icon name="key" /><b>{t('Join with a code')}</b><span>{t('A friend sends you 6 letters')}</span>
      </button>
    </div>
    {err && <div className="card muted">{err} <Button size="sm" variant="ghost" onClick={reload}>{t('Try again')}</Button></div>}
    {list && !list.length && !err && <div className="card muted" style={{ lineHeight: 1.5 }}>{t('No challenges yet. Start one and send the code to your friends, or join theirs.')}</div>}
    {(list || []).map(c => <ChallengeCard key={c.code} c={c} reload={reload} />)}
    <League reloadKey={list} />
  </>
}
