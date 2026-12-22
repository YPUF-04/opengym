// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest'
import { angleAt, elbowAngle, shoulderLift, createRepCounter, createSnapCounter } from './pushup.js'
import { tugAt } from '../views/Duel.jsx'

const P = (x, y, visibility = 0.9) => ({ x, y, visibility })
const blank = () => Array.from({ length: 33 }, () => P(0, 0, 0.1))
// side view, lying in a plank: shoulder at (0.3, sy), hip, ankle in line; right arm bent to `deg`
function side(deg, drop = (170 - deg) / 900, upright = false) {
  const lm = blank()
  const sy = 0.45 + drop
  if (upright) { lm[12] = P(0.5, 0.3); lm[24] = P(0.5, 0.6); lm[28] = P(0.5, 0.9) }
  else { lm[12] = P(0.3, sy); lm[24] = P(0.6, sy + 0.02); lm[28] = P(0.9, sy + 0.04) }
  const sh = lm[12], el = P(sh.x, sh.y + 0.15)
  const r = (deg * Math.PI) / 180
  lm[14] = el; lm[16] = P(el.x + Math.sin(r) * 0.15, el.y - Math.cos(r) * 0.15)
  return lm
}
// front view (phone ahead of the head): hands on the floor at y=0.8, shoulders `lift` widths above
function front(lift, { handY = 0.8, handX = 0 } = {}) {
  const lm = blank()
  const w = 0.2, sy = 0.8 - lift * w
  lm[11] = P(0.4, sy); lm[12] = P(0.6, sy); lm[0] = P(0.5, sy - 0.08)
  lm[15] = P(0.35 + handX, handY); lm[16] = P(0.65 + handX, handY)
  return lm
}

describe('push-up counting', () => {
  it('measures the elbow', () => {
    expect(Math.round(angleAt(P(0, 1), P(0, 0), P(1, 0)))).toBe(90)
    expect(Math.round(elbowAngle(side(170)))).toBe(170)
    expect(elbowAngle(blank())).toBeNull()
  })

  it('counts a side-view rep in a plank, not a twitch', () => {
    const c = createRepCounter()
    let ms = 0
    for (const deg of [170, 160, 120, 80, 85, 140, 165, 170]) c.feed(side(deg), (ms += 100))
    expect(c.count).toBe(1)
    c.feed(side(80), (ms += 50)); c.feed(side(170), (ms += 50))   // down and up in 50 ms: no rep
    expect(c.count).toBe(1)
    for (let i = 0; i < 3; i++) { c.feed(side(75), (ms += 400)); c.feed(side(168), (ms += 400)) }
    expect(c.count).toBe(4)
  })

  it('does not count an arm bending while standing, or a bend without the body going down', () => {
    const c = createRepCounter()
    let ms = 0
    for (let i = 0; i < 4; i++) for (const deg of [170, 80, 170]) c.feed(side(deg, 0, true), (ms += 300))
    expect(c.count).toBe(0)
    for (let i = 0; i < 4; i++) for (const deg of [170, 80, 170]) c.feed(side(deg, 0), (ms += 300))
    expect(c.count).toBe(0)
  })

  it('counts from the front when the shoulders and head go down to the hands', () => {
    expect(shoulderLift(front(2))).toBeCloseTo(2, 1)
    const c = createRepCounter()
    let ms = 0
    for (let i = 0; i < 5; i++) for (const l of [2.2, 2.0, 1.4, 0.9, 0.8, 1.5, 2.1, 2.2]) c.feed(front(l), (ms += 100))
    expect(c.count).toBe(5)
  })

  it('does not count a hand rocked back and forth in front of the camera', () => {
    const c = createRepCounter()
    let ms = 0
    // shoulders stay; the hands move up and down (so "lift" changes), as a waving hand does
    for (let i = 0; i < 6; i++) for (const hy of [0.8, 0.7, 0.6, 0.5, 0.6, 0.8]) c.feed(front(2, { handY: hy }), (ms += 100))
    expect(c.count).toBe(0)
    // hands up above the shoulders: not on the floor at all
    expect(c.feed(front(-1), (ms += 100))).toMatchObject({ by: null, why: 'hands' })
  })

  it('needs someone in view', () => {
    const c = createRepCounter()
    expect(c.feed(null, 0)).toMatchObject({ count: 0, by: null })
  })

  it('test mode: a snap is a rep, background noise is not', () => {
    const s = createSnapCounter()
    let ms = 0
    for (let i = 0; i < 20; i++) s.feed(0.05, (ms += 20))
    s.feed(0.6, (ms += 20)); s.feed(0.2, (ms += 20))
    for (let i = 0; i < 20; i++) s.feed(0.05, (ms += 20))
    s.feed(0.7, (ms += 20))
    expect(s.count).toBe(2)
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
