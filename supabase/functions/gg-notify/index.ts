// GearlyGym notifications: hands out the push public key and sends pokes and admin tests.
// Callers prove who they are with their player secret, checked in the database (gg_push_job);
// the signing key is made here on first use and kept in a table only the service role reads.
// Deployed to the "gearlygym" Supabase project with JWT checks off (the secret is the check).
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } })
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0))

let keys: { publicKey: string, privateKey: string } | null = null
async function vapid() {
  if (keys) return keys
  let { data } = await db.rpc('gg_private_get', { p_key: 'vapid' })
  if (!data) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
    const pub = new Uint8Array([4, ...unb64u(jwk.x!), ...unb64u(jwk.y!)])
    await db.rpc('gg_private_put', { p_key: 'vapid', p_value: { publicKey: b64u(pub), privateKey: jwk.d } })
    data = (await db.rpc('gg_private_get', { p_key: 'vapid' })).data // another call may have won the race
  }
  keys = data
  webpush.setVapidDetails('https://ypuf-04.github.io/opengym/', keys!.publicKey, keys!.privateKey)
  return keys!
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  let body: any = {}
  try { body = await req.json() } catch { return json({ error: 'bad json' }, 400) }
  try {
    const k = await vapid()
    if (body.action === 'key') return json({ key: k.publicKey })
    if (body.action !== 'send') return json({ error: 'unknown action' }, 400)
    const { data: job, error } = await db.rpc('gg_push_job', { p_secret: body.secret, p_kind: body.kind, p_to: body.to || null })
    if (error) return json({ error: error.message }, 400)
    if (job.error) return json({ error: job.error }, 429)
    const payload = JSON.stringify({ title: job.title, body: job.body, tag: job.tag, url: job.url })
    let sent = 0
    for (const s of job.subs || []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: 'high' })
        sent++
      } catch (e: any) {
        if (e && (e.statusCode === 404 || e.statusCode === 410)) await db.rpc('gg_push_gone', { p_endpoint: s.endpoint })
      }
    }
    return json({ ok: true, sent, devices: (job.subs || []).length })
  } catch (e: any) {
    return json({ error: String(e?.message || e) }, 500)
  }
})
