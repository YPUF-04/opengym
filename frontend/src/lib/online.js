// GearlyGym online: challenges between friends, ranks, cheers and steps sent from an iPhone
// Shortcut, through a small Supabase project (no accounts, no server of our own). Each phone
// keeps a random secret in S.online; the database only answers the gg_* functions, which check
// that secret (see docs/GEARLY_ONLINE.md for the SQL).
//
//   S.online = { secret (uuid), name }
//
// The URL and the publishable key are public by design: they only open those functions.

export const ONLINE_URL = 'https://mglbvsremvekkmtwgfcb.supabase.co'
export const ONLINE_KEY = 'sb_publishable_SlCKsaYqb-9Bqz3l3rUkuw_Lces2sk6'

// What each kind is, how it is shown, the quick amounts, and the unit typed in.
export const ONLINE_KINDS = {
  pushups: { name: 'Push-ups', title: 'Push-up race', icon: 'arm', unit: 'reps', quick: [10, 20, 30, 50] },
  squats: { name: 'Squats', title: 'Squat race', icon: 'legs', unit: 'reps', quick: [10, 20, 30, 50] },
  situps: { name: 'Sit-ups', title: 'Sit-up race', icon: 'abs', unit: 'reps', quick: [10, 20, 30, 50] },
  pullups: { name: 'Pull-ups', title: 'Pull-up race', icon: 'pullup', unit: 'reps', quick: [3, 5, 10, 15] },
  burpees: { name: 'Burpees', title: 'Burpee race', icon: 'bolt', unit: 'reps', quick: [5, 10, 20, 30] },
  lunges: { name: 'Lunges', title: 'Lunge race', icon: 'legs', unit: 'reps', quick: [10, 20, 30, 40] },
  dips: { name: 'Dips', title: 'Dip race', icon: 'arm', unit: 'reps', quick: [5, 10, 15, 20] },
  jumpingjacks: { name: 'Jumping jacks', title: 'Jumping jack race', icon: 'figureRun', unit: 'reps', quick: [20, 50, 100] },
  plank: { name: 'Plank', title: 'Longest plank', icon: 'timer', unit: 'sec', quick: [30, 60, 90, 120] },
  running: { name: 'Running', title: 'Running race', icon: 'figureRun', unit: 'km', quick: [1, 3, 5, 10] },
  steps: { name: 'Steps', title: 'Step race', icon: 'steps', unit: 'steps', quick: [1000, 2000, 5000] },
  water: { name: 'Water', title: 'Water challenge', icon: 'cloud', unit: 'glasses', quick: [1, 2, 3] },
  workouts: { name: 'Workouts', title: 'Most workouts', icon: 'dumbbell', unit: 'workouts', quick: [1] },
}

/** What is stored for a typed amount: running is kept in metres, everything else as typed. */
export const toStored = (kind, v) => (kind === 'running' ? Math.round(Number(v) * 1000) : Math.round(Number(v)))
/** And back, for showing it. */
export const fromStored = (kind, v) => (kind === 'running' ? Math.round(Number(v) / 100) / 10 : Number(v) || 0)

// Ranks by XP (every rep, second or step earns some; a cheer you get is 10).
export const RANKS = [
  { key: 'Rookie', xp: 0, color: '#8a94a6' },
  { key: 'Bronze', xp: 200, color: '#c0783f' },
  { key: 'Silver', xp: 600, color: '#aab4c3' },
  { key: 'Gold', xp: 1500, color: '#e8b931' },
  { key: 'Platinum', xp: 3500, color: '#4fc3c8' },
  { key: 'Diamond', xp: 7000, color: '#6aa8ff' },
  { key: 'Master', xp: 12000, color: '#b071ff' },
  { key: 'Champion', xp: 20000, color: '#ff5a5f' },
]

/** A level as a Roman numeral, for "Level IV". */
export function roman(n) {
  let x = Math.max(1, Math.min(3999, Math.floor(Number(n) || 1)))
  let out = ''
  for (const [v, r] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) {
    while (x >= v) { out += r; x -= v }
  }
  return out
}

/** { key, color, level (1..), next (rank or null), pct to the next one, toNext xp } */
export function rankOf(xp) {
  const x = Math.max(0, Number(xp) || 0)
  let i = 0
  while (i + 1 < RANKS.length && x >= RANKS[i + 1].xp) i++
  const r = RANKS[i], next = RANKS[i + 1] || null
  const pct = next ? Math.round(((x - r.xp) / (next.xp - r.xp)) * 100) : 100
  return { key: r.key, color: r.color, level: i + 1, next, pct, toNext: next ? next.xp - x : 0 }
}

/** Board rows with their place (ties share it), best first. */
export function placed(board) {
  const rows = [...(Array.isArray(board) ? board : [])].sort((a, b) => b.score - a.score || String(a.name).localeCompare(String(b.name)))
  let place = 0, prev = null
  return rows.map((r, i) => { if (r.score !== prev) { place = i + 1; prev = r.score } return { ...r, place } })
}

/** A friendly line about a board: who leads, by how much you trail or lead. */
export function boardLine(board) {
  const rows = placed(board)
  const me = rows.find(r => r.me)
  if (!me || rows.length < 2) return null
  if (me.place === 1) {
    const second = rows.find(r => !r.me)
    return { key: 'You lead by {0}', args: [me.score - (second?.score || 0)] }
  }
  const above = [...rows].reverse().find(r => r.score > me.score)
  return { key: '{0} more to pass {1}', args: [above.score - me.score + 1, above.name] }
}

/** The error a person can act on, from the database's message. */
export function onlineError(e) {
  const m = String(e?.message || e || '')
  if (/username taken/.test(m)) return 'That username is taken. Pick another one.'
  if (/username invalid/.test(m)) return '3 to 20 letters, numbers, dot or underscore.'
  if (/name taken/.test(m)) return 'That name is taken. Pick another one.'
  if (/name required/.test(m)) return 'Enter a name.'
  if (/no challenge with that code/.test(m)) return 'No challenge has this code. Check it with your friend.'
  if (/challenge is over/.test(m)) return 'This challenge has ended.'
  if (/challenge is full/.test(m)) return 'This challenge is full.'
  if (/too many challenges/.test(m)) return 'You are in too many challenges. Leave one first.'
  if (/enough cheers/.test(m)) return 'You cheered them enough today.'
  if (/admin only/.test(m)) return 'Only the admin can do that.'
  if (/unknown player/.test(m)) return 'Pick your name first.'
  return 'Something went wrong. Check your internet and try again.'
}

/** A username as stored: lower case, letters, numbers, dot and underscore, at most 20. */
export const cleanUsername = v => String(v ?? '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9_.]/g, '').slice(0, 20)

export function newSecret() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  const b = new Uint8Array(16)
  globalThis.crypto.getRandomValues(b)
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Calls one gg_* function; throws an Error with the database's message. */
export async function rpc(fn, args, fetchFn = globalThis.fetch) {
  const res = await fetchFn(`${ONLINE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: ONLINE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args || {}),
  })
  const text = await res.text()
  const body = text ? JSON.parse(text) : null
  if (!res.ok) throw new Error(body?.message || 'HTTP ' + res.status)
  return body
}

/** Today's date in the phone's zone, YYYY-MM-DD, n days back. */
const isoBack = (n, now = new Date()) => {
  const d = new Date(now); d.setDate(d.getDate() - n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const fromDay = isoBack

/**
 * Steps the Shortcut sent ({ 'YYYY-MM-DD': n }) folded into S.daily: a day takes the larger of
 * what is there and what came in, so a walk counted in the app is never lowered. Returns the days
 * that changed. `withDay` is lib/daily.js's, passed in to keep this file free of it.
 */
export function mergeSteps(daily, sent, withDay) {
  let out = daily, changed = []
  for (const [iso, n] of Object.entries(sent || {})) {
    const v = Math.round(Number(n))
    if (!Number.isFinite(v) || v <= 0) continue
    const have = Number(out?.[iso]?.steps) || 0
    if (v > have) { out = withDay(out, iso, d => { d.steps = v }); changed.push(iso) }
  }
  return { daily: out, changed }
}

/** The text of the Shortcut's request body for this phone (shown to copy into the Shortcut). */
export const shortcutBody = secret => `{"p_secret":"${secret}","p_steps":`
export const STEPS_URL = `${ONLINE_URL}/rest/v1/rpc/gg_steps_put`

// --- Profile: who you are most like ------------------------------------------------------------

// The character a profile resembles, from what they log most (by XP) and how long they keep going.
// Names only, as a nod; the reason says why.
export const SPIRITS = {
  rocklee: { name: 'Rock Lee', why: 'Never misses a day. Hard work beats talent.', icon: 'flame', color: '#c6f432' },
  saitama: { name: 'Saitama', why: 'Push-ups every day, until one punch is enough.', icon: 'boxing', color: '#ffd60a' },
  spiderman: { name: 'Spider-Man', why: 'Pull-ups and climbing strength.', icon: 'pullup', color: '#ff453a' },
  allmight: { name: 'All Might', why: 'Legs of steel: squats and lunges.', icon: 'legs', color: '#4f8cff' },
  flash: { name: 'The Flash', why: 'Always moving: running and steps.', icon: 'bolt', color: '#ff9f0a' },
  cap: { name: 'Captain America', why: 'Holds on longer than anyone: plank.', icon: 'shield', color: '#6aa8ff' },
  goku: { name: 'Goku', why: 'Burpees and all-out effort, always one level higher.', icon: 'sparkles', color: '#ff5a1f' },
  naruto: { name: 'Naruto', why: 'Sit-ups and a core that never gives up.', icon: 'abs', color: '#ff9f0a' },
  aquaman: { name: 'Aquaman', why: 'Drinks the most water.', icon: 'swim', color: '#40c8e0' },
  batman: { name: 'Batman', why: 'Discipline: workout after workout.', icon: 'moon', color: '#8a8a8e' },
  rookie: { name: 'A new hero', why: 'Log your first set to find out.', icon: 'star', color: '#c6f432' },
}
const SPIRIT_OF_KIND = {
  pushups: 'saitama', dips: 'saitama', custom: 'saitama', pullups: 'spiderman', squats: 'allmight', lunges: 'allmight',
  running: 'flash', steps: 'flash', jumpingjacks: 'flash', plank: 'cap', burpees: 'goku', situps: 'naruto',
  water: 'aquaman', workouts: 'batman',
}
// XP per stored unit, as the database counts it (gg_xp_of).
export function xpOf(kind, v) {
  v = Number(v) || 0
  switch (kind) {
    case 'pullups': return v * 3
    case 'burpees': case 'dips': return v * 2
    case 'plank': case 'jumpingjacks': return Math.floor(v / 2)
    case 'steps': return Math.floor(v / 100)
    case 'running': return Math.floor(v / 20)
    case 'workouts': return v * 50
    case 'water': return v * 5
    default: return v
  }
}

/** { key, name, why } for a profile ({ totals, best_streak }). */
export function spiritOf(profile) {
  const totals = profile?.totals || {}
  const ranked = Object.entries(totals).map(([k, v]) => [k, xpOf(k, v)]).filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1])
  if (!ranked.length) return { key: 'rookie', ...SPIRITS.rookie }
  if ((profile.best_streak || 0) >= 14) return { key: 'rocklee', ...SPIRITS.rocklee }
  const key = SPIRIT_OF_KIND[ranked[0][0]] || 'saitama'
  return { key, ...SPIRITS[key] }
}

// The spirit grows with you: the more days you show up, the stronger its emblem, and after a
// month it reaches its final form.
export const SPIRIT_STAGES = [
  { days: 0, key: 'Spark' },
  { days: 7, key: 'Awakened' },
  { days: 14, key: 'Unleashed' },
  { days: 30, key: 'Final form' },
]
/** { stage (1..4), key, next (stage or null), toNext days } for a count of active days. */
export function spiritStage(days) {
  const n = Math.max(0, Number(days) || 0)
  let i = 0
  while (i + 1 < SPIRIT_STAGES.length && n >= SPIRIT_STAGES[i + 1].days) i++
  const next = SPIRIT_STAGES[i + 1] || null
  return { stage: i + 1, key: SPIRIT_STAGES[i].key, next, toNext: next ? next.days - n : 0 }
}
