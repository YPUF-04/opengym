import { describe, it, expect, vi } from 'vitest'
import { rankOf, RANKS, placed, boardLine, onlineError, toStored, fromStored, mergeSteps, spiritOf, xpOf, rpc, newSecret, ONLINE_KINDS } from './online.js'
import { withDay } from './daily.js'

describe('ranks', () => {
  it('climbs with XP and tells what is left to the next', () => {
    expect(rankOf(0)).toMatchObject({ key: 'Rookie', level: 1, pct: 0, toNext: 200 })
    expect(rankOf(400)).toMatchObject({ key: 'Bronze', level: 2, pct: 50, toNext: 200 })
    expect(rankOf(25000)).toMatchObject({ key: 'Champion', next: null, pct: 100 })
    expect(rankOf(undefined).key).toBe('Rookie')
    for (let i = 1; i < RANKS.length; i++) expect(RANKS[i].xp).toBeGreaterThan(RANKS[i - 1].xp)
  })
})

describe('board', () => {
  const board = [{ name: 'Ali', score: 50 }, { name: 'Sen', score: 30, me: true }, { name: 'Can', score: 50 }]
  it('places ties together', () => {
    expect(placed(board).map(r => [r.name, r.place])).toEqual([['Ali', 1], ['Can', 1], ['Sen', 3]])
  })
  it('says how far you are from the next one, or how far ahead', () => {
    expect(boardLine(board)).toEqual({ key: '{0} more to pass {1}', args: [21, 'Can'] })
    expect(boardLine([{ name: 'Sen', score: 80, me: true }, { name: 'Ali', score: 50 }])).toEqual({ key: 'You lead by {0}', args: [30] })
    expect(boardLine([{ name: 'Sen', score: 1, me: true }])).toBe(null)
  })
})

describe('units and errors', () => {
  it('running is stored in metres', () => {
    expect(toStored('running', 5.2)).toBe(5200)
    expect(fromStored('running', 5230)).toBe(5.2)
    expect(toStored('pushups', 20)).toBe(20)
  })
  it('every kind has quick amounts and a unit', () => {
    for (const k of Object.values(ONLINE_KINDS)) { expect(k.quick.length).toBeGreaterThan(0); expect(k.unit).toBeTruthy() }
  })
  it('turns database messages into ones a person can act on', () => {
    expect(onlineError(new Error('name taken'))).toMatch(/taken/)
    expect(onlineError(new Error('weird'))).toMatch(/internet/)
  })
})

describe('steps from the Shortcut', () => {
  it('keeps the larger of what is there and what came in', () => {
    const daily = { '2026-12-19': { steps: 9000 }, '2026-12-20': { steps: 1200 } }
    const { daily: out, changed } = mergeSteps(daily, { '2026-12-19': 8000, '2026-12-20': 6400, '2026-12-18': 0 }, withDay)
    expect(out['2026-12-19'].steps).toBe(9000)
    expect(out['2026-12-20'].steps).toBe(6400)
    expect(changed).toEqual(['2026-12-20'])
  })
})

describe('who you are most like', () => {
  it('follows what earns you most XP, and a long run makes you Rock Lee', () => {
    expect(spiritOf({ totals: {} }).key).toBe('rookie')
    expect(spiritOf({ totals: { pushups: 300, running: 3000 } }).key).toBe('saitama')
    expect(spiritOf({ totals: { pushups: 100, running: 5000 } }).key).toBe('flash')
    expect(spiritOf({ totals: { pullups: 50, pushups: 100 } }).key).toBe('spiderman')
    expect(spiritOf({ totals: { pushups: 100 }, best_streak: 20 }).key).toBe('rocklee')
    expect(xpOf('plank', 61)).toBe(30)
  })
})

describe('rpc', () => {
  it('posts to the function with the public key and throws the database message', async () => {
    const ok = vi.fn(async () => ({ ok: true, text: async () => '"ABC234"' }))
    expect(await rpc('gg_join', { p_code: 'x' }, ok)).toBe('ABC234')
    expect(ok.mock.calls[0][0]).toMatch(/\/rest\/v1\/rpc\/gg_join$/)
    expect(ok.mock.calls[0][1].headers.apikey).toMatch(/^sb_publishable_/)
    const bad = async () => ({ ok: false, status: 400, text: async () => '{"message":"name taken"}' })
    await expect(rpc('gg_hello', {}, bad)).rejects.toThrow('name taken')
  })
  it('makes v4 uuids', () => {
    expect(newSecret()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})

import { roman } from './online.js'
describe('roman', () => {
  it('writes levels in Roman numerals', () => {
    expect([1, 2, 3, 4, 5, 8, 9, 14].map(roman)).toEqual(['I', 'II', 'III', 'IV', 'V', 'VIII', 'IX', 'XIV'])
    expect(roman(0)).toBe('I')
  })
})
