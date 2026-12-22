import { describe, test, expect } from 'vitest'
import { obezTips } from './obez.js'

describe('Obez Hoca', () => {
  test('a day with nothing done asks for the workout, water and protein first', () => {
    const tips = obezTips({ hour: 13, goals: { water: 2500, protein: 120, steps: 10000, kcal: 2000 }, eaten: { kcal: 300, protein: 10 }, water: 0, steps: 1000, workoutDue: true })
    const keys = tips.map(t => t[0])
    expect(keys[0]).toMatch(/workout/)
    expect(keys.some(k => /water/.test(k))).toBe(true)
    expect(tips.find(t => /protein/.test(t[0]))[1]).toBe(110)
  })
  test('a finished day starts with praise, and there is always a tip', () => {
    expect(obezTips({ allDone: true })[0][0]).toMatch(/proud/)
    expect(obezTips({}).length).toBeGreaterThan(0)
  })
  test('over the calories gets a calm walk tip, not a scolding', () => {
    const tips = obezTips({ hour: 21, goals: { kcal: 2000 }, eaten: { kcal: 2600 } })
    expect(tips.some(t => /walk after dinner/.test(t[0]))).toBe(true)
  })
})
