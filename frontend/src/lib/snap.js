// Test mode for the duel: the microphone hears finger snaps (lib/pushup.js createSnapCounter).
// Only the loudness of each moment is read, on the phone; nothing is recorded or sent.
export async function startSnaps(onLevel) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false })
  const Ctx = window.AudioContext || window.webkitAudioContext
  const ctx = new Ctx()
  await ctx.resume?.()
  const src = ctx.createMediaStreamSource(stream)
  const an = ctx.createAnalyser()
  an.fftSize = 512
  src.connect(an)
  const buf = new Float32Array(an.fftSize)
  let on = true
  const loop = () => {
    if (!on) return
    an.getFloatTimeDomainData(buf)
    let peak = 0
    for (const v of buf) peak = Math.max(peak, Math.abs(v))
    onLevel(Math.min(1, peak), performance.now())
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
  return () => { on = false; stream.getTracks().forEach(tr => tr.stop()); ctx.close?.() }
}
