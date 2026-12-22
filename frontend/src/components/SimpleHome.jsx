// GearlyGym's Home: only what you need each day, in plain words. The coach on top (set up a program,
// or its check-ins), today's workout, today's weigh-in and goal, then water, calories, steps and
// the weekly streak as tiles, each a tap away from its detail. The classic Home (views/Home.jsx)
// is still there: Settings → Look & Home → Classic home.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, dateLocale } from '../lib/i18n.js'
import { fmtNum, todayISO } from '../lib/format.js'
import { effectiveRoutines, effectiveRoutineIds, lastBW, streakWeeks } from '../lib/history.js'
import { weekTally } from '../lib/queue.js'
import { dayOf, foodTotals, goalsOf, toKg, withDay, shiftIso, glassOf, litres } from '../lib/daily.js'
import { reviewDue, nextCheck, buildProgram, applyProgram } from '../lib/program.js'
import { leftToday, todayScore, motivation, weighInDue, weeklyChange, pastReminder } from '../lib/today.js'
import { beginWorkout, bwSheet, goalSheet } from '../sheets.jsx'
import { foodSheet } from '../views/Daily.jsx'
import Icon from './Icon.jsx'
import { Button, Check } from './ui.jsx'
import QuickFoods from './QuickFoods.jsx'
import { walkSheet } from './WalkSheet.jsx'
import { rpc, mergeSteps, fromDay } from '../lib/online.js'
import GetTheApp from './GetTheApp.jsx'
import ObezHoca from './ObezHoca.jsx'
import Flame from './Flame.jsx'
import { withVisit, visitStreak } from '../lib/visits.js'
import { MOBILE } from '../lib/mobile.js'
import { tappable } from '../lib/use-sheet-keyboard.js'

const update = (...a) => useStore.getState().update(...a)
const toast = m => useUI.getState().toast(m)
const editDay = (iso, mut) => update(s => { s.daily = withDay(s.daily, iso, mut) })

// The coach's line: set it up, a check-in question, or where the program stands.
function CoachCard({ S, nav }) {
  const p = S.program
  const today = todayISO()
  if (!p) return <div className="card sh-coach" {...tappable(() => nav('/program'))}>
    <div className="sh-coach-ic"><Icon name="sparkles" /></div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="sh-coach-t">{t('Let the coach build your program')}</div>
      <div className="muted small">{t('A few questions, 2 minutes. It uses only the equipment you have.')}</div>
    </div>
    <Icon name="chevronRight" className="chev" />
  </div>
  const due = reviewDue(p, today)
  const rebuild = (given, phase, extraOpts = {}) => {
    const st = useStore.getState().S, bw = lastBW(st)
    const answers = { ...given, kg: bw ? toKg(bw.w, st.unit) : given.kg ?? null, height: st.bodyInfo?.height ?? given.height ?? null, age: st.bodyInfo?.age ?? given.age ?? null }
    const built = buildProgram(answers, phase, undefined, t)
    update(s => { applyProgram(s, answers, built, today, { phase, start: p.start, ...extraOpts }) })
    toast(t('Your program is ready'))
  }
  const snooze = () => update(s => { s.program = { ...s.program, snoozeUntil: shiftIso(today, 14) } })
  if (due) return <div className="card sh-coach ask">
    <div className="sh-coach-ic"><Icon name="sparkles" /></div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="sh-coach-t">{due.kind === 'refresh' ? t('Ten weeks done. Shall we refresh your program?') : t('Six months in. Ready for the next stage?')}</div>
      <div className="muted small">{due.kind === 'refresh' ? t('A new program with one more exercise and a bit more work, so you keep making progress.') : t('Go from {0} to {1} days a week, with each muscle group on its own day.', due.from, due.days)}</div>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <Button size="sm" variant="primary" onClick={() => due.kind === 'refresh'
          ? rebuild(p.answers, (p.phase || 1) + 1)
          : rebuild({ ...p.answers, days: due.days }, (p.phase || 1) + 1, { leveledUp: true })}>{t('Yes, do it')}</Button>
        <Button size="sm" variant="ghost" onClick={snooze}>{t('Later')}</Button>
      </div>
    </div>
  </div>
  const nc = nextCheck(p)
  return <div className="card sh-coach ask">
    <div className="sh-coach-ic"><Icon name="sparkles" /></div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="sh-coach-t">{t('Your plan: {0} days a week, stage {1}', p.answers?.days || 3, p.phase || 1)}</div>
      <div className="muted small">{nc ? t('Next check-in on {0}', new Date(nc + 'T12:00:00').toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' })) : ''}</div>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <Button size="sm" variant="tinted" icon="plus" onClick={e => { e.stopPropagation(); rebuild({ ...p.answers, extra: (p.answers?.extra || 0) + 1 }, p.phase || 1) }}>{t('More exercises')}</Button>
        <Button size="sm" variant="ghost" onClick={e => { e.stopPropagation(); nav('/program') }}>{t('Change')}</Button>
      </div>
    </div>
  </div>
}

// The evening reminder: the time Home starts saying what is left, and how to have the iPhone
// itself remind you then (a web app cannot post a notification while it is closed).
function ReminderSheet({ close }) {
  const time = useStore(s => s.S.reminderTime) || '21:00'
  return <>
    <h3>{t('Evening reminder')}</h3>
    <div className="muted small" style={{ marginBottom: 10 }}>{t('From this time Home shows what is still left today, on top.')}</div>
    <div className="dly-field"><span>{t('Time')}</span>
      <input type="time" className="g-time" value={time} onChange={e => update(s => { s.reminderTime = e.target.value || null })} /><i /></div>
    <div className="g-lbl" style={{ margin: '14px 0 6px' }}>{t('Get a notification on your iPhone (once)')}</div>
    <ol className="walk-help small">
      <li>{t('Shortcuts app → Automation → + → Time of Day: {0}, Daily.', time)}</li>
      <li>{t('Choose "Run Immediately".')}</li>
      <li>{t('Add "Show Notification" with: GearlyGym: what is left today?')}</li>
    </ol>
    <div className="muted small">{t('Every evening your phone reminds you; open GearlyGym and the list shows exactly what is missing.')}</div>
    <div style={{ height: 12 }} />
    <Button variant="primary" onClick={close}>{t('Done')}</Button>
  </>
}
const reminderSheet = () => useUI.getState().openSheet(close => <ReminderSheet close={close} />)

const LEFT_ICON = { workout: 'dumbbell', habit: 'checkCircle', steps: 'steps', water: 'cloud', protein: 'bolt' }
const LEFT_TINT = { workout: 'var(--acc)', habit: 'var(--teal)', steps: 'var(--teal)', water: 'var(--blue)', protein: 'var(--pink)' }

// Steps the iPhone Shortcut sent (lib/online.js) come in when Home opens or comes back to view.
export function syncSteps() {
  const secret = useStore.getState().S.online?.secret
  if (!secret || typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve([])
  return rpc('gg_steps_get', { p_secret: secret, p_from: fromDay(7) }).then(sent => {
    let changed = []
    update(s => { const r = mergeSteps(s.daily, sent, withDay); s.daily = r.daily; changed = r.changed })
    return changed
  }).catch(() => [])
}

export default function SimpleHome() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const today = todayISO()
  const now = new Date()
  const day = dayOf(S, today)
  const bw = lastBW(S)
  const kg = bw ? toKg(bw.w, S.unit) : null
  const goals = goalsOf(S, kg)
  const eaten = foodTotals(day.food)
  const water = Number(day.water) || 0
  const steps = Number(day.steps) || 0
  const routines = effectiveRoutines(S, today)
  const doneToday = S.workouts.some(w => w.d === today)
  const workout = { due: routines.length > 0, done: doneToday, active: !!S.active }
  const left = leftToday({ S, iso: today, goals, workout })
  const score = todayScore({ S, iso: today, goals, workout })
  const { done: wkDone, planned: wkPlanned } = weekTally(S, today)
  const streak = streakWeeks(S)
  const [mKey, ...mArgs] = motivation({ score, streak, workoutDone: doneToday, hour: now.getHours(), seed: Math.floor(now.getTime() / 864e5) })
  const askWeight = weighInDue(S.bodyweight, today)
  const change = weeklyChange(S.bodyweight)
  const toGo = S.targetW && bw ? Math.abs(S.targetW - bw.w) : null
  const remindAt = S.reminderTime || '21:00'
  const evening = pastReminder(remindAt, now)
  const nEx = routines.reduce((n, r) => n + r.ex.length, 0)
  const hasOnline = !!S.online?.secret
  // Today counts for the flame as soon as Home opens.
  useEffect(() => { if (!(S.visits || []).includes(today)) useStore.getState().update(s => { s.visits = withVisit(s.visits, today) }) }, [today]) // eslint-disable-line react-hooks/exhaustive-deps
  const flame = visitStreak(S.visits, today)
  // GearlyGym shows the exercise animation big; once, for a phone set up with the small picture.
  useEffect(() => { if (import.meta.env.VITE_PERSONAL === '1' && !S.gifFull) useStore.getState().update(s => { s.gifSize = 'full'; s.gifFull = true }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // A duel that waits on you (a match found, a friend's lobby): asked every few seconds.
  const [duel, setDuel] = useState(null)
  useEffect(() => {
    const on = useStore.getState().S.online
    if (!on?.secret || on.pending) return
    let alive = true
    const ask = () => document.visibilityState === 'visible' && rpc('gg_duel_mine', { p_secret: on.secret })
      .then(d => { if (alive) setDuel(d && ['accept', 'ready', 'live'].includes(d.state) ? d : null) }).catch(() => {})
    ask()
    const i = setInterval(ask, 6000)
    return () => { alive = false; clearInterval(i) }
  }, [hasOnline])
  // An account the admin deleted: forget it here too, so the setup opens again for a new one.
  useEffect(() => {
    const on = useStore.getState().S.online
    if (!on?.secret || on.pending) return
    rpc('gg_whoami', { p_secret: on.secret }).then(me => {
      if (me === null) useStore.getState().update(s => { s.online = null; s.onboarded = null })
      else if (me && !!me.admin !== !!useStore.getState().S.online?.admin) useStore.getState().update(s => { s.online = { ...s.online, admin: !!me.admin } })
    }).catch(() => { /* offline: keep it */ })
  }, [hasOnline])
  useEffect(() => {
    if (!hasOnline) return
    syncSteps()
    const onShow = () => { if (document.visibilityState === 'visible') syncSteps() }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [hasOnline])

  // Start: whatever today asks for next. A workout starts guided (one exercise at a time),
  // using today's weigh-in if there is one; no program yet opens the coach; otherwise a walk.
  const go = S.active ? { label: t('Resume workout'), sub: S.active.name, icon: 'play', run: () => nav('/workout') }
    : workout.due && !doneToday ? { label: t('Start'), sub: t('{0} · {1} exercises, guided step by step', routines.map(r => r.name).join(' + '), nEx), icon: 'play',
      run: () => beginWorkout(effectiveRoutineIds(S, today), bw?.d === today ? bw.w : null, { view: 'focus' }) }
    : !S.program && !S.routines.length ? { label: t('Set up my plan'), sub: t('A few questions, 2 minutes, then it is one tap every day'), icon: 'sparkles', run: () => nav('/program') }
    : steps < goals.steps ? { label: t('Go for a walk'), sub: doneToday ? t('Workout done. {0} steps to your goal.', fmtNum(goals.steps - steps)) : t('Rest day. {0} steps to your goal.', fmtNum(goals.steps - steps)), icon: 'figureRun', run: () => walkSheet() }
    : null

  const act = item => {
    if (item.kind === 'workout') go?.run()
    else if (item.kind === 'habit') editDay(today, d => { d.done = { ...(d.done || {}), [item.id]: true } })
    else if (item.kind === 'steps') walkSheet()
    else if (item.kind === 'water') editDay(today, d => { d.water = (Number(d.water) || 0) + glassOf(S) })
    else if (item.kind === 'protein') foodSheet(today)
  }
  const leftText = item => item.kind === 'workout' ? (item.active ? t('Finish the workout') : t('Workout: {0}', routines.map(r => r.name).join(' + ')))
    : item.kind === 'habit' ? item.name
    : item.kind === 'steps' ? t('{0} more steps', fmtNum(item.left))
    : item.kind === 'water' ? t('{0} L more water', litres(item.left))
    : t('{0} g more protein', fmtNum(item.left))
  const leftBtn = item => item.kind === 'water' ? t('+ Glass') : item.kind === 'workout' ? t('Start') : item.kind === 'steps' ? t('Steps') : item.kind === 'protein' ? t('Food') : null

  const R = 46, C = 2 * Math.PI * R

  return <div className="narrow sh">
    <div className="hdr">
      <div><h1>{S.online?.name || user?.name ? t('Hi {0}', S.online?.name || user.name) : t('Hello')}</h1><div className="sub">{now.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' })}</div></div>
      {/* top right: a push-up duel, the settings now live under Profile */}
      <span className="sh-hdr-r"><span className="sh-flame" title={t('{0} days in a row', flame)}><Flame days={flame} size={22} /></span>
      <button className="sh-duel" onClick={() => nav('/duel')} aria-label={t('Push-up duel')}><Icon name="boxing" /><span>{t('Duel')}</span></button></span>
    </div>
    {duel && <button className="card sh-duel-note" onClick={() => nav('/duel')}>
      <Icon name="boxing" /><span><b>{duel.state === 'accept' ? t('Match found! Tap to be ready.') : t('A duel is waiting for you')}</b>
      <small>{duel[duel.me === 'a' ? 'b' : 'a']?.name || ''}</small></span><Icon name="chevronRight" />
    </button>}

    {/* Today: a word to keep going, how much of the day is done, and the Start button */}
    <div className="card g-hero">
      <div className="g-hero-top">
        <div className="g-ring" aria-label={t('{0}% of today done', score.pct)}>
          <svg width="108" height="108" viewBox="0 0 108 108" aria-hidden="true">
            <circle cx="54" cy="54" r={R} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="9" />
            <circle cx="54" cy="54" r={R} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - score.pct / 100)} transform="rotate(-90 54 54)" style={{ transition: 'stroke-dashoffset .6s' }} />
          </svg>
          <div className="g-ring-v">{score.total ? score.pct + '%' : '–'}<small>{t('today')}</small></div>
        </div>
        <div className="g-hero-txt">
          <div className="g-hero-m">{t(mKey, ...mArgs)}</div>
          <div className="g-hero-s">{streak ? t('{0} week streak · {1} of {2} this week', streak, wkDone, wkPlanned || '–') : t('{0} of {1} this week', wkDone, wkPlanned || '–')}</div>
        </div>
      </div>
      {go ? <button className="g-go" onClick={go.run}>
        <span className="g-go-ic"><Icon name={go.icon} /></span>
        <span className="g-go-t"><b>{go.label}</b><small>{go.sub}</small></span>
        <Icon name="chevronRight" />
      </button> : <div className="g-go done"><span className="g-go-ic"><Icon name="checkCircle" /></span><span className="g-go-t"><b>{t('All done for today')}</b><small>{t('Rest well, see you tomorrow.')}</small></span></div>}
    </div>

    {/* What is left today; from the reminder time on it says so */}
    {left.length > 0 && <div className={'card g-left' + (evening ? ' late' : '')}>
      <div className="row between" style={{ marginBottom: 4 }}>
        <h2 style={{ margin: 0 }}>{evening ? t('It is {0}: {1} things left', remindAt, left.length) : t('Left today')}</h2>
        <button className="iconbtn" style={{ width: 30, height: 30, fontSize: 14 }} onClick={reminderSheet} aria-label={t('Evening reminder')}><Icon name="bell" /></button>
      </div>
      {left.map(item => <div key={item.kind + (item.id || '')} className="g-left-row">
        <span className="lrow-i" style={{ background: LEFT_TINT[item.kind] }}><Icon name={LEFT_ICON[item.kind]} /></span>
        <span className="g-left-n">{leftText(item)}</span>
        {item.kind === 'habit' ? <Check checked={false} onChange={() => act(item)} label={item.name} />
          : <Button size="sm" variant={item.kind === 'workout' ? 'primary' : 'tinted'} onClick={() => act(item)}>{leftBtn(item)}</Button>}
      </div>)}
    </div>}

    <CoachCard S={S} nav={nav} />

    {/* Food: one tap on a food logs it */}
    <ObezHoca hour={now.getHours()} goal={S.bodyInfo?.goal || null} eaten={eaten} goals={goals} water={water} steps={steps}
      workoutDue={workout.due} workoutDone={doneToday} allDone={score.total > 0 && score.pct >= 100} seed={Math.floor(now.getTime() / 36e5)} />
    <div className="card g-food">
      <div className="row between">
        <h2 style={{ margin: 0 }}>{t('What did you eat?')}</h2>
        <span className="muted small" {...tappable(() => nav('/daily'))}><b>{fmtNum(eaten.kcal)}</b>{goals.kcal ? ' / ' + fmtNum(goals.kcal) : ''} kcal ›</span>
      </div>
      <div className="dly-bar" style={{ margin: '8px 0 10px' }}><span style={{ width: (goals.kcal ? Math.min(100, eaten.kcal / goals.kcal * 100) : 0) + '%', background: 'var(--orange)' }} /></div>
      <QuickFoods iso={today} />
    </div>

    {/* Weight: asked every weekend, otherwise the goal and the week's change */}
    {askWeight ? <div className="card sh-weigh g-weigh-ask" {...tappable(() => bwSheet())}>
      <Icon name="scale" />
      <div style={{ flex: 1 }}><b>{t('Weekend weigh-in: how much do you weigh?')}</b><div className="muted small">{bw ? t('Last time: {0}', fmtNum(bw.w) + ' ' + S.unit) : t('Step on the scale and tap here')}</div></div>
      <Button size="sm" variant="primary">{t('Enter')}</Button>
    </div> : <div className="card sh-weigh" {...tappable(bw ? goalSheet : () => bwSheet())}>
      <Icon name="target" style={{ color: 'var(--yellow)' }} />
      <div style={{ flex: 1 }}>
        <b>{bw ? fmtNum(bw.w) + ' ' + S.unit : t('Enter your weight')}</b>
        {change != null && <span className={'g-chg ' + (change < 0 ? 'dn' : change > 0 ? 'up' : '')}>{change > 0 ? '+' : ''}{fmtNum(change)} {S.unit} {t('this week')}</span>}
        <div className="muted small">{!bw ? t('GearlyGym asks again every weekend') : S.targetW ? (toGo < 0.05 ? t('Goal reached!') : t('Goal {0} · {1} to go', fmtNum(S.targetW) + ' ' + S.unit, fmtNum(toGo) + ' ' + S.unit)) : t('Tap to set a goal weight')}</div>
      </div>
    </div>}

    <div className="sh-tiles">
      <div className="sh-tile">
        <div className="sh-tile-h" {...tappable(() => nav('/daily'))}><Icon name="cloud" style={{ color: 'var(--blue)' }} />{t('Water')}</div>
        <div className="sh-tile-v" {...tappable(() => nav('/daily'))}>{fmtNum(water / 1000)}<small> / {fmtNum(goals.water / 1000)} L</small></div>
        <div className="dly-bar"><span style={{ width: Math.min(100, water / goals.water * 100) + '%', background: 'var(--blue)' }} /></div>
        <button className="sh-plus" onClick={() => { editDay(today, d => { d.water = (Number(d.water) || 0) + glassOf(S) }) }}><Icon name="plus" /> {t('Glass')} ({fmtNum(glassOf(S))} ml)</button>
      </div>
      <div className="sh-tile" {...tappable(() => walkSheet())}>
        <div className="sh-tile-h"><Icon name="steps" style={{ color: 'var(--teal)' }} />{t('Steps')}</div>
        <div className="sh-tile-v">{fmtNum(steps)}<small> / {fmtNum(goals.steps)}</small></div>
        <div className="dly-bar"><span style={{ width: Math.min(100, steps / goals.steps * 100) + '%', background: 'var(--teal)' }} /></div>
        <div className="muted small">{t('Walk or paste from Health')}</div>
      </div>
    </div>

    <div className="card sh-row" {...tappable(() => nav('/plan'))}>
      <span className="lrow-i" style={{ background: 'var(--acc)' }}><Icon name="calendar" /></span>
      <div style={{ flex: 1 }}><b>{t('My weekly plan')}</b><div className="muted small">{routines.length ? t('Today: {0}', routines.map(r => r.name).join(' + ')) : t('Rest day today')}</div></div>
      <Icon name="chevronRight" className="chev" />
    </div>
    <div className="card sh-row" {...tappable(() => nav('/daily'))}>
      <span className="lrow-i" style={{ background: 'var(--teal)' }}><Icon name="checkCircle" /></span>
      <div style={{ flex: 1 }}><b>{t('Daily tasks')}</b><div className="muted small">{t('Water, vitamins, work: add your own')}</div></div>
      <Icon name="chevronRight" className="chev" />
    </div>
    <div className="card sh-row" {...tappable(reminderSheet)}>
      <span className="lrow-i" style={{ background: 'var(--indigo)' }}><Icon name="bell" /></span>
      <div style={{ flex: 1 }}><b>{t('Evening reminder')}</b><div className="muted small">{t('At {0} you see what is left', remindAt)}</div></div>
      <Icon name="chevronRight" className="chev" />
    </div>
    <div className="card sh-row" {...tappable(() => nav('/challenges'))}>
      <span className="lrow-i" style={{ background: 'var(--orange)' }}><Icon name="trophy" /></span>
      <div style={{ flex: 1 }}><b>{t('League and challenges')}</b><div className="muted small">{t('Push-up race with friends')}</div></div>
      <Icon name="chevronRight" className="chev" />
    </div>

    {!MOBILE && <GetTheApp />}
  </div>
}
