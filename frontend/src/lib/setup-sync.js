// The setup answers travel with the account: saved on the server when the setup ends, and put
// back after a sign-in on another phone, so nobody answers every question twice. Only what the
// setup asked is kept (body, goals, plan choices, dumbbells); workouts and days stay on the phone.
import { lastBW } from './history.js'
import { todayISO } from './format.js'
import { buildProgram, applyProgram } from './program.js'
import { saveMyEquipment } from './gear.js'
import { withDumbbells } from './dumbbells.js'

const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v)

/** What to keep with the account, read from the state after the setup. */
export function setupOf(S) {
  const bw = lastBW(S)
  return {
    v: 1,
    unit: S.unit || 'kg',
    bodyInfo: isMap(S.bodyInfo) ? S.bodyInfo : {},
    dailyGoals: isMap(S.dailyGoals) ? S.dailyGoals : {},
    targetW: S.targetW ?? null,
    kg: bw ? bw.w : null,
    answers: isMap(S.program?.answers) ? S.program.answers : null,
    dumbbellCounts: isMap(S.dumbbellCounts) ? S.dumbbellCounts : null,
  }
}

/** Puts saved answers back into the state (inside update()) and rebuilds the plan from them. */
export function applySetup(s, setup, t, today = todayISO()) {
  if (!isMap(setup)) return false
  if (setup.unit === 'kg' || setup.unit === 'lb') s.unit = setup.unit
  if (isMap(setup.bodyInfo)) s.bodyInfo = { ...(s.bodyInfo || {}), ...setup.bodyInfo }
  if (isMap(setup.dailyGoals)) s.dailyGoals = { ...(s.dailyGoals || {}), ...setup.dailyGoals }
  if (setup.targetW != null) s.targetW = Number(setup.targetW) || null
  const kg = Number(setup.kg)
  if (kg > 0 && !(s.bodyweight || []).length) s.bodyweight = [{ d: today, w: kg, t: Date.now() }]
  if (isMap(setup.answers)) {
    const answers = { ...setup.answers, kg: kg > 0 ? kg : setup.answers.kg ?? null, height: setup.bodyInfo?.height ?? setup.answers.height ?? null, age: setup.bodyInfo?.age ?? setup.answers.age ?? null }
    const equipment = Array.isArray(answers.equipment) ? answers.equipment : []
    saveMyEquipment(s, equipment, t('My equipment'))
    if (isMap(setup.dumbbellCounts) && Array.isArray(answers.dumbbells) && answers.dumbbells.length) {
      s.dumbbells = withDumbbells(s, answers.dumbbells)
      s.dumbbellCounts = { ...setup.dumbbellCounts }
    }
    applyProgram(s, answers, buildProgram(answers, 1, undefined, t), today)
  }
  s.onboarded = new Date().toISOString()
  return true
}
