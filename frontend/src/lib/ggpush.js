// GearlyGym's notifications (the personal build): the subscription is filed under the online
// player in Supabase, and the gg-notify function sends pokes and the admin's test message.
// On iPhone this works only once the site is added to the Home Screen (iOS 16.4 and later).
import { rpc, ONLINE_URL as SUPABASE_URL, ONLINE_KEY as SUPABASE_KEY } from './online.js'

const FN = () => SUPABASE_URL + '/functions/v1/gg-notify'

export const isIOS = () => typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent || '')
export const standalone = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator?.standalone === true)
export const canPush = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
/** What stands between this device and notifications: null when nothing does. */
export function pushBlocker() {
  if (isIOS() && !standalone()) return 'home-screen'
  if (!canPush()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  return null
}

export async function notify(body) {
  const res = await fetch(FN(), { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || 'notify failed'), { status: res.status, code: data.error })
  return data
}

const toBytes = b64 => {
  const raw = atob((b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}
const ready = (ms = 8000) => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no worker')), ms))])

/** Asks for permission, subscribes this device and files it under the player. */
export async function turnOnPush(secret) {
  const why = pushBlocker()
  if (why) throw Object.assign(new Error(why), { code: why })
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw Object.assign(new Error('denied'), { code: 'denied' })
  const reg = await ready()
  const { key } = await notify({ action: 'key' })
  let sub = await reg.pushManager.getSubscription()
  const same = sub?.options?.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') === key
  if (sub && !same) { await sub.unsubscribe().catch(() => {}); sub = null }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) })
  const j = sub.toJSON()
  await rpc('gg_push_save', { p_secret: secret, p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth })
  return true
}

export async function turnOffPush(secret) {
  if (!canPush()) return
  const reg = await ready().catch(() => null)
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return
  await rpc('gg_push_drop', { p_secret: secret, p_endpoint: sub.endpoint }).catch(() => {})
  await sub.unsubscribe().catch(() => {})
}

/** Is this device subscribed right now (the browser's side)? */
export async function pushOnHere() {
  if (!canPush() || Notification.permission !== 'granted') return false
  const reg = await ready(3000).catch(() => null)
  return !!(await reg?.pushManager.getSubscription())
}

export const poke = (secret, to) => notify({ action: 'send', kind: 'poke', secret, to })
export const testPush = (secret, to) => notify({ action: 'send', kind: 'test', secret, to })
