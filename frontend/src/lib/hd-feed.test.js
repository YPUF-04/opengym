import { describe, it, expect } from 'vitest'
import { itemsFor, pendingItems, flushFeed, feedConf, setFeedConf, HD_FEED_URL } from './hd-feed.js'

const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v) }, m } }
const base = () => ({
  unit: 'kg', online: { secret: 's', admin: true },
  bodyweight: [{ d: '2026-12-20', w: 92.4 }, { d: '2026-12-22', w: 91.84 }],
  daily: { '2026-12-22': { steps: 8123, food: [{ protein: 40 }, { protein: 22.5 }] } },
  dailyGoals: { steps: 9000, protein: 150 },
  workouts: [{ id: 'w', d: '2026-12-22', entries: [] }],
  dayPhotos: {},
})

describe('goals app feed', () => {
  it('lists the day as the goals app wants it', () => {
    expect(itemsFor(base(), '2026-12-22')).toEqual([
      { day: '2026-12-22', kind: 'weight', value: 91.8 },
      { day: '2026-12-22', kind: 'steps', value: 8123 },
      { day: '2026-12-22', kind: 'steps_goal', value: 9000 },
      { day: '2026-12-22', kind: 'workout', value: 1 },
      { day: '2026-12-22', kind: 'protein', value: 62.5 },
      { day: '2026-12-22', kind: 'protein_goal', value: 150 },
    ])
  })
  it('weight in lb goes out in kg, and no steps, workout or photo on an empty day', () => {
    const S = { ...base(), unit: 'lb', bodyweight: [{ d: '2026-12-21', w: 200 }] }
    expect(itemsFor(S, '2026-12-21').map(i => i.kind)).toEqual(['weight', 'steps_goal', 'protein_goal'])
    expect(itemsFor(S, '2026-12-21')[0].value).toBe(90.7)
  })
  it('a progress photo filed under the day counts', () => {
    const h = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
    const S = { ...base(), dayPhotos: { [h]: { d: '2026-12-22', m: { kind: 'image', hash: h, mime: 'image/jpeg', size: 1000, width: 800, height: 1000 } } } }
    expect(itemsFor(S, '2026-12-22').some(i => i.kind === 'photo' && i.value === 1)).toBe(true)
  })
  it('sends only what changed, and nothing while off, without a key or for a non-admin', async () => {
    const ls = mem(), calls = []
    const fetchFn = async (url, opts) => { calls.push({ url, opts }); return { ok: true } }
    expect(await flushFeed({ S: base(), fetchFn, ls, today: '2026-12-22' })).toBe('off')
    setFeedConf({ on: true, key: ' k1 ' }, ls)
    expect(feedConf(ls)).toEqual({ on: true, key: ' k1 ' })
    expect(await flushFeed({ S: { ...base(), online: { secret: 's' } }, fetchFn, ls, today: '2026-12-22' })).toBe('off')
    expect(await flushFeed({ S: base(), fetchFn, ls, today: '2026-12-22' })).toBe('sent')
    expect(calls[0].url).toBe(HD_FEED_URL)
    expect(calls[0].opts.headers).toEqual({ 'x-hd-key': 'k1', 'Content-Type': 'application/json' })
    const body = JSON.parse(calls[0].opts.body)
    expect(body.source).toBe('gearlygym')
    expect(body.items).toContainEqual({ day: '2026-12-20', kind: 'weight', value: 92.4 })
    expect(await flushFeed({ S: base(), fetchFn, ls, today: '2026-12-22' })).toBe('idle')
    const more = base(); more.daily['2026-12-22'].steps = 9500
    expect(await flushFeed({ S: more, fetchFn, ls, today: '2026-12-22' })).toBe('sent')
    expect(JSON.parse(calls[1].opts.body).items).toEqual([{ day: '2026-12-22', kind: 'steps', value: 9500 }])
  })
  it('a failed send is kept and goes out on the next try', async () => {
    const ls = mem()
    setFeedConf({ on: true, key: 'k' }, ls)
    expect(await flushFeed({ S: base(), fetchFn: async () => { throw new Error('offline') }, ls, today: '2026-12-22' })).toBe('failed')
    expect(await flushFeed({ S: base(), fetchFn: async () => ({ ok: false, status: 500 }), ls, today: '2026-12-22' })).toBe('failed')
    expect(pendingItems(base(), {}, '2026-12-22').length).toBeGreaterThan(0)
    expect(await flushFeed({ S: base(), fetchFn: async () => ({ ok: true }), ls, today: '2026-12-22' })).toBe('sent')
  })
})
