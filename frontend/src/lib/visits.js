// The days you opened GearlyGym, for the flame: how many days in a row you have come back.
// Kept on the phone, the last 60 days only.
import { shiftIso } from './daily.js'

export function withVisit(visits, iso) {
  const list = Array.isArray(visits) ? visits.filter(d => typeof d === 'string') : []
  if (!list.includes(iso)) list.push(iso)
  return list.sort().slice(-60)
}

/** Days in a row up to today (or up to yesterday, while today has not been opened yet). */
export function visitStreak(visits, today) {
  const set = new Set(Array.isArray(visits) ? visits : [])
  let day = set.has(today) ? today : shiftIso(today, -1)
  let n = 0
  while (set.has(day)) { n++; day = shiftIso(day, -1) }
  return n
}
