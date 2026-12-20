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

const wait = ms => act(async () => { await new Promise(r => setTimeout(r, ms)) })
const typeNum = v => act(async () => type(host.querySelector('.wl-big input'), v))

describe('Welcome', () => {
  it('asks one thing at a time, follows the goal, and builds the plan', async () => {
    await act(async () => root.render(<Welcome />))
    await act(async () => btn('Light').click())
    expect(useStore.getState().S.theme).toBe('light')
    await act(async () => btn('Create an account').click())
    await act(async () => type(host.querySelector('input'), 'Yusuf'))
    await act(async () => btn('Continue').click())
    await act(async () => type(host.querySelector('.wl-at-in'), 'Yusuf_04'))
    await wait(450)
    expect(host.textContent).toContain('Available')
    await act(async () => btn('Continue').click())
    const pws = host.querySelectorAll('.acc-pw input')
    await act(async () => { type(pws[0], 'secret12'); type(pws[1], 'secret12') })
    await act(async () => btn('Create my account').click())
    expect(calls.find(c => c[0] === 'gg_hello')[1]).toMatchObject({ p_name: 'Yusuf', p_username: 'yusuf_04' })
    expect(calls.find(c => c[0] === 'gg_secure')[1]).toMatchObject({ p_password: 'secret12' })
    expect(useStore.getState().S.online).toMatchObject({ name: 'Yusuf', username: 'yusuf_04' })
    expect(JSON.stringify(useStore.getState().S)).not.toContain('secret12')   // the password is never kept
    expect(host.textContent).toContain('Nice to meet you, Yusuf!')
    await act(async () => btn('Male').click()); await wait(220)
    expect(host.textContent).toContain('How old are you?')
    await typeNum('24'); await act(async () => btn('Continue').click())
    expect(host.textContent).toContain('How much do you weigh?')
    await typeNum('96'); await act(async () => btn('Continue').click())
    expect(host.textContent).toContain('How tall are you?')
    await typeNum('180'); await act(async () => btn('Continue').click())
    expect(host.textContent).toContain('How active are you during the day?')
    await act(async () => btn('Some').click()); await wait(220)
    await act(async () => btn('Burn fat').click()); await wait(220)
    expect(useStore.getState().S.bodyInfo).toMatchObject({ goal: 'lose', age: 24, height: 180 })
    expect(host.textContent).toContain('What weight do you want to reach?')
    await typeNum('85'); await act(async () => btn('Continue').click())
    expect(useStore.getState().S.targetW).toBe(85)
    expect(host.textContent).toContain('How fast do you want to lose it?')
    const before = useStore.getState().S.dailyGoals.water
    await act(async () => btn('Fast').click()); await wait(220)
    expect(useStore.getState().S.bodyInfo.pace).toBe('fast')
    expect(useStore.getState().S.dailyGoals.water).toBeGreaterThan(before)   // losing fast: more water
    await act(async () => btn('I used to train, then stopped').click()); await wait(220)
    await act(async () => btn('3 days').click()); await wait(220)
    await act(async () => btn('About 45 minutes').click()); await wait(220)
    await act(async () => btn('At home').click()); await wait(220)
    expect(host.textContent).toContain('What do you have at home?')
    await act(async () => btn('Dumbbells').click())
    await act(async () => btn('Continue').click())
    expect(host.textContent).toContain('Which dumbbells do you have?')
    const bell = w => [...host.querySelectorAll('.wl-bell-w')].find(b => b.textContent.startsWith(w + ' kg'))
    await act(async () => bell('5').click())
    await act(async () => bell('10').click())
    await act(async () => bell('10').click())
    expect(bell('10').textContent).toContain('×2')
    await act(async () => btn('Continue').click())
    await act(async () => btn('330 ml').click())
    expect(useStore.getState().S.dailyGoals.glass).toBe(330)
    await act(async () => btn('Build my plan').click())
    expect(host.textContent).toContain('Preparing your plan…')
    for (let i = 0; i < 8 && !host.textContent.includes('Your plan is ready'); i++) await wait(700)
    expect(host.textContent).toContain('Your plan is ready, Yusuf!')
    const S = useStore.getState().S
    expect(S.program.answers).toMatchObject({ goal: 'lose', level: 'new', days: 3, minutes: 45, where: 'home', dumbbells: [5, 10] })
    expect(S.dumbbellCounts).toEqual({ 5: 1, 10: 2 })
    await act(async () => btn('Let’s go').click())
    expect(useStore.getState().S.onboarded).toBeTruthy()
    expect(nav).toHaveBeenCalledWith('/home', { replace: true })
  }, 15000)

  it('asks a muscle goal what it eats, and skips home questions at the gym', async () => {
    useStore.setState(s => ({ S: { ...s.S, targetW: null, online: { secret: 'x', name: 'Ali', username: 'ali' }, bodyInfo: { sex: 'male', age: 30, height: 175, activity: 1.375 } } }))
    await act(async () => root.render(<Welcome />))
    const go = async label => { const b = btn(label); if (!b) throw new Error('no ' + label + ' in ' + host.textContent.slice(0, 160)); await act(async () => b.click()); await wait(220) }
    await go('Create an account'); await go('Continue'); await go('Continue'); await go('Create my account')
    await go('Male'); await go('Continue')
    await typeNum('70'); await go('Continue'); await go('Continue'); await go('Some')
    await go('Build muscle')
    await go('Skip')
    expect(host.textContent).toContain('To build muscle you eat a little more')
    await go('Continue')
    await go('A year or more'); await go('4 days'); await go('An hour'); await go('At the gym')
    expect(host.textContent).not.toContain('What do you have at home?')
    expect(host.textContent).toContain('Water a day')
  }, 15000)
})
