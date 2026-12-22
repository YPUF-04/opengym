// Counting push-ups from the camera. The pose model (lib/pose.js) gives 33 body points a frame;
// this turns them into reps, and it is plain arithmetic so it can be tested without a camera.
//
// Two ways to set the phone down, and each has its own checks, so waving an arm or rocking a hand
// back and forth in front of the camera counts nothing:
//   - in front of you, facing your head (the usual way, like a push-up challenge video): both
//     shoulders and both hands are seen, the hands are below the shoulders and stay where they are
//     on the floor, and the shoulders (and the head, when it is seen) go down towards the hands by
//     at least 0.6 shoulder widths and come back up;
//   - beside you, from the side: shoulder, hip and ankle (or knee) in a near straight line (at
//     least 145° at the hip), the torso flatter than upright, the elbow bending below 100° and
//     straightening past 150°, and the shoulder really dropping (15% of the torso's length).
// A rep takes at least a third of a second; a rep where the hands moved or the plank broke is dropped.

const SIDES = [
  { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
  { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
]
const NOSE = 0
const seen = (p, min = 0.5) => !!p && (p.visibility ?? 1) >= min
const vis = p => (p ? p.visibility ?? 1 : 0)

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
  const arms = SIDES.map(s => [lm[s.shoulder], lm[s.elbow], lm[s.wrist]])
    .filter(arm => arm.every(p => seen(p)))
    .sort((x, y) => Math.min(...y.map(vis)) - Math.min(...x.map(vis)))
  return arms.length ? angleAt(...arms[0]) : null
}

/** The side view: a straight plank seen from the side, or { ok: false, why }. */
export function plankOf(lm) {
  if (!Array.isArray(lm)) return { ok: false, why: 'body' }
  const s = SIDES.map(x => ({ x, v: Math.min(vis(lm[x.shoulder]), vis(lm[x.elbow]), vis(lm[x.wrist]), vis(lm[x.hip])) }))
    .sort((a, b) => b.v - a.v)[0]
  if (s.v < 0.5) return { ok: false, why: 'body' }
  const { shoulder, hip, knee, ankle } = s.x
  const sh = lm[shoulder], hp = lm[hip]
  const foot = seen(lm[ankle]) ? lm[ankle] : seen(lm[knee]) ? lm[knee] : null
  if (!foot) return { ok: false, why: 'body' }
  const torso = Math.hypot(sh.x - hp.x, sh.y - hp.y)
  if (torso < 0.05) return { ok: false, why: 'body' }
  if (Math.abs(sh.y - hp.y) > Math.abs(sh.x - hp.x)) return { ok: false, why: 'upright' }
  const line = angleAt(sh, hp, foot)
  if (line == null || line < 145) return { ok: false, why: 'bent' }
  return { ok: true, torso, shoulderY: sh.y }
}

/** The front view: shoulders and hands, hands below the shoulders. Distances in shoulder widths. */
export function frontOf(lm) {
  if (!Array.isArray(lm)) return { ok: false, why: 'body' }
  const [ls, rs, lw, rw] = [lm[11], lm[12], lm[15], lm[16]]
  if (![ls, rs, lw, rw].every(p => seen(p))) return { ok: false, why: 'body' }
  const width = Math.hypot(ls.x - rs.x, ls.y - rs.y)
  if (width < 0.05) return { ok: false, why: 'body' }
  const sy = (ls.y + rs.y) / 2, wy = (lw.y + rw.y) / 2
  if (wy <= sy) return { ok: false, why: 'hands' }   // hands up in the air: not on the floor
  const nose = seen(lm[NOSE]) ? lm[NOSE].y : null
  return { ok: true, width, lift: (wy - sy) / width, shoulderY: sy, noseY: nose, hands: [lw.x, lw.y, rw.x, rw.y] }
}

/** Kept for the old tests and the readiness hint: shoulders above the hands, in shoulder widths. */
export function shoulderLift(lm) {
  const f = frontOf(lm)
  return f.ok ? f.lift : null
}

/**
 * A rep counter fed one frame at a time: feed(landmarks, ms) → { count, phase, by, why }.
 * `by` is 'front' or 'side' while a push-up position is in view, null otherwise; `why` says what
 * is missing: 'body' (not seen), 'upright', 'bent', 'hands' (hands off the floor or moving).
 */
export function createRepCounter({ minRepMs = 330, frontDrop = 0.6, handSlack = 0.4, sideDrop = 0.15, down = 100, up = 150 } = {}) {
  let count = 0, phase = 'up', downAt = 0, mode = null
  let top = null, bottom = null, anchor = null, noseTop = null, noseBottom = null, broke = false
  let sideTop = null, sideBottom = null, torso = null
  const restart = () => { phase = 'up'; bottom = null; noseBottom = null; sideBottom = null; broke = false }
  const handsMoved = (h, w) => anchor && Math.max(...h.map((v, i) => Math.abs(v - anchor[i]))) > handSlack * w
  return {
    get count() { return count },
    reset() { count = 0; mode = null; top = null; anchor = null; noseTop = null; sideTop = null; torso = null; restart() },
    feed(lm, ms = 0) {
      const f = frontOf(lm)
      const p = f.ok ? null : plankOf(lm)
      const now = f.ok ? 'front' : p.ok ? 'side' : null
      if (now !== mode) { mode = now; top = null; anchor = null; noseTop = null; sideTop = null; restart() }
      if (!now) { if (phase === 'down') broke = true; return { count, phase, by: null, why: f.why === 'hands' ? 'hands' : (p?.why || 'body') } }

      if (now === 'front') {
        if (phase === 'up') {
          // While up, learn where the hands rest and how high the shoulders go.
          anchor = anchor ? anchor.map((v, i) => v * 0.8 + f.hands[i] * 0.2) : f.hands.slice()
          top = top == null ? f.lift : Math.max(f.lift, top * 0.97 + f.lift * 0.03)
          if (f.noseY != null) noseTop = noseTop == null ? f.noseY : Math.min(f.noseY, noseTop * 0.9 + f.noseY * 0.1)
          if (top - f.lift >= frontDrop * 0.6) { phase = 'down'; downAt = ms; bottom = f.lift; noseBottom = f.noseY; broke = !!handsMoved(f.hands, f.width) }
        } else {
          if (handsMoved(f.hands, f.width)) broke = true
          bottom = Math.min(bottom, f.lift)
          if (f.noseY != null) noseBottom = Math.max(noseBottom ?? f.noseY, f.noseY)
          if (f.lift >= top - frontDrop * 0.25 && ms - downAt >= minRepMs) {
            const deep = top - bottom >= frontDrop
            const head = noseTop == null || noseBottom == null || noseBottom - noseTop >= frontDrop * 0.4 * f.width
            if (deep && head && !broke) count++
            restart()
          } else if (f.lift > bottom + frontDrop * 2 && ms - downAt > 4000) restart()
        }
        return { count, phase, by: 'front', why: broke ? 'hands' : null }
      }

      const ang = elbowAngle(lm)
      if (ang == null) return { count, phase, by: null, why: 'body' }
      torso = torso == null ? p.torso : torso * 0.9 + p.torso * 0.1
      if (phase === 'up') {
        sideTop = sideTop == null ? p.shoulderY : Math.min(p.shoulderY, sideTop * 0.7 + p.shoulderY * 0.3)
        if (ang < down) { phase = 'down'; downAt = ms; sideBottom = p.shoulderY }
      } else {
        sideBottom = Math.max(sideBottom, p.shoulderY)
        if (ang > up && ms - downAt >= minRepMs) {
          if (!broke && sideBottom - sideTop >= sideDrop * torso) count++
          sideTop = p.shoulderY
          restart()
        }
      }
      return { count, phase, by: 'side', why: null, value: ang }
    },
  }
}

/**
 * The test counter: a finger snap (a short, loud click on the microphone) is one rep, so the
 * duel can be tried without doing push-ups. Feed it the loudness of each audio frame (0 to 1).
 */
export function createSnapCounter({ jump = 0.18, floor = 0.25, gapMs = 250 } = {}) {
  let count = 0, avg = 0, last = -Infinity
  return {
    get count() { return count },
    reset() { count = 0; avg = 0; last = -Infinity },
    feed(level, ms) {
      const hit = level > floor && level - avg > jump && ms - last > gapMs
      if (hit) { count++; last = ms }
      avg = avg * 0.85 + level * 0.15
      return { count, hit }
    },
  }
}
