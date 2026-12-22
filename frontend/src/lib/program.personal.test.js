import { describe, test, expect } from 'vitest'
import { buildProgram, profileOf, repsFor, LOW_IMPACT } from './program.js'
import { EXIDX } from './exercises.js'

const gym = ['barbell', 'dumbbell', 'cable', 'leverage machine', 'body weight', 'stationary bike', 'elliptical machine', 'pull-up bar', 'bench']
const ids = plan => plan.routines.flatMap(r => r.ex.map(e => e.id))

describe('plans made for the person', () => {
  test('a heavy body gets no jumping and low-impact cardio', () => {
    expect(profileOf({ kg: 120, height: 178 }).joints).toBe(true)
    const p = buildProgram({ goal: 'lose', level: 'some', days: 3, minutes: 45, equipment: gym, kg: 120, height: 178, age: 30 })
    const all = ids(p)
    for (const jump of ['3094', '1160', '0514', '3556']) expect(all).not.toContain(jump)
    // every session ends with a cardio finish, and it is a low-impact one or a mountain climber
    for (const r of p.routines) expect([...LOW_IMPACT, '0630']).toContain(r.ex[r.ex.length - 1].id)
    expect(p.summary.why.map(w => w[0]).join(' ')).toMatch(/joints/)
  })

  test('a beginner starts on the easier versions of the hardest lifts', () => {
    const p = buildProgram({ goal: 'keep', level: 'new', days: 3, minutes: 60, equipment: gym })
    expect(ids(p)).not.toContain('0032')   // barbell deadlift
    expect(ids(p)).not.toContain('0043')   // barbell squat
    expect(ids(p)).not.toContain('0652')   // pull-up
  })

  test('the goal sets the reps: heavy main lifts for muscle, more reps for fat loss', () => {
    expect(repsFor('gain', true)).toBe(8)
    expect(repsFor('lose', false)).toBe(15)
    const gain = buildProgram({ goal: 'gain', level: 'year', days: 3, minutes: 60, equipment: gym })
    expect(gain.routines[0].ex[0].reps).toBe(8)
    expect(gain.routines[0].ex[3].reps).toBe(12)
    expect(gain.routines[0].ex[0].sets).toBeGreaterThan(gain.routines[0].ex[3].sets)
  })

  test('every exercise it picks exists and fits the equipment', () => {
    const p = buildProgram({ goal: 'lose', level: 'new', days: 4, minutes: 30, equipment: ['body weight'], kg: 96, height: 180, age: 21 })
    for (const id of ids(p)) expect(EXIDX[id]).toBeTruthy()
    expect(p.summary.why.length).toBeGreaterThan(1)
  })
})
