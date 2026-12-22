// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest'
import { angleAt, elbowAngle, shoulderLift, createRepCounter } from './pushup.js'
import { tugAt } from '../views/Duel.jsx'

const P = (x, y, visibility = 0.9) => ({ x, y, visibility })
// a side view: the right arm only, bent to `deg` at the elbow
function side(deg) {
  const lm = Array.from({ length: 33 }, () => P(0, 0, 0.1))
  const sh = P(0.5, 0.4), el = P(0.5, 0.55)
  const r = (deg * Math.PI) / 180
  lm[12] = sh; lm[14] = el; lm[16] = P(0.5 + Math.sin(r) * 0.15, 0.55 - Math.cos(r) * 0.15)
  return lm
}
// a front view: shoulders `lift` widths above the wrists, nothing else seen
function front(lift) {
  const lm = Array.from({ length: 33 }, () => P(0, 0, 0.1))
  lm[11] = P(0.4, 0.5 - lift * 0.2); lm[12] = P(0.6, 0.5 - lift * 0.2)
  lm[15] = P(0.38, 0.5); lm[16] = P(0.62, 0.5)
  return lm
}

describe('push-up counting', () => {
  it('measures the elbow', () => {
    expect(Math.round(angleAt(P(0, 1), P(0, 0), P(1, 0)))).toBe(90)
    expect(Math.round(elbowAngle(side(170)))).toBe(170)
    expect(elbowAngle(Array.from({ length: 33 }, () => P(0, 0, 0.1)))).toBeNull()
  })

  it('counts a side-view rep on the way back up, not on a twitch', () => {
    const c = createRepCounter()
    let ms = 0
    for (const deg of [170, 160, 120, 80, 85, 140, 165, 170]) c.feed(side(deg), (ms += 100))
    expect(c.count).toBe(1)
    c.feed(side(80), (ms += 50)); c.feed(side(170), (ms += 50))   // down and up in 50 ms: no rep
    expect(c.count).toBe(1)
    for (let i = 0; i < 3; i++) { c.feed(side(75), (ms += 400)); c.feed(side(168), (ms += 400)) }
    expect(c.count).toBe(4)
  })

  it('counts from the front by how far the shoulders drop', () => {
    expect(shoulderLift(front(2))).toBeCloseTo(2, 1)
    const c = createRepCounter()
    let ms = 0
    for (let i = 0; i < 5; i++) for (const l of [2.2, 1.6, 0.9, 0.6, 1.2, 2.1]) c.feed(front(l), (ms += 120))
    expect(c.count).toBeGreaterThanOrEqual(4)
    expect(c.count).toBeLessThanOrEqual(5)
  })

  it('needs someone in view', () => {
    const c = createRepCounter()
    expect(c.feed(null, 0)).toMatchObject({ count: 0, by: null })
  })
})

describe('the tug bar', () => {
  it('starts in the middle and leans to the leader without filling up', () => {
    expect(tugAt(0, 0)).toBe(0.5)
    expect(tugAt(5, 2)).toBeGreaterThan(0.5)
    expect(tugAt(2, 5)).toBeLessThan(0.5)
    expect(tugAt(60, 0)).toBe(0.92)
    expect(tugAt(0, 60)).toBe(0.08)
  })
})
