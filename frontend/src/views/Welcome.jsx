// GearlyGym's first open: an animated hello (or a sign-in with username and password, for an
// account made on another phone). The app opens on making the account: your name, a username
// picked once (only the admin changes it later) and a password; Start makes it. Then one
// question per screen about you: sex, age, weight, height,
// how active you are. Then the goal, and the questions that goal needs (a target weight, how fast
// to lose, what a muscle or a both-at-once plan eats), how long you have trained, how many days
// and minutes, home or gym, and at home what you own, down to how many of each dumbbell. The
// water goal follows the goal. Last, the plan is prepared in front of you and Home opens.
// Done once; afterwards the app opens with "Welcome back, <name>" (components/WelcomeBack.jsx).
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { todayISO, fmtNum, DAYN } from '../lib/format.js'
import { energy, toKg, proteinTarget, waterFor, waterParts, litres } from '../lib/daily.js'
import { lastBW } from '../lib/history.js'
import { rpc, newSecret, onlineError, cleanUsername } from '../lib/online.js'
import { loginSheet, Password } from '../components/AccountLogin.jsx'
import { buildProgram, applyProgram } from '../lib/program.js'
import { GEAR, PRESETS, withItem, presetEquipment, saveMyEquipment } from '../lib/gear.js'
import { withDumbbells } from '../lib/dumbbells.js'
import { setupOf, applySetup } from '../lib/setup-sync.js'
import { helloNext } from '../components/WelcomeBack.jsx'
import Icon from '../components/Icon.jsx'
import GearlyLogo from '../components/GearlyLogo.jsx'
import { Button, NumberField, Segmented, TextField } from '../components/ui.jsx'

const update = (...a) => useStore.getState().update(...a)
const setGoal = (k, v) => update(s => { s.dailyGoals = { ...(s.dailyGoals || {}), [k]: v } })
const toast = m => useUI.getState().toast(m)

// The four goals; each asks its own follow-up questions.
const GOALS = [
  { goal: 'lose', icon: 'flame', label: 'Burn fat', sub: 'Lose weight, keep your muscle' },
  { goal: 'gain', icon: 'arm', label: 'Build muscle', sub: 'Get bigger and stronger' },
  { goal: 'recomp', icon: 'sparkles', label: 'Both: burn fat and build muscle', sub: 'A small calorie cut with strength training' },
  { goal: 'keep', icon: 'heart', label: 'Stay fit', sub: 'Same weight, more energy' },
]
const PACES = [
  { pace: 'fast', label: 'Fast', sub: 'About 0.7 kg a week' },
  { pace: 'steady', label: 'Steady', sub: 'About 0.5 kg a week' },
  { pace: 'easy', label: 'Slow and easy', sub: 'About 0.3 kg a week' },
]
const ACTIVITY = [
  { value: 1.2, label: 'Little', sub: 'Mostly sitting, little walking' },
  { value: 1.375, label: 'Some', sub: 'On my feet now and then' },
  { value: 1.55, label: 'Active', sub: 'On my feet most of the day' },
  { value: 1.725, label: 'Very', sub: 'A physical job or sport every day' },
]
const BELLS = [1, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10, 12, 12.5, 15, 17.5, 20, 22.5, 25, 30]
const HOME_GEAR = GEAR.filter(g => g.group !== 'Gym machines')
const PREP = ['Working out your calories and water', 'Coach Obez is writing your diet plan', 'Picking exercises for your equipment', 'Setting the sets and reps for your level', 'Building your week']

function Choice({ options, value, onPick }) {
  return <div className="wz-choices">
    {options.map(o => <button key={String(o.value)} className={'wz-choice' + (value === o.value ? ' on' : '')} onClick={() => onPick(o.value)}>
      {o.icon && <Icon name={o.icon} />}
      <span><b>{o.label}</b>{o.sub && <small>{o.sub}</small>}</span>
      {o.side ? <span className="wl-goal-k">{o.side}</span> : value === o.value && <Icon name="checkCircle" className="wz-ok" />}
    </button>)}
  </div>
}

function BigNumber({ value, onChange, unit, placeholder, decimal = false }) {
  return <div className="wl-big">
    <NumberField value={value} nullable decimal={decimal} placeholder={placeholder} onChange={onChange} />
    <span>{unit}</span>
  </div>
}

export default function Welcome() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const [step, setStep] = useState('intro')
  const [name, setName] = useState(S.online?.name || user?.name || '')
  const [busy, setBusy] = useState(false)
  const [uname, setUname] = useState(S.online?.username || '')
  const [free, setFree] = useState(null)   // null = not checked, true / false
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const b = S.bodyInfo || {}
  const bw = lastBW(S)
  const [kg, setKg] = useState(bw ? bw.w : null)
  const prev = S.program?.answers || {}
  const [a, setA] = useState({ level: prev.level || null, levelPick: null, days: prev.days || null, minutes: prev.minutes || null, where: null, equipment: [], bells: {} })
  const [built, setBuilt] = useState(null)
  const [prep, setPrep] = useState(0)
  const clean = cleanUsername(uname)
  const set = (k, v) => setA(x => ({ ...x, [k]: v }))
  const setBody = (k, v) => update(s => { s.bodyInfo = { ...(s.bodyInfo || {}), [k]: v } })
  const already = !!S.online?.secret && !S.online?.pending
  const goal = b.goal || null
  const kgNow = toKg(kg, S.unit)
  const energyFor = (g, p) => energy({ kg: kgNow, cm: b.height, age: b.age, sex: b.sex, activity: b.activity, goal: g, pace: p })
  const hasBells = a.where === 'home' && a.equipment.includes('dumbbell')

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

  // The screens in order; the ones a goal or a choice does not need are left out.
  const order = ['intro', ...(already ? [] : ['account']), 'sex', 'age', 'weight', 'height', 'activity', 'goal',
    ...(goal && goal !== 'keep' ? ['target'] : []),
    ...(goal === 'lose' ? ['pace'] : goal === 'gain' || goal === 'recomp' ? ['fuel'] : []),
    'level', 'days', 'minutes', 'where', ...(a.where === 'home' ? ['gear'] : []), ...(hasBells ? ['bells'] : []),
    'water', 'build']
  const at = Math.max(0, order.indexOf(step))
  const go = k => { setStep(k); window.scrollTo?.(0, 0) }
  const next = () => go(order[Math.min(order.length - 1, at + 1)])
  const back = () => go(order[Math.max(0, at - 1)])
  // A tap on a choice saves it and moves on by itself, a moment later so the pick shows.
  // The next screen is worked out then, since the choice can add or drop screens.
  const pickThen = fn => v => { fn(v); setTimeout(() => setStep(cur => (cur === step ? '>' + step : cur)), 180) }
  useEffect(() => {
    if (!step.startsWith('>')) return
    const from = order.indexOf(step.slice(1))
    go(order[Math.min(order.length - 1, from + 1)])
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  // The account: made on the server with the name, the username and the password, all at once.
  const register = async () => {
    if (already) { next(); return }
    if (pw !== pw2) { toast(t('The two passwords are not the same')); return }
    setBusy(true)
    const secret = S.online?.secret || newSecret()
    try {
      await rpc('gg_hello', { p_secret: secret, p_name: name.trim(), p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone, p_username: clean })
      await rpc('gg_secure', { p_secret: secret, p_username: null, p_password: pw })
      update(s => { s.online = { secret, name: name.trim(), username: clean, secured: true } })
      setPw(''); setPw2('')
      next()
    } catch (e) {
      const m = String(e?.message || '')
      if (/username taken/.test(m)) { setFree(false); toast(t('That username is taken. Pick another one.')) }
      else if (/username invalid/.test(m)) toast(t('3 to 20 letters, numbers, dot or underscore.'))
      else toast(t('An internet connection is needed to make your account.'))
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

  // The goal (and losing, its pace) sets the water goal too: more water the harder you cut.
  const chooseGoal = (g, p) => update(s => {
    const pace = p || s.bodyInfo?.pace || 'steady'
    s.bodyInfo = { ...(s.bodyInfo || {}), goal: g, pace }
    s.dailyGoals = { ...(s.dailyGoals || {}), water: waterFor(kgNow, g, pace) }
  })

  const equipmentFor = where => (where === 'home' ? a.equipment : presetEquipment(PRESETS.find(p => p.key === 'gym')))
  const bellWeights = Object.keys(a.bells).map(Number).filter(w => a.bells[w] > 0).sort((x, y) => x - y)
  const addBell = (w, d) => set('bells', { ...a.bells, [w]: Math.max(0, Math.min(6, (a.bells[w] || 0) + d)) })

  // The plan: prepared in front of you a line at a time, then saved.
  useEffect(() => {
    if (step !== 'build' || built) return
    if (prep < PREP.length) { const tm = setTimeout(() => setPrep(p => p + 1), 650); return () => clearTimeout(tm) }
    const equipment = equipmentFor(a.where)
    const answers = { goal: goal || 'keep', level: a.level || 'new', days: a.days || 3, minutes: a.minutes || 45, equipment, dumbbells: hasBells ? bellWeights : [], where: a.where, extra: 0, kg: kgNow, height: b.height || null, age: b.age || null }
    const plan = buildProgram(answers, 1, undefined, t)
    update(s => {
      saveMyEquipment(s, equipment, t('My equipment'))
      if (hasBells) { s.dumbbells = withDumbbells(s, bellWeights); s.dumbbellCounts = { ...a.bells } }
      applyProgram(s, answers, plan, todayISO())
    })
    setBuilt(plan)
  }, [step, prep, built]) // eslint-disable-line react-hooks/exhaustive-deps

  // The answers go with the account, so a sign-in on another phone skips the questions.
  const finish = () => {
    update(s => { s.onboarded = new Date().toISOString() })
    const st = useStore.getState().S
    if (st.online?.secret) rpc('gg_setup_save', { p_secret: st.online.secret, p_setup: setupOf(st) }).catch(() => {})
    helloNext('new')
    nav('/home', { replace: true })
  }
  // Signed in: the saved answers come back and Home opens; an account without them answers once.
  const signedIn = acct => {
    setName(acct.name); setUname(acct.username || '')
    if (acct.setup && typeof acct.setup === 'object') {
      update(s => { applySetup(s, acct.setup, t) })
      helloNext('back')
      nav('/home', { replace: true })
    } else go('sex')
  }

  const head = (q, sub) => <>
    <div className="wz-progress wl-prog"><span style={{ width: ((at + 1) / order.length * 100) + '%' }} /></div>
    <h2 className="wl-q">{q}</h2>
    {sub && <p className="muted">{sub}</p>}
  </>
  const foot = (ok = true, label = t('Continue'), onGo = next) => <>
    <Button variant="primary" className="wl-go" disabled={!ok} onClick={onGo}>{label}</Button>
    <button className="linkbtn" onClick={back}>{t('Back')}</button>
  </>
  const backOnly = <button className="linkbtn" onClick={back}>{t('Back')}</button>
  const kcal = en => (en ? <><b>{fmtNum(en.target)}</b><small>{t('kcal a day')}</small></> : null)
  const e = goal ? energyFor(goal, b.pace) : null
  const who = name.trim() || S.online?.name || ''

  return <div className="wl">
    <div className="wl-bg" aria-hidden="true"><span /><span /><span /></div>

    {step === 'intro' && <div className="wl-page wl-intro" key="intro">
      <div className="wl-logo wl-mark"><GearlyLogo size={84} /></div>
      <p className="wl-hello">{t('Hello')} 👋</p>
      <h1 className="wl-title">GearlyGym</h1>
      <p className="wl-sub">{already ? t('Welcome back, {0}!', name || S.online?.name || '') : t('Your plan, your meals and your friends in one place.')}</p>
      <div className="wl-theme">
        <span className="muted">{t('Theme')}</span>
        <Segmented value={S.theme === 'light' ? 'light' : 'dark'} onChange={v => update(s => { s.theme = v })} options={[{ value: 'dark', label: t('Dark') }, { value: 'light', label: t('Light') }]} />
      </div>
      {already ? <Button variant="primary" className="wl-go" onClick={next}>{t('Start')}</Button> : <div className="wl-two">
        <Button variant="primary" className="wl-go" onClick={next}>{t('New user')}</Button>
        <Button className="wl-go wl-in" onClick={() => loginSheet(signedIn)}>{t('Sign in')}</Button>
      </div>}
    </div>}

    {step === 'account' && <div className="wl-page wl-intro" key="account">
      {head(t('Create your account'), t('Your name, a username and a password. Then a few questions, and your plan is ready.'))}
      <div className="wl-form">
        <TextField value={name} onChange={ev => setName(ev.target.value)} placeholder={t('Your name')} maxLength={40} autoComplete="given-name" />
        <div className="wl-at"><span>@</span>
          <input className="wl-at-in" value={clean} onChange={ev => setUname(ev.target.value)} placeholder={t('username')} maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" />
        </div>
        <div className="small wl-avail">
          {clean.length < 3 ? t('3 to 20 letters, numbers, dot or underscore.')
            : free === true ? <span className="ok"><Icon name="checkCircle" /> {t('Available')}</span>
            : free === false ? <span className="no"><Icon name="xmark" /> {t('Taken')}</span> : '…'}
        </div>
        <Password value={pw} onChange={setPw} placeholder={t('Password (at least 6 characters)')} autoComplete="new-password" />
        <Password value={pw2} onChange={setPw2} placeholder={t('Password again')} autoComplete="new-password" />
      </div>
      {foot(!(busy || !name.trim() || clean.length < 3 || free === false || pw.length < 6 || !pw2), busy ? t('Saving…') : t('Start'), register)}
    </div>}

    {step === 'sex' && <div className="wl-page" key="sex">
      {head(t('Nice to meet you, {0}!', who), t('A few questions, one at a time. They make your calories and your plan fit you.'))}
      <Choice value={b.sex || null} onPick={pickThen(v => setBody('sex', v))} options={[{ value: 'male', icon: 'personCircle', label: t('Male') }, { value: 'female', icon: 'personCircle', label: t('Female') }]} />
      {backOnly}
    </div>}

    {step === 'age' && <div className="wl-page" key="age">
      {head(t('How old are you?'))}
      <BigNumber value={b.age ?? null} onChange={v => setBody('age', v || null)} unit={t('years')} placeholder="22" />
      {foot(!!b.age)}
    </div>}

    {step === 'weight' && <div className="wl-page" key="weight">
      {head(t('How much do you weigh?'), t('Each weekend you are asked again, so your plan follows you.'))}
      <BigNumber value={kg} onChange={setKg} unit={S.unit} placeholder="75" decimal />
      {foot(!!kg, t('Continue'), () => { saveKg(); next() })}
    </div>}

    {step === 'height' && <div className="wl-page" key="height">
      {head(t('How tall are you?'))}
      <BigNumber value={b.height ?? null} onChange={v => setBody('height', v || null)} unit="cm" placeholder="178" />
      {foot(!!b.height)}
    </div>}

    {step === 'activity' && <div className="wl-page" key="activity">
      {head(t('How active are you during the day?'), t('Not counting your workouts.'))}
      <Choice value={b.activity || null} onPick={pickThen(v => setBody('activity', v))} options={ACTIVITY.map(x => ({ value: x.value, label: t(x.label), sub: t(x.sub) }))} />
      {backOnly}
    </div>}

    {step === 'goal' && <div className="wl-page" key="goal">
      {head(t('What do you want?'))}
      <Choice value={goal} onPick={pickThen(g => chooseGoal(g))} options={GOALS.map(g => ({ value: g.goal, icon: g.icon, label: t(g.label), sub: t(g.sub), side: kcal(energyFor(g.goal, 'steady')) }))} />
      {backOnly}
    </div>}

    {step === 'target' && <div className="wl-page" key="target">
      {head(t('What weight do you want to reach?'), goal === 'lose' ? t('We follow it every weekend. You can skip it.') : t('Muscle adds weight slowly. You can skip it.'))}
      <BigNumber value={S.targetW ?? null} onChange={v => update(s => { s.targetW = v || null })} unit={S.unit} placeholder={kg ? String(Math.round(goal === 'lose' ? kg * 0.9 : kg * 1.05)) : '70'} decimal />
      {foot(true, S.targetW ? t('Continue') : t('Skip'))}
    </div>}

    {step === 'pace' && <div className="wl-page" key="pace">
      {head(t('How fast do you want to lose it?'), t('Faster means fewer calories and more water.'))}
      <Choice value={b.pace || null} onPick={pickThen(p => chooseGoal('lose', p))} options={PACES.map(p => ({
        value: p.pace, label: t(p.label), sub: t(p.sub) + ' · ' + t('{0} L of water', fmtNum(waterFor(kgNow, 'lose', p.pace) / 1000)), side: kcal(energyFor('lose', p.pace)),
      }))} />
      {backOnly}
    </div>}

    {step === 'fuel' && <div className="wl-page" key="fuel">
      {head(goal === 'gain' ? t('To build muscle you eat a little more') : t('To do both you eat a little less, with lots of protein'),
        goal === 'gain' ? t('Heavier weights and fewer reps, and enough food to grow.') : t('Strength training keeps your muscle while the fat goes.'))}
      <div className="wl-fuel">
        <div><b>{e ? fmtNum(e.target) : '–'}</b><small>{t('kcal a day')}</small></div>
        <div><b>{fmtNum(proteinTarget(kgNow, goal) || 0)} g</b><small>{t('Protein')}</small></div>
        <div><b>{fmtNum(waterFor(kgNow, goal) / 1000)} L</b><small>{t('Water')}</small></div>
      </div>
      {foot()}
    </div>}

    {step === 'level' && <div className="wl-page" key="level">
      {head(t('How much have you trained before?'), t('The plan starts where you are.'))}
      <Choice value={a.levelPick} onPick={pickThen(v => setA(x => ({ ...x, levelPick: v, level: v === 'back' ? 'new' : v })))} options={[
        { value: 'new', icon: 'sunrise', label: t('Never, I am just starting'), sub: t('Simple moves, learning the form first') },
        { value: 'back', icon: 'repeat', label: t('I used to train, then stopped'), sub: t('An easy return, then up again') },
        { value: 'some', icon: 'figureStrength', label: t('A few months'), sub: t('I know the basic moves') },
        { value: 'exp', icon: 'trophy', label: t('A year or more'), sub: t('I train regularly') },
      ]} />
      {backOnly}
    </div>}

    {step === 'days' && <div className="wl-page" key="days">
      {head(t('How many days a week can you train?'))}
      <Choice value={a.days} onPick={pickThen(v => set('days', v))} options={[2, 3, 4, 5, 6].map(d => ({
        value: d, label: t('{0} days', d), sub: d === 3 ? t('Best to start with') : d <= 2 ? t('The minimum that works') : d >= 5 ? t('For when you have the time') : null,
      }))} />
      {backOnly}
    </div>}

    {step === 'minutes' && <div className="wl-page" key="minutes">
      {head(t('How long is one workout?'))}
      <Choice value={a.minutes} onPick={pickThen(v => set('minutes', v))} options={[
        { value: 30, icon: 'timer', label: t('About 30 minutes'), sub: t('4 exercises') },
        { value: 45, icon: 'timer', label: t('About 45 minutes'), sub: t('5 exercises') },
        { value: 60, icon: 'timer', label: t('An hour'), sub: t('6 exercises') },
      ]} />
      {backOnly}
    </div>}

    {step === 'where' && <div className="wl-page" key="where">
      {head(t('Where do you train?'))}
      <Choice value={a.where} onPick={pickThen(v => set('where', v))} options={[
        { value: 'home', icon: 'house', label: t('At home'), sub: t('With what I have at home') },
        { value: 'gym', icon: 'dumbbell', label: t('At the gym'), sub: t('I have a gym membership') },
        { value: 'both', icon: 'repeat', label: t('Both'), sub: t('The gym, and home when I can’t go') },
      ]} />
      {backOnly}
    </div>}

    {step === 'gear' && <div className="wl-page" key="gear">
      {head(t('What do you have at home?'), t('Tap everything you can use. Nothing ticked means body-weight exercises only.'))}
      {HOME_GEAR.map(g => <div key={g.group}>
        <div className="dly-slot-t">{t(g.group)}</div>
        <div className="gear-grid">{g.items.map(i => {
          const on = i.eq.every(x => a.equipment.includes(x))
          return <button key={i.key} className={'gear-tile' + (on ? ' on' : '')} aria-pressed={on} onClick={() => set('equipment', withItem(a.equipment, i, !on))}>
            <Icon name={i.icon} /><span>{t(i.label)}</span>{on && <Icon name="check" className="gear-ok" />}
          </button>
        })}</div>
      </div>)}
      {foot()}
    </div>}

    {step === 'bells' && <div className="wl-page" key="bells">
      {head(t('Which dumbbells do you have?'), t('Tap a weight once for each dumbbell you have. A single one is fine too.'))}
      <div className="wz-bells">
        {BELLS.map(w => {
          const n = a.bells[w] || 0
          return <div key={w} className={'wl-bell' + (n ? ' on' : '')}>
            <button className="wl-bell-w" onClick={() => addBell(w, 1)}>{fmtNum(w)} kg{n ? <span className="wl-bell-n">×{n}</span> : null}</button>
            {n > 0 && <button className="wl-bell-minus" aria-label={t('Remove one')} onClick={() => addBell(w, -1)}><Icon name="minus" /></button>}
          </div>
        })}
      </div>
      {foot(bellWeights.length > 0)}
    </div>}

    {step === 'water' && (() => {
      const wp = waterParts(kgNow, goal, b.pace)
      const cur = S.dailyGoals?.water ?? wp.total
      const glass = S.dailyGoals?.glass ?? 250
      const bump = d => setGoal('water', Math.min(6000, Math.max(1000, cur + d)))
      return <div className="wl-page" key="water">
        {head(t('Water'), t('Worked out from your weight and your goal.'))}
        <div className="wl-water">
          <div className="wl-water-k">{cur === wp.total ? t('Recommended for you') : t('Your water goal')}</div>
          <div className="wl-water-row">
            <button className="wl-water-b" onClick={() => bump(-250)} aria-label={t('Less water')}><Icon name="minus" /></button>
            <div className="wl-water-n"><b>{litres(cur)}</b><span>L</span></div>
            <button className="wl-water-b" onClick={() => bump(250)} aria-label={t('More water')}><Icon name="plus" /></button>
          </div>
          <div className="wl-water-g">{t('About {0} glasses of {1} ml', Math.round(cur / glass), fmtNum(glass))}</div>
          <div className="wl-water-why">
            {wp.kg ? <span>{t('{0} kg × 33 ml = {1} L', fmtNum(Math.round(wp.kg)), litres(wp.base))}</span> : <span>{t('Without your weight: {0} L', litres(wp.base))}</span>}
            {wp.bonus > 0 && <span>{goal === 'lose' ? t('+{0} L while you lose weight', litres(wp.bonus)) : t('+{0} L for your training', litres(wp.bonus))}</span>}
            <span>{t('Rounded to a quarter litre: {0} L', litres(wp.total))}</span>
          </div>
          {cur !== wp.total && <button className="linkbtn small" onClick={() => setGoal('water', wp.total)}>{t('Back to the recommended {0} L', litres(wp.total))}</button>}
        </div>
        <div className="muted small" style={{ margin: '16px 0 6px' }}>{t('Your glass: + adds this much')}</div>
        <Segmented value={glass} onChange={v => setGoal('glass', v)} options={[200, 250, 330, 500].map(ml => ({ value: ml, label: fmtNum(ml) + ' ml' }))} />
        <div className="muted small" style={{ marginTop: 8 }}>{t('You can change all of this later in Daily → My goals.')}</div>
        {foot(true, t('Build my plan'))}
      </div>
    })()}

    {step === 'build' && <div className="wl-page wl-intro" key="build">
      {!built ? <>
        <div className="wl-spin" aria-hidden="true" />
        <h2 className="wl-q">{t('Preparing your plan…')}</h2>
        <ul className="wl-prep">
          {PREP.map((p, i) => <li key={p} className={i < prep ? 'done' : i === prep ? 'now' : ''}><Icon name={i < prep ? 'checkCircle' : 'dot'} />{t(p)}</li>)}
        </ul>
      </> : <>
        <div className="wl-logo done"><Icon name="checkCircle" /></div>
        <h2 className="wl-q">{t('Your plan is ready, {0}!', who)}</h2>
        <p className="muted">{t('{0} days a week. Every day, Start opens that day’s workout.', built.summary.days)}</p>
        {!!built.summary.why?.length && <ul className="wl-why">{built.summary.why.map(([k, ...args]) => <li key={k}><Icon name="sparkles" />{t(k, ...args)}</li>)}</ul>}
        <div className="wl-week">
          {built.schedule.map(([day, id]) => {
            const r = built.routines.find(x => x.id === id)
            return <div key={day} className="wl-day"><b>{t(DAYN[day])}</b><span>{r.name}</span><small className="muted">{t('{0} exercises', r.ex.length)}</small></div>
          })}
        </div>
        <Button variant="primary" className="wl-go" onClick={finish}>{t('Let’s go')}</Button>
      </>}
    </div>}
  </div>
}
