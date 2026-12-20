// A step counter for the phone's motion sensor while GearlyGym is open (the iPhone web app cannot
// read Apple Health). Each reading of the accelerometer, gravity included, goes in; a step is a
// peak of the smoothed magnitude that rises clearly above the running average, at least
// `minGap` ms after the last one (people walk at about 1.5 to 2.5 steps a second).
//
// Pure: no sensors here, so it can be tested with made-up readings. components/WalkSheet.jsx
// feeds it from `devicemotion`.

export function createStepCounter({ threshold = 1.1, minGap = 280, maxGap = 2000, smooth = 0.25 } = {}) {
  let steps = 0
  let avg = null      // slow running average (gravity and posture)
  let f = null        // smoothed magnitude
  let prev = null, prev2 = null
  let lastStep = -Infinity
  return {
    /** One reading in m/s²; `t` in ms. Returns the steps so far. */
    push(x, y, z, t) {
      const mag = Math.sqrt((x || 0) ** 2 + (y || 0) ** 2 + (z || 0) ** 2)
      if (!Number.isFinite(mag)) return steps
      f = f == null ? mag : f + smooth * (mag - f)
      avg = avg == null ? mag : avg + 0.02 * (mag - avg)
      // `prev` is a peak when it is above both neighbours and clearly above the average
      if (prev != null && prev2 != null && prev > prev2 && prev >= f && prev - avg > threshold) {
        const gap = t - lastStep
        if (gap >= minGap) {
          steps++
          lastStep = t
        }
      }
      prev2 = prev
      prev = f
      return steps
    },
    get steps() { return steps },
    /** Whether a step came in the last `maxGap` ms (walking right now). */
    walking(t) { return t - lastStep <= maxGap },
  }
}
