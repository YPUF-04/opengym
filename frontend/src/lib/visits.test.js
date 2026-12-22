import { describe, test, expect } from 'vitest'
import { withVisit, visitStreak } from './visits.js'

describe('streak flame', () => {
  test('counts days in a row up to today, or up to yesterday before today is opened', () => {
    const v = ['2026-12-19', '2026-12-20', '2026-12-21']
    expect(visitStreak(v, '2026-12-21')).toBe(3)
    expect(visitStreak(v, '2026-12-22')).toBe(3)
    expect(visitStreak(v, '2026-12-23')).toBe(0)
    expect(visitStreak(withVisit(v, '2026-12-22'), '2026-12-22')).toBe(4)
  })
  test('keeps one entry a day and only the last 60', () => {
    expect(withVisit(['2026-12-22'], '2026-12-22')).toEqual(['2026-12-22'])
    const many = Array.from({ length: 70 }, (_, i) => '2026-10-' + String(i % 28 + 1).padStart(2, '0') + 'x' + i)
    expect(withVisit(many, '2026-12-22').length).toBe(60)
  })
})
