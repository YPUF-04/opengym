// "Send to my goals app" (GearlyGym, admin only): the owner's own day numbers posted to his goals
// app's feed, dated by this phone's clock. Only this phone's own data: nothing from friends,
// challenges or duels is read here.
//
//   POST HD_FEED_URL   headers x-hd-key: <key>, Content-Type: application/json
//   { source: 'gearlygym', items: [{ day: '2026-12-22', kind: 'steps', value: 8123 }, …] }
//
// Kinds: weight (kg, on a day you weighed in), steps, steps_goal, workout (1 on a day a workout
// was finished), protein (g eaten), protein_goal (g), photo (1 on a day a progress photo was taken).
//
// The switch and the key live in this browser (localStorage), never in the synced profile or the
// setup saved with the account. What was sent is remembered per day and kind, so only changes go
// out; a send that fails is tried again quietly later (on the next change, when the app comes
// back into view, when the phone is back online, and every few minutes).

import { todayISO } from './format.js'
import { dayOf, goalsOf, foodTotals, shiftIso, toKg } from './daily.js'
import { dayPhotosOf } from './day-photos.js'
import { workoutMediaOf } from './media-refs.js'

export const HD_FEED_URL = 'https://wveyaemufspuhkoctcuo.supabase.co/functions/v1/hd-feed'
const CONF = 'gg-hd-feed'
const SENT = 'gg-hd-feed-sent'
const LOOKBACK = 7 // days, today included: a weigh-in or a meal added for yesterday still goes out

const num = v => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null)
const round1 = v => Math.round(v * 10) / 10

function read(key, fallback, ls = globalThis.localStorage) {
  try { const v = JSON.parse(ls?.getItem(key) || 'null'); return v && typeof v === 'object' ? v : fallback } catch { return fallback }
}
function write(key, v, ls = globalThis.localStorage) { try { ls?.setItem(key, JSON.stringify(v)) } catch { /* private mode: skip */ } }

/** { on, key } as saved on this phone. */
export const feedConf = ls => { const c = read(CONF, {}, ls); return { on: c.on === true, key: typeof c.key === 'string' ? c.key : '' } }
export function setFeedConf(patch, ls) {
  const next = { ...feedConf(ls), ...patch }
  write(CONF, next, ls)
  if (patch.key !== undefined) write(SENT, {}, ls) // a new key may be a new feed: send everything again
  return next
}

/** The weight, in kg, of the weigh-in logged on `iso`, or null. */
function weightOn(S, iso) {
  const b = (Array.isArray(S?.bodyweight) ? S.bodyweight : []).find(x => x && x.d === iso)
  const kg = b ? toKg(b.w, S.unit) : null
  return kg > 0 ? round1(kg) : null
}

/** The latest weigh-in on or before `iso`, in kg, for the goals worked out from the body. */
function kgBy(S, iso) {
  const list = (Array.isArray(S?.bodyweight) ? S.bodyweight : []).filter(x => x && x.d <= iso)
  const b = list[list.length - 1]
  const kg = b ? toKg(b.w, S.unit) : null
  return kg > 0 ? kg : null
}

const photoOn = (S, iso) => dayPhotosOf(S).some(p => p.d === iso)
  || (Array.isArray(S?.workouts) ? S.workouts : []).some(w => w && w.d === iso && workoutMediaOf(w).length > 0)

/** The items for one day: only what is known for it (no zeros for steps never counted). */
export function itemsFor(S, iso) {
  const out = []
  const add = (kind, value) => { if (value != null && Number.isFinite(value)) out.push({ day: iso, kind, value }) }
  const day = dayOf(S, iso)
  const goals = goalsOf(S, kgBy(S, iso))
  add('weight', weightOn(S, iso))
  const steps = num(day.steps)
  if (steps != null && steps > 0) add('steps', Math.round(steps))
  if (num(goals.steps) > 0) add('steps_goal', Math.round(goals.steps))
  if ((Array.isArray(S?.workouts) ? S.workouts : []).some(w => w && w.d === iso)) add('workout', 1)
  const protein = foodTotals(day.food).protein
  if (protein > 0) add('protein', round1(protein))
  if (num(goals.protein) > 0) add('protein_goal', Math.round(goals.protein))
  if (photoOn(S, iso)) add('photo', 1)
  return out
}

/** Items for the last LOOKBACK days whose value differs from what was last sent. */
export function pendingItems(S, sent, today = todayISO()) {
  const out = []
  for (let i = LOOKBACK - 1; i >= 0; i--) {
    const iso = shiftIso(today, -i)
    for (const it of itemsFor(S, iso)) if (sent[it.day + '|' + it.kind] !== it.value) out.push(it)
  }
  return out
}

/** Sends what changed. Resolves to 'off' | 'idle' | 'sent' | 'failed'; never throws. */
export async function flushFeed({ S, fetchFn = globalThis.fetch, ls = globalThis.localStorage, today = todayISO() } = {}) {
  const conf = feedConf(ls)
  if (!conf.on || !conf.key.trim() || !S?.online?.admin) return 'off'
  const sent = read(SENT, {}, ls)
  const items = pendingItems(S, sent, today)
  if (!items.length) return 'idle'
  try {
    const res = await fetchFn(HD_FEED_URL, {
      method: 'POST',
      headers: { 'x-hd-key': conf.key.trim(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'gearlygym', items }),
    })
    if (!res || !res.ok) return 'failed'
    const now = read(SENT, {}, ls)
    for (const it of items) now[it.day + '|' + it.kind] = it.value
    // Forget days that fell out of the window, so the record stays small.
    const oldest = shiftIso(today, -(LOOKBACK + 7))
    for (const k of Object.keys(now)) if (k.slice(0, 10) < oldest) delete now[k]
    write(SENT, now, ls)
    return 'sent'
  } catch { return 'failed' }
}

let started = false
/** Starts sending in the background (`store` is the app's useStore): after changes, on return to the app, when back online. */
export function startFeed(store) {
  if (started || typeof window === 'undefined' || !store) return () => {}
  started = true
  let timer = null, busy = false, again = false
  const run = async () => {
    if (busy) { again = true; return }
    busy = true
    try { await flushFeed({ S: store.getState().S }) } finally { busy = false }
    if (again) { again = false; soon() }
  }
  const soon = (ms = 3000) => { clearTimeout(timer); timer = setTimeout(run, ms) }
  const unsub = store.subscribe((st, prev) => { if (st.S !== prev?.S) soon() })
  const onShow = () => { if (document.visibilityState === 'visible') soon(500) }
  const onOnline = () => soon(500)
  document.addEventListener('visibilitychange', onShow)
  window.addEventListener('online', onOnline)
  const tick = setInterval(run, 5 * 60 * 1000) // a failed send is tried again, and a new day starts
  soon(1500)
  return () => {
    started = false
    unsub(); clearTimeout(timer); clearInterval(tick)
    document.removeEventListener('visibilitychange', onShow)
    window.removeEventListener('online', onOnline)
  }
}
