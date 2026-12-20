import { describe, it, expect } from 'vitest'
import { createStepCounter } from './pedometer.js'

// Readings at 50 Hz: gravity on z plus a bounce of `amp` m/s² at `hz` per second, with a little noise.
function walk(counter, { seconds, hz, amp, noise = 0.15, t0 = 0, seed = 1 }) {
  let r = seed
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * noise
  let steps = 0
  for (let i = 0; i < seconds * 50; i++) {
    const t = t0 + i * 20
    steps = counter.push(rnd(), rnd(), 9.81 + amp * Math.sin(2 * Math.PI * hz * (t / 1000)) + rnd(), t)
  }
  return steps
}

describe('createStepCounter', () => {
  it('counts a normal walk within a few steps', () => {
    const c = createStepCounter()
    const steps = walk(c, { seconds: 30, hz: 1.8, amp: 3 })
    expect(steps).toBeGreaterThanOrEqual(50)
    expect(steps).toBeLessThanOrEqual(56)
  })
  it('does not count a phone lying still or shaking a little', () => {
    const c = createStepCounter()
    expect(walk(c, { seconds: 20, hz: 1.8, amp: 0.3 })).toBe(0)
  })
  it('never counts faster than people walk', () => {
    const c = createStepCounter()
    // a 6 Hz rattle would be 120 "steps" in 20 s; the gap rule caps it at about 3.5 a second
    expect(walk(c, { seconds: 20, hz: 6, amp: 4 })).toBeLessThanOrEqual(72)
  })
  it('tells whether you are walking now', () => {
    const c = createStepCounter()
    walk(c, { seconds: 5, hz: 2, amp: 3 })
    expect(c.walking(5000)).toBe(true)
    expect(c.walking(9000)).toBe(false)
  })
  it('ignores bad readings', () => {
    const c = createStepCounter()
    expect(c.push(NaN, 0, 0, 0)).toBe(0)
    expect(c.steps).toBe(0)
  })
})
