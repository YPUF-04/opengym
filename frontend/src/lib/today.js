// GearlyGym's "today" helpers behind the simple Home: the foods you tap to log in one go, what is
// still left to do today, the step count pasted from an iPhone Shortcut, and the plain text of a
// daily reminder. All pure, so the screen only shows what these return.
//
//   S.daily[iso].food = [{ id, name, kcal, protein }]   (lib/daily.js)
//   S.foodFavs        = [{ name, kcal, protein }]       foods you pinned, always on the quick row

import { dayOf, foodTotals, habitsForDay, shiftIso } from './daily.js'

const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v)
const n0 = v => (Number.isFinite(Number(v)) ? Number(v) : 0)

// What the quick row starts with before you have logged anything yourself (FOODS keys).
export const DEFAULT_QUICK = [
  'Egg (1)', 'Simit (1)', 'Chicken breast (150 g)', 'Rice, cooked (200 g)',
  'Ayran (300 ml)', 'Banana (1)', 'Whey protein (1 scoop)', 'Bread (1 slice)',
]

const keyOf = f => String(f?.name || '').trim().toLocaleLowerCase('tr')

/**
 * The foods for the one-tap row, best first: the ones you pinned, then the ones you ate most
 * often in the last `days` days (the latest wins a tie), then the defaults until there are `n`.
 * `label(key)` turns a FOODS key into the name you see, so a default you already eat under its
 * translated name is not listed twice. Each item is { name, kcal, protein, key?, fav? }.
 */
export function quickFoods(S, iso, { n = 8, days = 30, foods = [], label = k => k } = {}) {
  const out = []
  const seen = new Set()
  const push = f => {
    const k = keyOf(f)
    if (!k || seen.has(k) || out.length >= n) return
    seen.add(k)
    out.push(f)
  }
  for (const f of Array.isArray(S?.foodFavs) ? S.foodFavs : []) {
    if (f?.name) push({ name: f.name, kcal: n0(f.kcal), protein: n0(f.protein), fav: true })
  }
  const count = new Map()
  for (let i = 0; i < days; i++) {
    const day = shiftIso(iso, -i)
    for (const f of Array.isArray(dayOf(S, day).food) ? dayOf(S, day).food : []) {
      const k = keyOf(f)
      if (!k) continue
      const c = count.get(k)
      if (c) c.times++
      else count.set(k, { times: 1, age: i, f: { name: f.name, kcal: n0(f.kcal), protein: n0(f.protein) } })
    }
  }
  ;[...count.values()].sort((a, b) => b.times - a.times || a.age - b.age).forEach(c => push(c.f))
  for (const key of DEFAULT_QUICK) {
    const f = foods.find(x => x.key === key)
    if (f) push({ name: label(f.key), kcal: f.kcal, protein: f.protein, key: f.key })
  }
  return out
}

/** Whether `name` is one of your pinned foods. */
export const isFav = (S, name) => (Array.isArray(S?.foodFavs) ? S.foodFavs : []).some(f => keyOf(f) === keyOf({ name }))

/** S.foodFavs with `food` pinned, or unpinned when it already was. */
export function toggleFav(favs, food) {
  const list = Array.isArray(favs) ? favs : []
  const k = keyOf(food)
  if (!k) return list
  if (list.some(f => keyOf(f) === k)) return list.filter(f => keyOf(f) !== k)
  return [...list, { name: String(food.name).trim(), kcal: n0(food.kcal), protein: n0(food.protein) }]
}

/**
 * What is still left today, in the order to do it:
 *   workout  a workout is planned and not done (or one is running)
 *   habit    a routine task due today and not ticked, one item each
 *   steps    under the step goal, with how many are left
 *   water    under the water goal, ml left
 *   protein  under the protein goal, g left
 * `workout` is { due, done, active }; `goals` comes from goalsOf.
 */
export function leftToday({ S, iso, goals = {}, workout = {} }) {
  const day = dayOf(S, iso)
  const out = []
  if (workout.active) out.push({ kind: 'workout', active: true })
  else if (workout.due && !workout.done) out.push({ kind: 'workout' })
  const done = isMap(day.done) ? day.done : {}
  for (const h of habitsForDay(S?.habits, iso)) if (!done[h.id]) out.push({ kind: 'habit', id: h.id, name: h.name })
  const steps = n0(day.steps), water = n0(day.water)
  if (goals.steps && steps < goals.steps) out.push({ kind: 'steps', left: goals.steps - steps })
  if (goals.water && water < goals.water) out.push({ kind: 'water', left: goals.water - water })
  const eaten = foodTotals(day.food)
  if (goals.protein && eaten.protein < goals.protein) out.push({ kind: 'protein', left: Math.round(goals.protein - eaten.protein) })
  return out
}

/** How much of today's list is done, 0..1: the checks you passed out of all that apply today. */
export function todayScore({ S, iso, goals = {}, workout = {} }) {
  const left = leftToday({ S, iso, goals, workout })
  const total = (workout.due || workout.done || workout.active ? 1 : 0) + habitsForDay(S?.habits, iso).length +
    (goals.steps ? 1 : 0) + (goals.water ? 1 : 0) + (goals.protein ? 1 : 0)
  if (!total) return { done: 0, total: 0, pct: 0 }
  const done = total - left.length
  return { done, total, pct: Math.round((done / total) * 100) }
}

/**
 * A step count out of pasted text (what an iPhone Shortcut copied): "8532", "8.532", "8,532",
 * "8 532", "8532,4" or "Adım: 8532". Null when there is no plausible count in it.
 */
export function parseSteps(text) {
  const s = String(text ?? '').replace(/[\u00a0\u202f ]/g, '')
  const m = s.match(/\d[\d.,]*/)
  if (!m) return null
  let raw = m[0].replace(/[.,]$/, '')
  let v
  if (/^\d{1,3}([.,]\d{3})+$/.test(raw)) v = Number(raw.replace(/[.,]/g, ''))
  else v = Math.round(Number(raw.replace(',', '.')))
  return Number.isFinite(v) && v >= 0 && v <= 200000 ? v : null
}

/** "21:00" → minutes after midnight; anything else → null. */
export function minutesOf(hhmm) {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1]), mi = Number(m[2])
  return h < 24 && mi < 60 ? h * 60 + mi : null
}

/** Whether the reminder time has passed on `now` (so the Home can say what is still open). */
export function pastReminder(time, now = new Date()) {
  const m = minutesOf(time)
  return m != null && now.getHours() * 60 + now.getMinutes() >= m
}

// --- Weekly weigh-in ---------------------------------------------------------------------

const dow = iso => new Date(iso + 'T12:00:00').getDay()

/** The Saturday that starts the weekend `iso` is in or follows (the weigh-in window opens then). */
export function weekendStart(iso) {
  const d = dow(iso)
  return shiftIso(iso, d === 6 ? 0 : d === 0 ? -1 : -(d + 1))
}

/**
 * Whether to ask for your weight today: on Saturday and Sunday, until you weigh in that weekend.
 * `bodyweight` is S.bodyweight, [{ d, w }] oldest first.
 */
export function weighInDue(bodyweight, iso) {
  const d = dow(iso)
  if (d !== 6 && d !== 0) return false
  const from = weekendStart(iso)
  return !(Array.isArray(bodyweight) ? bodyweight : []).some(b => b?.d >= from && b.d <= iso)
}

/**
 * The change since about a week before your latest weigh-in: the latest entry minus the newest
 * one at least 5 days older. Null with nothing to compare.
 */
export function weeklyChange(bodyweight) {
  const list = (Array.isArray(bodyweight) ? bodyweight : []).filter(b => b?.d && Number.isFinite(Number(b.w)))
  if (list.length < 2) return null
  const last = list[list.length - 1]
  const before = [...list].reverse().find(b => b.d <= shiftIso(last.d, -5))
  if (!before) return null
  return Math.round((Number(last.w) - Number(before.w)) * 10) / 10
}

// --- A word to keep you going --------------------------------------------------------------

/**
 * One line for the top of Home, picked from how the day and the weeks are going. Returns an
 * English key for t() and its arguments: [key, ...args].
 */
export function motivation({ score = { pct: 0, total: 0 }, streak = 0, workoutDone = false, hour = 12, seed = 0 }) {
  if (score.total && score.pct >= 100) return ['Everything done today. You are unstoppable!']
  if (workoutDone) return ['Workout done. The rest is easy now.']
  if (streak >= 2) return ['{0} weeks in a row. Do not break the chain today.', streak]
  if (hour >= 18 && score.total && score.pct < 50) return ['The day is not over. One small step still counts.']
  const lines = [
    'Today is a good day to get stronger.',
    'Small steps every day add up to big changes.',
    'You will not regret the workout you did.',
    'Start now, thank yourself later.',
  ]
  return [lines[Math.abs(seed) % lines.length]]
}
