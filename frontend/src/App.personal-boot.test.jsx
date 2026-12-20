// @vitest-environment happy-dom
// GearlyGym's personal build (VITE_PERSONAL=1) opens on the welcome. It once threw on its first
// render (a value read before it was declared) and left a black screen, so it is booted here.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

vi.mock('./lib/sound.js', () => ({ setPlayOnSilent: vi.fn(), setVibrate: vi.fn(), setAlarmBuzzer: vi.fn() }))
globalThis.IS_REACT_ACT_ENVIRONMENT = true

it('boots the personal build onto the welcome', async () => {
  vi.stubEnv('VITE_PERSONAL', '1')
  vi.resetModules()
  const { default: App } = await import('./App.jsx')
  const { DEF, useStore } = await import('./store/useStore.js')
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)) })
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(<App />) })
  await act(async () => { await new Promise(r => setTimeout(r, 800)) })
  expect(host.querySelector('.wl-title')?.textContent).toBe('GearlyGym')
  act(() => root.unmount()); host.remove()
  vi.unstubAllEnvs()
}, 20000)
