import { describe, test, expect } from 'vitest'
import { setupOf, applySetup } from './setup-sync.js'
import { waterParts, litres } from './daily.js'

describe('setup travels with the account', () => {
  test('saved answers rebuild the plan on another phone without asking again', () => {
    const before = { unit: 'kg', bodyInfo: { sex: 'male', age: 21, height: 180, activity: 2, goal: 'lose', pace: 'steady' }, dailyGoals: { water: 3750, glass: 250 },
      targetW: 85, bodyweight: [{ d: '2026-12-22', w: 96 }], program: { answers: { goal: 'lose', level: 'new', days: 3, minutes: 45, equipment: [], dumbbells: [], where: 'gym', extra: 0 } } }
    const saved = JSON.parse(JSON.stringify(setupOf(before)))
    const s = { bodyweight: [], workouts: [], routines: [], week: {}, dayPlan: {}, equipmentSets: [] }
    expect(applySetup(s, saved, x => x, '2026-12-22')).toBe(true)
    expect(s.bodyInfo.goal).toBe('lose')
    expect(s.dailyGoals.water).toBe(3750)
    expect(s.targetW).toBe(85)
    expect(s.bodyweight[0].w).toBe(96)
    expect(s.program?.answers?.days).toBe(3)
    expect(s.onboarded).toBeTruthy()
  })
  test('nothing saved: nothing applied', () => {
    expect(applySetup({}, null, x => x)).toBe(false)
  })
})

describe('water advice', () => {
  test('96 kg losing at a steady pace: 3,168 L from the weight, +0,5 L, 3,75 L in all', () => {
    expect(waterParts(96, 'lose', 'steady')).toEqual({ kg: 96, base: 3168, bonus: 500, total: 3750 })
  })
  test('litres keep two decimals instead of rounding 3,75 up to 3,8', () => {
    expect(litres(3750)).toMatch(/^3[.,]75$/)
    expect(litres(4000)).toBe('4')
  })
})
