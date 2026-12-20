// @vitest-environment happy-dom
// GearlyGym online: no name yet asks for one; with a name the board shows ranks, streaks and a
// cheer button for friends, and the admin gets the admin panel button.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { useStore } from '../store/useStore.js'

const calls = []
vi.mock('../lib/online.js', async orig => {
  const real = await orig()
  return {
    ...real,
    rpc: vi.fn(async (fn, args) => {
      calls.push([fn, args])
      if (fn === 'gg_whoami') return { id: 'me', name: 'Yusuf', admin: true, xp: 650 }
      if (fn === 'gg_my_cheers') return { xp: 650, cheers: [{ from: 'Ali' }] }
      if (fn === 'gg_league') return []
      if (fn === 'gg_mine') return [{
        code: 'ABC234', title: 'Push-up race', kind: 'pushups', mode: 'total', ends_at: new Date(Date.now() + 5 * 864e5).toISOString(),
        board: [{ id: 'me', name: 'Yusuf', score: 80, me: true, today: 20, streak: 3, xp: 650, cheers: 0 },
          { id: 'a', name: 'Ali', score: 120, me: false, today: 0, streak: 5, xp: 1600, cheers: 1 }],
      }]
      return null
    }),
  }
})
vi.mock('../sheets.jsx', () => ({ confirmSheet: vi.fn() }))
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
const { default: OnlineChallenges } = await import('./OnlineChallenges.jsx')

let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  calls.length = 0
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })
const flush = async () => { for (let i = 0; i < 5; i++) await act(async () => { await Promise.resolve() }) }

describe('OnlineChallenges', () => {
  it('asks for a name first', async () => {
    useStore.setState(s => ({ S: { ...s.S, online: null } }))
    await act(async () => root.render(<OnlineChallenges />))
    expect(host.textContent).toContain('Pick my name')
    expect(calls).toEqual([])
  })

  it('shows ranks, the gap to the leader, streaks and cheers', async () => {
    useStore.setState(s => ({ S: { ...s.S, online: { secret: 'sec', name: 'Yusuf' } } }))
    await act(async () => root.render(<OnlineChallenges />))
    await flush()
    const text = host.textContent
    expect(text).toContain('Silver')          // 650 XP
    expect(text).toContain('Gold')            // Ali, 1600 XP
    expect(text).toContain('41 more to pass Ali')
    expect(text).toContain('Ali cheered you on!')
    expect(host.querySelectorAll('.gg-cheer')).toHaveLength(1)   // not for yourself
    expect(host.querySelector('[aria-label="Admin panel"]')).toBeTruthy()
    await act(async () => host.querySelector('.gg-cheer').click())
    expect(calls.find(c => c[0] === 'gg_cheer')[1]).toMatchObject({ p_secret: 'sec', p_code: 'ABC234', p_to: 'a' })
  })
})
