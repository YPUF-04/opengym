// A push-up duel: one minute, two players, the camera counts. Find an opponent (whoever else is
// looking) or open a private lobby with a four-digit code for a friend. When a match is found you
// both have 10 seconds to press Ready; then 30 seconds to set the phone down, and one push-up says
// you are ready. 3, 2, 1, go, and a minute of push-ups: your colour is green, theirs red, and the
// bar in the middle leans to whoever is ahead. You never see each other's camera.
//
// The server (Supabase, gg_duel_*) keeps the clock and the score; this screen asks it what is
// going on a few times a second and sends your count as it climbs.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { rpc, onlineError } from '../lib/online.js'
import { createRepCounter, createSnapCounter } from '../lib/pushup.js'
import Icon from '../components/Icon.jsx'
import { Button, Switch } from '../components/ui.jsx'
import { Avatar } from '../components/Emblem.jsx'

const toast = m => useUI.getState().toast(m)
const secretOf = () => useStore.getState().S.online?.secret
const call = (fn, args = {}) => rpc(fn, { p_secret: secretOf(), ...args })

// A short beep (iPhone has no vibration on the web, so a sound and a flash stand in for it).
let ctx = null
export function beep(freq = 880, ms = 160) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = freq; o.connect(g); g.connect(ctx.destination)
    g.gain.setValueAtTime(0.25, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000)
    o.start(); o.stop(ctx.currentTime + ms / 1000)
  } catch { /* no sound */ }
  try { navigator.vibrate?.(ms) } catch { /* not on iPhone */ }
}

/** Where the line between the two colours sits, 0..1 from your side: half, leaning to the leader. */
export function tugAt(mine, theirs) {
  const total = Math.max(10, mine + theirs)
  return Math.max(0.08, Math.min(0.92, 0.5 + (mine - theirs) / (2 * total)))
}

function useServerClock(d) {
  const off = useRef(0)
  if (d?.now) off.current = new Date(d.now).getTime() - Date.now()
  return () => Date.now() + off.current
}

function Countdown({ until, now }) {
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 200); return () => clearInterval(i) }, [])
  const left = Math.max(0, Math.ceil((new Date(until).getTime() - now()) / 1000))
  return <span className="dl-cd">{left}</span>
}

function Players({ d }) {
  const me = d[d.me], them = d[d.me === 'a' ? 'b' : 'a']
  return <div className="dl-vs">
    <div className="dl-p me"><Avatar name={me?.name} photo={me?.photo} size={64} /><b>{t('You')}</b></div>
    <span className="dl-vs-t">VS</span>
    <div className="dl-p them">{them ? <><Avatar name={them.name} photo={them.photo} size={64} /><b>{them.name}</b></> : <><span className="dl-q">?</span><b>…</b></>}</div>
  </div>
}

export default function Duel() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const [d, setD] = useState(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [cam, setCam] = useState(null)      // null, 'starting', 'loading' (the pose model), 'on', 'error'
  const [why, setWhy] = useState(null)      // what the camera misses: 'body', 'hands', 'upright', 'bent'
  // Test mode, for the admin: finger snaps on the microphone count instead of push-ups.
  const isAdmin = !!S.online?.admin
  const [snaps, setSnaps] = useState(false)
  const snapMode = isAdmin && snaps
  const [count, setCount] = useState(0)
  const [flash, setFlash] = useState(false)
  const now = useServerClock(d)
  const video = useRef(null)
  const stop = useRef(null)
  const counter = useRef(createRepCounter())
  const sent = useRef(0)
  const dRef = useRef(null)
  dRef.current = d

  // Keep asking the server how the duel stands: often while it runs, less while waiting.
  useEffect(() => {
    let alive = true
    const poll = async () => {
      try {
        const cur = dRef.current
        const r = cur?.id ? await call('gg_duel_state', { p_id: cur.id }) : await call('gg_duel_mine')
        if (alive) setD(r)
      } catch { /* offline for a moment */ }
    }
    poll()
    const i = setInterval(poll, d && ['accept', 'ready', 'live'].includes(d.state) ? 600 : 1500)
    return () => { alive = false; clearInterval(i) }
  }, [d?.state, d?.id])

  // A match found: beep and flash so you notice, even with the phone down.
  const prevState = useRef(null)
  useEffect(() => {
    const st = d?.state
    if (st !== prevState.current) {
      if (st === 'accept') { beep(880); setTimeout(() => beep(1175), 200); setFlash(true); setTimeout(() => setFlash(false), 900) }
      if (st === 'done') beep(660, 400)
      prevState.current = st
    }
  }, [d?.state])

  // The camera runs from getting ready to the end of the minute.
  const camOn = d && (d.state === 'ready' || d.state === 'live')
  useEffect(() => {
    if (!camOn || stop.current) return
    let cancelled = false
    setCam('starting')
    counter.current = snapMode ? createSnapCounter() : createRepCounter()
    const onRep = (r, ms) => {
      const cur = dRef.current
      if (!cur) return
      const live = cur.state === 'live' && now() >= new Date(cur.start_at).getTime()
      if (cur.state === 'ready' && r.count >= 1 && !cur[cur.me + '_ready']) {
        counter.current.reset()
        beep(1046)
        call('gg_duel_act', { p_id: cur.id, p_act: 'ready' }).then(setD).catch(() => {})
      }
      if (live) {
        setCount(r.count)
        if (r.count > sent.current) {
          sent.current = r.count
          beep(1320, 70)
          call('gg_duel_act', { p_id: cur.id, p_act: 'score', p_score: r.count }).then(setD).catch(() => {})
        }
      }
    }
    const run = snapMode
      ? import('../lib/snap.js').then(({ startSnaps }) => startSnaps((level, ms) => onRep(counter.current.feed(level, ms), ms)))
      : import('../lib/pose.js').then(({ startPose }) => startPose(video.current, (lm, ms) => {
        const r = counter.current.feed(lm, ms)
        setWhy(w => (w === r.why ? w : r.why))
        onRep(r, ms)
      }, st => { if (!cancelled) setCam(st === 'video' ? 'loading' : 'on') }))
    run.then(s => { if (cancelled) s(); else { stop.current = s; setCam('on') } })
      .catch(() => setCam('error'))
    return () => { cancelled = true }
  }, [camOn]) // eslint-disable-line react-hooks/exhaustive-deps

  // The minute starts on the server's clock: from then on reps count from zero.
  const started = d?.state === 'live' && now() >= new Date(d.start_at).getTime()
  const wasStarted = useRef(false)
  useEffect(() => {
    if (started && !wasStarted.current) { wasStarted.current = true; counter.current.reset(); sent.current = 0; setCount(0); beep(1568, 300) }
  }, [started])

  // Done or gone: the camera goes off.
  useEffect(() => {
    if (d && !['ready', 'live'].includes(d.state) && stop.current) { stop.current(); stop.current = null; setCam(null) }
  }, [d?.state])
  useEffect(() => () => { stop.current?.() }, [])

  const act = async (fn, args) => {
    setBusy(true)
    try { setD(await call(fn, args)) } catch (e) {
      const m = String(e?.message || '')
      toast(/no such lobby/.test(m) ? t('No lobby with that code. Check the four digits.') : /your own lobby/.test(m) ? t('That is your own lobby.') : t(onlineError(e)))
    } finally { setBusy(false) }
  }
  const fresh = () => { wasStarted.current = false; sent.current = 0; setCount(0); counter.current.reset() }

  if (!S.online?.secret) return <div className="narrow dl"><div className="card">{t('Make your account first, in Profile.')}</div></div>

  const st = d?.state
  const mine = d ? (d.me === 'a' ? d.a_score : d.b_score) : 0
  const theirs = d ? (d.me === 'a' ? d.b_score : d.a_score) : 0
  const meReady = d?.[d?.me + '_ready'], themReady = d?.[(d?.me === 'a' ? 'b' : 'a') + '_ready']
  const meOk = d?.[d?.me + '_ok']

  return <div className={'narrow dl' + (flash ? ' flash' : '')}>
    <div className="hdr">
      <button className="iconbtn" onClick={() => { if (d && ['waiting', 'lobby', 'accept', 'ready'].includes(st)) call('gg_duel_act', { p_id: d.id, p_act: 'leave' }).catch(() => {}); nav(-1) }} aria-label={t('Back')}><Icon name="chevronLeft" /></button>
      <div style={{ flex: 1, marginInlineStart: 12 }}><h1>{t('Duel')}</h1><div className="sub">{t('1 minute of push-ups')}</div></div>
    </div>

    {(!d || st === 'done' && !d.id || st === 'cancelled') && <div className="dl-home">
      {st === 'cancelled' && <div className="muted" style={{ textAlign: 'center' }}>{t('The match was called off.')}</div>}
      <div className="dl-hero"><Icon name="boxing" /><b>{t('Push-up duel')}</b><span className="muted">{t('Whoever does the most push-ups in a minute wins. The camera counts.')}</span></div>
      <Button variant="primary" disabled={busy} onClick={() => { fresh(); act('gg_duel_find') }}>{t('Find an opponent')}</Button>
      <Button variant="tinted" disabled={busy} onClick={() => { fresh(); act('gg_duel_lobby') }}>{t('Create a lobby')}</Button>
      {isAdmin && <label className="dl-test"><span><b>{t('Test mode')}</b><small className="muted">{t('Only you see this: finger snaps count instead of push-ups.')}</small></span>
        <Switch checked={snaps} onChange={setSnaps} aria-label={t('Test mode')} /></label>}
      <div className="dl-join">
        <input inputMode="numeric" maxLength={4} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="0000" aria-label={t('Lobby code')} />
        <Button disabled={busy || code.length !== 4} onClick={() => { fresh(); act('gg_duel_join', { p_code: code }) }}>{t('Join')}</Button>
      </div>
    </div>}

    {st === 'waiting' && <div className="dl-stage">
      <div className="wl-spin" aria-hidden="true" />
      <h2>{t('Looking for an opponent…')}</h2>
      <p className="muted">{t('Someone else has to press Find an opponent too.')}</p>
      <Button variant="ghost" onClick={() => act('gg_duel_act', { p_id: d.id, p_act: 'leave' })}>{t('Cancel')}</Button>
    </div>}

    {st === 'lobby' && <div className="dl-stage">
      <h2>{t('Your lobby')}</h2>
      <div className="dl-code">{d.code}</div>
      <p className="muted">{t('Give this code to your friend. They type it in under Join.')}</p>
      <Button variant="ghost" onClick={() => act('gg_duel_act', { p_id: d.id, p_act: 'leave' })}>{t('Close the lobby')}</Button>
    </div>}

    {st === 'accept' && <div className="dl-stage">
      <h2>{t('Match found!')}</h2>
      <Players d={d} />
      <div className="dl-ring"><Countdown until={d.accept_until} now={now} /></div>
      {meOk ? <p className="muted">{t('Waiting for your opponent…')}</p>
        : <Button variant="primary" className="dl-big" disabled={busy} onClick={() => act('gg_duel_act', { p_id: d.id, p_act: 'accept' })}>{t('Ready')}</Button>}
    </div>}

    {(st === 'ready' || st === 'live') && <div className="dl-stage">
      <Players d={d} />
      {st === 'live' && <div className="dl-bar" style={{ '--at': tugAt(mine, theirs) * 100 + '%' }}>
        <span className="dl-bar-me" /><span className="dl-bar-mid" />
        <b className="dl-n me">{mine}</b><b className="dl-n them">{theirs}</b>
      </div>}
      {st === 'ready' && <p className="dl-tip"><Icon name="info" /> {snapMode ? t('Test mode: every finger snap counts as one push-up. Snap once to say you are ready.') : t('Put the phone on the floor in front of you, facing your head: your head, shoulders and hands must show. Do one push-up to say you are ready.')}</p>}
      <div className={'dl-cam' + (snapMode ? ' snap' : '')}>
        {snapMode ? <div className="dl-snap"><Icon name="speaker" /><b>{t('Snap your fingers')}</b></div> : <video ref={video} playsInline muted />}
        {cam === 'starting' && <div className="dl-cam-msg">{snapMode ? t('Starting the microphone…') : t('Starting the camera…')}</div>}
        {cam === 'loading' && <div className="dl-cam-pill">{t('Getting the push-up counter ready…')}</div>}
        {cam === 'on' && !snapMode && why && <div className="dl-cam-pill warn">{why === 'hands' ? t('Keep your hands still on the floor') : why === 'upright' || why === 'bent' ? t('Get into the push-up position') : t('Head, shoulders and both hands must show')}</div>}
        {cam === 'error' && <div className="dl-cam-msg">{t('The camera did not start. Allow the camera for this site in Safari and try again.')}</div>}
        {st === 'live' && !started && <div className="dl-go"><Countdown until={d.start_at} now={now} /></div>}
        {started && <div className="dl-count">{count}</div>}
      </div>
      {st === 'ready' && <>
        <div className="dl-ready">
          <span className={meReady ? 'ok' : ''}><Icon name={meReady ? 'checkCircle' : 'dot'} /> {t('You')}</span>
          <span className={themReady ? 'ok' : ''}><Icon name={themReady ? 'checkCircle' : 'dot'} /> {d[d.me === 'a' ? 'b' : 'a']?.name}</span>
          <span className="muted"><Countdown until={d.ready_until} now={now} /> s</span>
        </div>
      </>}
      {started && <div className="dl-left"><Countdown until={d.end_at} now={now} /> s</div>}
    </div>}

    {st === 'done' && d.id && <div className="dl-stage">
      <h2 className="dl-result">{!d.winner ? t('A draw!') : d.winner === d[d.me].id ? t('You won!') : t('You lost')}</h2>
      <Players d={d} />
      <div className="dl-final"><b className="me">{mine}</b><span>–</span><b className="them">{theirs}</b></div>
      <p className="muted">{!d.winner ? t('+15 XP each') : d.winner === d[d.me].id ? t('+40 XP') : t('+10 XP for showing up')}</p>
      <Button variant="primary" onClick={() => { fresh(); act('gg_duel_find') }}>{t('Find an opponent')}</Button>
      <Button variant="tinted" onClick={() => { fresh(); setD(null) }}>{t('Done')}</Button>
    </div>}
  </div>
}
