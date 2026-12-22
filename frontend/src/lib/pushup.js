// Counting push-ups from the camera. The pose model (lib/pose.js) gives 33 body points a frame;
// this turns them into reps, and it is plain arithmetic so it can be tested without a camera.
//
// Two ways to read a push-up, whichever the phone can see:
//   - from the side: the elbow angle (shoulder, elbow, wrist). Down below 100°, up above 150°.
//   - from the front (phone on the floor ahead of you): how far the shoulders are above the
//     wrists, measured in shoulder widths so it does not matter how far away the phone is.
// A rep counts when you come back up after going down. Points the model is unsure of are skipped,
// and a rep needs at least a third of a second, so a twitch or a shake of the phone is no rep.

const L = { shoulder: [11, 12], elbow: [13, 14], wrist: [15, 16] }
const seen = (p, min = 0.5) => p && (p.visibility ?? 1) >= min

/** The angle at b, in degrees, between a-b and c-b. */
export function angleAt(a, b, c) {
  const v1 = [a.x - b.x, a.y - b.y], v2 = [c.x - b.x, c.y - b.y]
  const n = Math.hypot(...v1) * Math.hypot(...v2)
  if (!n) return null
  return (Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / n))) * 180) / Math.PI
}

/** The elbow angle of the arm the camera sees best, or null. */
export function elbowAngle(lm) {
  if (!Array.isArray(lm)) return null
  const arms = [0, 1].map(i => [lm[L.shoulder[i]], lm[L.elbow[i]], lm[L.wrist[i]]])
    .filter(arm => arm.every(p => seen(p)))
    .sort((x, y) => Math.min(...y.map(p => p.visibility ?? 1)) - Math.min(...x.map(p => p.visibility ?? 1)))
  return arms.length ? angleAt(...arms[0]) : null
}

/** Shoulders above the wrists, in shoulder widths (big when up, small when down), or null. */
export function shoulderLift(lm) {
  if (!Array.isArray(lm)) return null
  const [ls, rs, lw, rw] = [lm[11], lm[12], lm[15], lm[16]]
  if (![ls, rs, lw, rw].every(p => seen(p, 0.4))) return null
  const width = Math.hypot(ls.x - rs.x, ls.y - rs.y)
  if (width < 0.03) return null
  return ((lw.y + rw.y) / 2 - (ls.y + rs.y) / 2) / width
}

/**
 * A rep counter fed one frame at a time: feed(landmarks, ms) → { count, phase, by }.
 * `by` says what it went by: 'angle', 'lift' or null when nobody is in view.
 */
export function createRepCounter({ down = 100, up = 150, minRepMs = 330 } = {}) {
  let count = 0, phase = 'up', downAt = 0
  let lo = Infinity, hi = -Infinity   // the range of the front view, learned as you go
  return {
    get count() { return count },
    reset() { count = 0; phase = 'up'; lo = Infinity; hi = -Infinity },
    feed(lm, ms = 0) {
      const ang = elbowAngle(lm)
      if (ang != null) {
        if (phase === 'up' && ang < down) { phase = 'down'; downAt = ms }
        else if (phase === 'down' && ang > up && ms - downAt >= minRepMs) { phase = 'up'; count++ }
        return { count, phase, by: 'angle', value: ang }
      }
      const lift = shoulderLift(lm)
      if (lift == null) return { count, phase, by: null, value: null }
      lo = Math.min(lo, lift); hi = Math.max(hi, lift)
      const span = hi - lo
      if (span < 0.35) return { count, phase, by: 'lift', value: lift }   // not moving enough yet to tell
      if (phase === 'up' && lift < lo + span * 0.35) { phase = 'down'; downAt = ms }
      else if (phase === 'down' && lift > lo + span * 0.7 && ms - downAt >= minRepMs) { phase = 'up'; count++ }
      return { count, phase, by: 'lift', value: lift }
    },
  }
}
