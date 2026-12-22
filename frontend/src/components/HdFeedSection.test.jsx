// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HdFeedSection from './HdFeedSection.jsx'
import { feedConf } from '../lib/hd-feed.js'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const state = vi.hoisted(() => ({ S: { online: { secret: 's', admin: true } } }))
vi.mock('../store/useStore.js', () => {
  const useStore = sel => sel({ S: state.S })
  useStore.getState = () => ({ S: state.S })
  return { useStore }
})
vi.mock('../store/useUI.js', () => ({ useUI: { getState: () => ({ toast: () => {} }) } }))

let root, host
beforeEach(() => { localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('goals app setting', () => {
  it('is hidden from anyone but the admin', () => {
    state.S = { online: { secret: 's', admin: false } }
    act(() => root.render(<HdFeedSection />))
    expect(host.textContent).toBe('')
  })
  it('pasting the key saves it and turns sending on', () => {
    state.S = { online: { secret: 's', admin: true } }
    act(() => root.render(<HdFeedSection />))
    expect(host.querySelector('[role="switch"]').getAttribute('aria-checked')).toBe('false')
    const input = host.querySelector('input')
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    act(() => { set.call(input, ' abc123 '); input.dispatchEvent(new Event('input', { bubbles: true })) })
    expect(feedConf()).toEqual({ on: true, key: 'abc123' })
    expect(host.querySelector('[role="switch"]').getAttribute('aria-checked')).toBe('true')
  })
})
