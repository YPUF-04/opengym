// @vitest-environment happy-dom
// GearlyGym's first open: name, a username picked once, body numbers, a goal with its calories,
// the glass of water, then the plan. Finishing marks the profile onboarded.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { useStore } from '../store/useStore.js'

const nav = vi.fn()
vi.mock('react-router-dom', () => ({ useNavigate: () => nav }))
const calls = []
vi.mock('../lib/online.js', async orig => ({ ...(await orig()), rpc: vi.fn(async (fn, a) => { calls.push([fn, a]); return fn === 'gg_username_free' ? true : 'id' }) }))
const { default: Welcome } = await import('./Welcome.jsx')

let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  nav.mockClear(); calls.length = 0
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
  useStore.setState(s => ({ S: { ...s.S, online: null, onboarded: null, bodyInfo: null, dailyGoals: null, bodyweight: [] }, user: null }))
})
afterEach(() => { act(() => root.unmount()); host.remove() })
const btn = label => [...host.querySelectorAll('button')].find(b => b.textContent.includes(label))
const type = (el, v) => { const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set; set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }

describe('Welcome', () => {
  it('walks through name, username, body, goal and plan', async () => {
    await act(async () => root.render(<Welcome />))
    await act(async () => btn('Let’s go').click())
    await act(async () => type(host.querySelector('input'), 'Yusuf'))
    await act(async () => btn('Continue').click())
    await act(async () => type(host.querySelector('.wl-at-in'), 'Yusuf_04'))
    await act(async () => { await new Promise(r => setTimeout(r, 450)) })
    expect(host.textContent).toContain('Available')
    await act(async () => btn('Continue').click())
    expect(calls.find(c => c[0] === 'gg_hello')[1]).toMatchObject({ p_name: 'Yusuf', p_username: 'yusuf_04' })
    expect(useStore.getState().S.online).toMatchObject({ name: 'Yusuf', username: 'yusuf_04' })
    expect(host.textContent).toContain('Nice to meet you, Yusuf!')
    await act(async () => btn('Continue').click())
    await act(async () => btn('Lose weight faster').click())
    expect(useStore.getState().S.bodyInfo).toMatchObject({ goal: 'lose', pace: 'fast' })
    await act(async () => btn('330 ml').click())
    expect(useStore.getState().S.dailyGoals.glass).toBe(330)
    await act(async () => btn('Continue').click())
    await act(async () => btn('Build my plan').click())
    expect(useStore.getState().S.onboarded).toBeTruthy()
    expect(nav).toHaveBeenCalledWith('/program', { replace: true })
  })
})
