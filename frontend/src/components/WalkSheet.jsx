// Steps for today, three ways, since the iPhone web app cannot read Apple Health by itself:
//   1. "Walk": the phone counts your steps with its motion sensor while GearlyGym stays open
//      (screen kept on), and adds them to today.
//   2. "Paste from Health": an iPhone Shortcut copies today's steps from Apple Health; one tap
//      here pastes them. The steps to build the Shortcut are in this sheet.
//   3. Type the number, or +1000.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { fmtNum, todayISO } from '../lib/format.js'
import { dayOf, withDay } from '../lib/daily.js'
import { parseSteps } from '../lib/today.js'
import { createStepCounter } from '../lib/pedometer.js'
import { STEPS_URL, ONLINE_KEY } from '../lib/online.js'
import { requestWakeLock, releaseWakeLock } from '../lib/wakelock.js'
import Icon from './Icon.jsx'
import { Button, NumberField } from './ui.jsx'

const update = (...a) => useStore.getState().update(...a)
const toast = m => useUI.getState().toast(m)
const setSteps = (fn) => update(s => { s.daily = withDay(s.daily, todayISO(), d => { d.steps = Math.max(0, Math.round(fn(Number(d.steps) || 0))) }) })

export async function pasteSteps() {
  try {
    const text = await navigator.clipboard.readText()
    const n = parseSteps(text)
    if (n == null) { toast(t('No step count on the clipboard. Run the Shortcut first.')); return false }
    setSteps(() => n)
    toast(t('Steps today: {0}', fmtNum(n)))
    return true
  } catch {
    toast(t('Pasting was not allowed. Tap Paste when your phone asks.'))
    return false
  }
}

function useWalk() {
  const [on, setOn] = useState(false)
  const [count, setCount] = useState(0)
  const counter = useRef(null)
  const saved = useRef(0)
  const flush = () => {
    const c = counter.current?.steps || 0
    if (c > saved.current) { const add = c - saved.current; saved.current = c; setSteps(v => v + add) }
  }
  useEffect(() => {
    if (!on) return
    const onMotion = e => {
      const a = e.accelerationIncludingGravity
      if (!a) return
      const n = counter.current.push(a.x, a.y, a.z, e.timeStamp || performance.now())
      setCount(n)
      if (n - saved.current >= 10) flush()
    }
    window.addEventListener('devicemotion', onMotion)
    requestWakeLock()
    return () => { window.removeEventListener('devicemotion', onMotion); releaseWakeLock(); flush() }
  }, [on])
  const start = async () => {
    const DM = window.DeviceMotionEvent
    if (!DM) { toast(t('This device has no motion sensor.')); return }
    if (typeof DM.requestPermission === 'function') {
      try { if (await DM.requestPermission() !== 'granted') { toast(t('Allow Motion & Orientation to count steps.')); return } }
      catch { toast(t('Allow Motion & Orientation to count steps.')); return }
    }
    counter.current = createStepCounter()
    saved.current = 0
    setCount(0)
    setOn(true)
  }
  return { on, count, start, stop: () => setOn(false) }
}

const copy = async (text, what) => {
  try { await navigator.clipboard.writeText(text); toast(t('Copied: {0}', what)) } catch { toast(t('Could not copy')) }
}

// Steps sent by the iPhone itself: a Shortcut reads Apple Health and posts today's count; Home
// picks it up whenever GearlyGym opens (lib/online.js mergeSteps). Needs a name in Challenges.
function AutoSteps() {
  const secret = useStore(s => s.S.online?.secret)
  const [open, setOpen] = useState(false)
  return <div className="walk-auto">
    <button className="linkbtn" onClick={() => setOpen(o => !o)}><Icon name="sparkles" /> {t('Automatic from Apple Health (set up once)')}</button>
    {open && (!secret ? <div className="muted small">{t('First pick your name in Challenges; then your personal code shows here.')}</div> : <>
      <ol className="walk-help small">
        <li>{t('Shortcuts → + → name it "GearlyGym adım".')}</li>
        <li>{t('Add "Find Health Samples": Type is Steps, Start Date is Today.')}</li>
        <li>{t('Add "Calculate Statistics": Sum of the Health Samples.')}</li>
        <li>{t('Add "Get Contents of URL" with the address below. Method POST. Headers: apikey = the key below. Request Body JSON: p_secret = your code (Text), p_steps = Statistics (Number).')}</li>
        <li>{t('Automation → + → Time of Day (for example 13:00, 19:00 and 23:00) → Run Immediately → Run Shortcut "GearlyGym adım".')}</li>
      </ol>
      <div className="walk-copy">
        <Button size="sm" icon="copy" onClick={() => copy(STEPS_URL, t('Address'))}>{t('Address')}</Button>
        <Button size="sm" icon="copy" onClick={() => copy(ONLINE_KEY, 'apikey')}>apikey</Button>
        <Button size="sm" icon="copy" onClick={() => copy(secret, t('My code'))}>{t('My code')}</Button>
      </div>
      <div className="muted small">{t('Your code is only yours: do not share it. GearlyGym adds the steps when you open it.')}</div>
      <div className="muted small">{t('To stop, delete the automation in Shortcuts. Nothing else changes.')}</div>
    </>)}
  </div>
}

function WalkSheet({ close }) {
  const steps = useStore(s => dayOf(s.S, todayISO()).steps ?? null)
  const walk = useWalk()
  const [help, setHelp] = useState(false)
  return <>
    <h3>{t('Steps today')}</h3>
    <div className="walk-big"><b>{fmtNum(Number(steps) || 0)}</b><span className="muted small">{t('steps')}</span></div>

    {walk.on ? <div className="walk-live">
      <div className="walk-pulse"><Icon name="figureRun" /></div>
      <div style={{ flex: 1 }}><b>{t('Counting: {0} steps', fmtNum(walk.count))}</b>
        <div className="muted small">{t('Keep GearlyGym open, the screen stays on. Phone in your hand or pocket.')}</div></div>
      <Button size="sm" variant="tinted" onClick={walk.stop}>{t('Stop')}</Button>
    </div> : <Button variant="primary" icon="figureRun" onClick={walk.start}>{t('Start a walk')}</Button>}

    <div style={{ height: 8 }} />
    <div className="walk-calm"><Icon name="lock" /><span>{t('Apple Health is optional. Only today\'s step count ever reaches GearlyGym: no other health data is read or sent, and you can stop any time.')}</span></div>
    <Button icon="copy" onClick={pasteSteps}>{t('Paste from Apple Health')}</Button>
    <button className="linkbtn small" style={{ marginTop: 6 }} onClick={() => setHelp(h => !h)}>{help ? t('Hide') : t('How do I set up the Health Shortcut? (once)')}</button>
    {help && <ol className="walk-help small">
      <li>{t('Open the Shortcuts app → + (new shortcut), name it "Adımlarım".')}</li>
      <li>{t('Add "Find Health Samples": Type is Steps, Start Date is Today.')}</li>
      <li>{t('Add "Calculate Statistics": Sum of the Health Samples.')}</li>
      <li>{t('Add "Copy to Clipboard".')}</li>
      <li>{t('Optional: put the Shortcut on your Home Screen next to GearlyGym, or start it with Back Tap.')}</li>
      <li>{t('Run the Shortcut, open GearlyGym, tap "Paste from Apple Health".')}</li>
    </ol>}

    <AutoSteps />

    <div className="dly-field" style={{ marginTop: 12 }}><span>{t('Or type it')}</span>
      <NumberField value={steps} nullable decimal={false} placeholder="0" onChange={v => setSteps(() => v || 0)} /><i /></div>
    <div className="ch-quick">{[1000, 2000, 5000].map(n => <button key={n} className="ch-q" onClick={() => setSteps(v => v + n)}>+{fmtNum(n)}</button>)}</div>
    <Button onClick={() => { walk.stop(); close() }}>{t('Done')}</Button>
  </>
}

export const walkSheet = () => useUI.getState().openSheet(close => <WalkSheet close={close} />)
