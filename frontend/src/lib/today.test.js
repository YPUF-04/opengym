import { describe, it, expect } from 'vitest'
import { quickFoods, isFav, toggleFav, leftToday, todayScore, parseSteps, minutesOf, pastReminder, DEFAULT_QUICK } from './today.js'
import { FOODS } from './daily.js'

const D = '2026-12-20'

describe('quickFoods', () => {
  it('starts with the defaults when nothing is logged', () => {
    const q = quickFoods({}, D, { foods: FOODS })
    expect(q.map(f => f.key)).toEqual(DEFAULT_QUICK)
    expect(q[0]).toMatchObject({ name: 'Egg (1)', kcal: 75, protein: 6.5 })
  })
  it('every default is in FOODS', () => {
    for (const k of DEFAULT_QUICK) expect(FOODS.some(f => f.key === k)).toBe(true)
  })
  it('pinned first, then most eaten, then latest, without duplicates', () => {
    const S = {
      foodFavs: [{ name: 'Protein bar', kcal: 200, protein: 20 }],
      daily: {
        [D]: { food: [{ id: 1, name: 'Yumurta (1)', kcal: 75, protein: 6.5 }, { id: 2, name: 'Döner', kcal: 600, protein: 30 }] },
        '2026-12-19': { food: [{ id: 3, name: 'yumurta (1)', kcal: 75, protein: 6.5 }, { id: 4, name: 'Simit', kcal: 280, protein: 9 }] },
        '2026-12-18': { food: [{ id: 5, name: 'Protein bar', kcal: 200, protein: 20 }] },
      },
    }
    const label = k => (k === 'Egg (1)' ? 'Yumurta (1)' : k)
    const q = quickFoods(S, D, { foods: FOODS, label, n: 5 })
    expect(q.map(f => f.name)).toEqual(['Protein bar', 'Yumurta (1)', 'Döner', 'Simit', 'Simit (1)'])
    expect(q[0].fav).toBe(true)
  })
  it('ignores days older than the window', () => {
    const S = { daily: { '2026-10-01': { food: [{ name: 'Old', kcal: 1 }] } } }
    expect(quickFoods(S, D, { foods: FOODS }).some(f => f.name === 'Old')).toBe(false)
  })
})

describe('favourites', () => {
  it('pins and unpins by name, case-insensitive', () => {
    let favs = toggleFav([], { name: 'Simit', kcal: 280, protein: 9 })
    expect(favs).toEqual([{ name: 'Simit', kcal: 280, protein: 9 }])
    expect(isFav({ foodFavs: favs }, 'SİMİT'.toLocaleLowerCase('tr'))).toBe(true)
    favs = toggleFav(favs, { name: 'simit' })
    expect(favs).toEqual([])
    expect(toggleFav(favs, { name: '  ' })).toEqual([])
  })
})

describe('leftToday', () => {
  const S = {
    habits: [{ id: 'a', name: 'Vitamin', days: [] }, { id: 'b', name: 'Read', days: [] }],
    daily: { [D]: { done: { a: true }, steps: 4000, water: 2500, food: [{ kcal: 500, protein: 40 }] } },
  }
  const goals = { steps: 10000, water: 2500, protein: 120 }
  it('lists the workout, open tasks and goals not reached, in order', () => {
    const left = leftToday({ S, iso: D, goals, workout: { due: true, done: false } })
    expect(left).toEqual([
      { kind: 'workout' },
      { kind: 'habit', id: 'b', name: 'Read' },
      { kind: 'steps', left: 6000 },
      { kind: 'protein', left: 80 },
    ])
  })
  it('a done workout or a rest day leaves nothing to train', () => {
    expect(leftToday({ S, iso: D, goals, workout: { due: true, done: true } })[0].kind).toBe('habit')
    expect(leftToday({ S, iso: D, goals, workout: {} })[0].kind).toBe('habit')
    expect(leftToday({ S, iso: D, goals, workout: { active: true } })[0]).toEqual({ kind: 'workout', active: true })
  })
  it('scores what is done', () => {
    // workout done, 1 of 2 tasks, water reached, steps and protein not: 3 of 6
    expect(todayScore({ S, iso: D, goals, workout: { due: true, done: true } })).toEqual({ done: 3, total: 6, pct: 50 })
    expect(todayScore({ S: {}, iso: D })).toEqual({ done: 0, total: 0, pct: 0 })
  })
})

describe('parseSteps', () => {
  it.each([
    ['8532', 8532], ['8.532', 8532], ['8,532', 8532], ['8 532', 8532], ['8532,4', 8532],
    ['Adım: 12.004', 12004], ['1234.6', 1235], ['0', 0], ['  950\n', 950],
  ])('%s → %s', (text, want) => expect(parseSteps(text)).toBe(want))
  it.each(['', 'abc', null, '999999'])('%s → null', text => expect(parseSteps(text)).toBe(null))
})

describe('reminder time', () => {
  it('reads HH:MM and tells whether it has passed', () => {
    expect(minutesOf('21:00')).toBe(1260)
    expect(minutesOf('25:00')).toBe(null)
    expect(pastReminder('21:00', new Date(2026, 11, 20, 21, 5))).toBe(true)
    expect(pastReminder('21:00', new Date(2026, 11, 20, 20, 59))).toBe(false)
    expect(pastReminder(null)).toBe(false)
  })
})

import { weekendStart, weighInDue, weeklyChange, motivation } from './today.js'

describe('weekly weigh-in', () => {
  // 2026-12-19 is a Saturday, 2026-12-20 a Sunday, 2026-12-21 a Monday
  it('asks on the weekend until you weigh in', () => {
    expect(weekendStart('2026-12-19')).toBe('2026-12-19')
    expect(weekendStart('2026-12-20')).toBe('2026-12-19')
    expect(weighInDue([], '2026-12-19')).toBe(true)
    expect(weighInDue([{ d: '2026-12-19', w: 80 }], '2026-12-20')).toBe(false)
    expect(weighInDue([{ d: '2026-12-18', w: 80 }], '2026-12-20')).toBe(true)
    expect(weighInDue([], '2026-12-21')).toBe(false)
  })
  it('weekly change compares with a weigh-in at least 5 days older', () => {
    expect(weeklyChange([{ d: '2026-12-12', w: 81 }, { d: '2026-12-16', w: 80.6 }, { d: '2026-12-19', w: 80.2 }])).toBe(-0.8)
    expect(weeklyChange([{ d: '2026-12-18', w: 81 }, { d: '2026-12-19', w: 80 }])).toBe(null)
    expect(weeklyChange([])).toBe(null)
  })
})

describe('motivation', () => {
  it('picks a line for the day', () => {
    expect(motivation({ score: { pct: 100, total: 3 } })[0]).toMatch(/Everything done/)
    expect(motivation({ workoutDone: true })[0]).toMatch(/Workout done/)
    expect(motivation({ streak: 3 })).toEqual(['{0} weeks in a row. Do not break the chain today.', 3])
    expect(motivation({ hour: 20, score: { pct: 20, total: 5 } })[0]).toMatch(/not over/)
    expect(typeof motivation({ seed: 7 })[0]).toBe('string')
  })
})
