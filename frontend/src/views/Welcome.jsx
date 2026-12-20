// GearlyGym's first open: an animated welcome, then your name, a username picked once (only the
// admin changes either later), a little about you for the calorie and protein goals, and then the
// coach builds the weekly plan. Done once; afterwards the app opens with "Welcome back, <name>"
// (components/WelcomeBack.jsx) straight onto Home.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { todayISO, fmtNum } from '../lib/format.js'
import { energy, toKg } from '../lib/daily.js'
import { lastBW } from '../lib/history.js'
import { rpc, newSecret, onlineError, cleanUsername } from '../lib/online.js'
import Icon from '../components/Icon.jsx'
import { Button, NumberField, Segmented, TextField } from '../components/ui.jsx'

const update = (...a) => useStore.getState().update(...a)
const setGoal = (k, v) => update(s => { s.dailyGoals = { ...(s.dailyGoals || {}), [k]: v } })

// The goals to pick from, each with its calories a day worked out live.
const GOALS = [
  { id: 'fast', goal: 'lose', pace: 'fast', icon: 'flame', label: 'Lose weight faster', sub: 'About 0.7 kg a week' },
  { id: 'lose', goal: 'lose', pace: 'steady', icon: 'flame', label: 'Lose weight', sub: 'About 0.5 kg a week' },
  { id: 'easy', goal: 'lose', pace: 'easy', icon: 'heart', label: 'Lose slowly', sub: 'About 0.3 kg a week, easy to keep' },
  { id: 'keep', goal: 'keep', icon: 'target', label: 'Stay as I am', sub: 'Get fitter, same weight' },
  { id: 'gain', goal: 'gain', icon: 'arm', label: 'Build muscle', sub: 'A little more than you burn' },
]
const toast = m => useUI.getState().toast(m)

export default function Welcome() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const [step, setStep] = useState(0)
  const [name, setName] = useState(S.online?.name || user?.name || '')
  const [uname, setUname] = useState(S.online?.username || '')
  const [free, setFree] = useState(null)   // null = not checked, true / false
  const [busy, setBusy] = useState(false)
  const b = S.bodyInfo || {}
  const bw = lastBW(S)
  const [kg, setKg] = useState(bw ? bw.w : null)
  const setBody = (k, v) => update(s => { s.bodyInfo = { ...(s.bodyInfo || {}), [k]: v } })
  const clean = cleanUsername(uname)
  const already = !!S.online?.secret && !S.online?.pending
  const energyFor = g => energy({ kg: toKg(kg, S.unit), cm: b.height, age: b.age, sex: b.sex, activity: b.activity, goal: g.goal, pace: g.pace })

  // GearlyGym is used in Turkish: a copy that has not been set up yet starts in Turkish
  // (it can still be changed in Settings).
  useEffect(() => {
    if (!S.onboarded && S.lang !== 'tr') update(s => { s.lang = 'tr'; s.langAuto = false })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Is the username free? Asked a moment after typing stops.
  const timer = useRef(null)
  useEffect(() => {
    setFree(null)
    if (already || clean.length < 3) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      rpc('gg_username_free', { p_username: clean }).then(v => setFree(!!v)).catch(() => setFree(null))
    }, 400)
    return () => clearTimeout(timer.current)
  }, [clean, already])

  const finish = to => { update(s => { s.onboarded = new Date().toISOString() }); nav(to, { replace: true }) }

  const register = async () => {
    if (already) { setStep(3); return }
    setBusy(true)
    const secret = S.online?.secret || newSecret()
    try {
      await rpc('gg_hello', { p_secret: secret, p_name: name.trim(), p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone, p_username: clean })
      update(s => { s.online = { secret, name: name.trim(), username: clean } })
      setStep(3)
    } catch (e) {
      const m = String(e?.message || '')
      if (/username taken/.test(m)) { setFree(false); toast(t('That username is taken. Pick another one.')) }
      else if (/username invalid/.test(m)) toast(t('3 to 20 letters, numbers, dot or underscore.'))
      else {
        // No internet: keep the choice and sign up the next time Challenges opens.
        update(s => { s.online = { secret, name: name.trim(), username: clean, pending: true } })
        toast(t(onlineError(e)))
        setStep(3)
      }
    } finally { setBusy(false) }
  }

  const saveKg = () => {
    const n = Math.round((Number(kg) || 0) * 10) / 10
    if (n > 0 && (!bw || bw.w !== n || bw.d !== todayISO())) update(s => {
      const d = todayISO()
      const ex = s.bodyweight.find(x => x.d === d)
      if (ex) { ex.w = n; ex.t = Date.now() } else s.bodyweight.push({ d, w: n, t: Date.now() })
      s.bodyweight.sort((x, y) => (x.d < y.d ? -1 : 1))
    })
  }

  const dots = <div className="wl-dots">{[0, 1, 2, 3, 4, 5].map(i => <span key={i} className={i === step ? 'on' : i < step ? 'done' : ''} />)}</div>

  return <div className="wl">
    <div className="wl-bg" aria-hidden="true"><span /><span /><span /></div>
    {step === 0 && <div className="wl-page wl-intro" key="0">
      <div className="wl-logo"><Icon name="dumbbell" /></div>
      <p className="wl-hello">{t('Hello')} 👋</p>
      <h1 className="wl-title">GearlyGym</h1>
      <p className="wl-sub">{t('Train, eat right and race your friends. Set it up once, then every day is one tap.')}</p>
      <div className="wl-feats">
        <span><Icon name="play" />{t('Start your day')}</span>
        <span><Icon name="flame" />{t('Log food in one tap')}</span>
        <span><Icon name="trophy" />{t('Ranks with friends')}</span>
      </div>
      <div className="wl-theme">
        <span className="muted">{t('Theme')}</span>
        <Segmented value={S.theme === 'light' ? 'light' : 'dark'} onChange={v => update(s => { s.theme = v })} options={[{ value: 'dark', label: t('Dark') }, { value: 'light', label: t('Light') }]} />
      </div>
      <Button variant="primary" className="wl-go" onClick={() => setStep(1)}>{t('Let’s go')}</Button>
    </div>}

    {step === 1 && <div className="wl-page" key="1">
      {dots}
      <h2 className="wl-q">{t('What is your name?')}</h2>
      <p className="muted">{t('Your friends see it on the boards.')}</p>
      <TextField autoFocus value={name} onChange={e => setName(e.target.value)} placeholder={t('e.g. Yusuf')} maxLength={40} disabled={already} />
      <Button variant="primary" className="wl-go" disabled={!name.trim()} onClick={() => setStep(2)}>{t('Continue')}</Button>
    </div>}

    {step === 2 && <div className="wl-page" key="2">
      {dots}
      <h2 className="wl-q">{t('Pick a username')}</h2>
      <p className="muted">{t('You pick it once. After that only the admin can change it.')}</p>
      <div className="wl-at"><span>@</span>
        <input className="wl-at-in" autoFocus value={clean} onChange={e => setUname(e.target.value)} placeholder="yusuf" maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck={false} disabled={already} />
      </div>
      <div className="small wl-avail">
        {already ? t('Already yours.') : clean.length < 3 ? t('3 to 20 letters, numbers, dot or underscore.')
          : free === true ? <span className="ok"><Icon name="checkCircle" /> {t('Available')}</span>
          : free === false ? <span className="no"><Icon name="xmark" /> {t('Taken')}</span> : '…'}
      </div>
      <Button variant="primary" className="wl-go" disabled={busy || (!already && (clean.length < 3 || free === false))} onClick={register}>{busy ? t('Saving…') : t('Continue')}</Button>
      <button className="linkbtn" onClick={() => setStep(1)}>{t('Back')}</button>
    </div>}

    {step === 3 && <div className="wl-page" key="3">
      {dots}
      <h2 className="wl-q">{t('Nice to meet you, {0}!', name.trim() || S.online?.name || '')}</h2>
      <p className="muted">{t('A few numbers for your calorie and protein goals.')}</p>
      <Segmented value={b.sex || 'male'} onChange={v => setBody('sex', v)} options={[{ value: 'male', label: t('Male') }, { value: 'female', label: t('Female') }]} />
      <div style={{ height: 10 }} />
      <div className="dly-field"><span>{t('Age')}</span><NumberField value={b.age ?? null} nullable decimal={false} placeholder="22" onChange={v => setBody('age', v || null)} /><i>{t('years')}</i></div>
      <div className="dly-field"><span>{t('Height')}</span><NumberField value={b.height ?? null} nullable decimal={false} placeholder="178" onChange={v => setBody('height', v || null)} /><i>cm</i></div>
      <div className="dly-field"><span>{t('Weight')}</span><NumberField value={kg} nullable placeholder="75" onChange={setKg} /><i>{S.unit}</i></div>
      <div className="muted small" style={{ margin: '8px 0 6px' }}>{t('How active are you?')}</div>
      <Segmented value={b.activity || 1.375} onChange={v => setBody('activity', v)} options={[{ value: 1.2, label: t('Little') }, { value: 1.375, label: t('Some') }, { value: 1.55, label: t('Active') }, { value: 1.725, label: t('Very') }]} />
      <Button variant="primary" className="wl-go" onClick={() => { saveKg(); setStep(4) }}>{t('Continue')}</Button>
    </div>}

    {step === 4 && <div className="wl-page" key="4">
      {dots}
      <h2 className="wl-q">{t('What do you want?')}</h2>
      <div className="wl-goals">
        {GOALS.map(g => {
          const e = energyFor(g)
          const on = (b.goal || 'keep') === g.goal && (g.goal !== 'lose' || (b.pace || 'steady') === g.pace)
          return <button key={g.id} className={'wl-goal' + (on ? ' on' : '')} onClick={() => update(s => { s.bodyInfo = { ...(s.bodyInfo || {}), goal: g.goal, pace: g.pace || s.bodyInfo?.pace } })}>
            <Icon name={g.icon} />
            <span className="wl-goal-t"><b>{t(g.label)}</b><small>{t(g.sub)}</small></span>
            <span className="wl-goal-k">{e ? <><b>{fmtNum(e.target)}</b><small>{t('kcal a day')}</small></> : null}</span>
          </button>
        })}
      </div>
      {!energyFor(GOALS[1]) && <div className="muted small">{t('Enter your age, height and weight to see the calories.')}</div>}
      <div className="muted small" style={{ margin: '12px 0 6px' }}>{t('Your glass of water: what + adds')}</div>
      <Segmented value={S.dailyGoals?.glass ?? 250} onChange={v => setGoal('glass', v)} options={[200, 250, 330, 500].map(ml => ({ value: ml, label: fmtNum(ml) + ' ml' }))} />
      <div className="muted small" style={{ margin: '12px 0 6px' }}>{t('Water a day')}</div>
      <Segmented value={S.dailyGoals?.water ?? 2500} onChange={v => setGoal('water', v)} options={[2000, 2500, 3000, 3500].map(ml => ({ value: ml, label: fmtNum(ml / 1000) + ' L' }))} />
      <div className="muted small" style={{ marginTop: 8 }}>{t('You can change all of this later in Daily → My goals.')}</div>
      <Button variant="primary" className="wl-go" onClick={() => setStep(5)}>{t('Continue')}</Button>
    </div>}

    {step === 5 && <div className="wl-page wl-intro" key="5">
      {dots}
      <div className="wl-logo done"><Icon name="sparkles" /></div>
      <h2 className="wl-q">{t('Now your weekly plan')}</h2>
      <p className="muted">{t('Six quick questions: goal, experience, days a week, time and the equipment you have. The coach builds the plan; after that it is one tap on Start every day.')}</p>
      <Button variant="primary" className="wl-go" onClick={() => finish('/program')}>{t('Build my plan')}</Button>
      <button className="linkbtn" onClick={() => finish('/home')}>{S.program ? t('Keep my current plan') : t('Later')}</button>
    </div>}
  </div>
}
