// @vitest-environment happy-dom
// GearlyGym's Home: Start begins today's workout in the guided view, a quick food is logged with
// one tap, and the list of what is left lets you tick a task off right there.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { useStore } from '../store/useStore.js'
import { todayISO } from '../lib/format.js'
import { beginWorkout } from '../sheets.jsx'
import SimpleHome from './SimpleHome.jsx'

const nav = vi.fn()
vi.mock('react-router-dom', () => ({ useNavigate: () => nav }))
vi.mock('../sheets.jsx', () => ({ beginWorkout: vi.fn(), bwSheet: vi.fn(), goalSheet: vi.fn() }))
vi.mock('../views/Daily.jsx', () => ({ foodSheet: vi.fn() }))

const routines = [{ id: 'r1', name: 'Push', emoji: null, ex: [{ id: '0025' }, { id: '0289' }] }]
const everyDay = { 0: ['r1'], 1: ['r1'], 2: ['r1'], 3: ['r1'], 4: ['r1'], 5: ['r1'], 6: ['r1'] }

let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  nav.mockClear(); beginWorkout.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const setS = (over = {}) => useStore.setState(s => ({
  S: { ...s.S, routines, week: everyDay, dayPlan: {}, workouts: [], active: null, bodyweight: [], habits: [], daily: {}, foodFavs: [], program: null, ...over },
  user: null,
}))
const render = () => act(() => root.render(<SimpleHome />))

describe('SimpleHome', () => {
  it('Start begins today’s workout in the guided view', () => {
    setS()
    render()
    const go = host.querySelector('.g-go')
    expect(go.textContent).toContain('Start')
    act(() => go.click())
    expect(beginWorkout).toHaveBeenCalledWith(['r1'], null, { view: 'focus' })
  })

  it('with no plan at all, Start sets one up', () => {
    setS({ routines: [], week: {} })
    render()
    act(() => host.querySelector('.g-go').click())
    expect(nav).toHaveBeenCalledWith('/program')
  })

  it('one tap on a quick food logs it for today', () => {
    setS({ foodFavs: [{ name: 'My breakfast', kcal: 420, protein: 18 }] })
    render()
    const chip = [...host.querySelectorAll('.qf-chip')].find(b => b.textContent.includes('My breakfast'))
    act(() => chip.click())
    const food = useStore.getState().S.daily[todayISO()].food
    expect(food).toHaveLength(1)
    expect(food[0]).toMatchObject({ name: 'My breakfast', kcal: 420, protein: 18 })
  })

  it('lists what is left and ticks a task off in place', () => {
    setS({ habits: [{ id: 'h1', name: 'Vitamins', days: [] }] })
    render()
    const row = [...host.querySelectorAll('.g-left-row')].find(r => r.textContent.includes('Vitamins'))
    act(() => row.querySelector('[role=checkbox]').click())
    expect(useStore.getState().S.daily[todayISO()].done).toEqual({ h1: true })
  })
})
