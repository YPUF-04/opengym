// The camera and the pose model for duels. The model and its engine load from the web the first
// time (a few MB, then the browser keeps them), and everything runs on the phone: no picture
// leaves it, the other player never sees your camera.
const VERSION = '1.5.0'
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'

let landmarker = null
async function model() {
  if (landmarker) return landmarker
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  const files = await FilesetResolver.forVisionTasks(WASM)
  // The GPU is faster; some iPhones refuse it in the browser, and then the CPU does the work.
  const make = delegate => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: 1 })
  try { landmarker = await make('GPU') } catch { landmarker = await make('CPU') }
  return landmarker
}

/**
 * Starts the front camera in `video` and calls onFrame(landmarks | null, ms) for each frame.
 * onStatus('video') once the picture shows, onStatus('ready') once the pose model is loaded.
 * Returns stop(). Throws when the camera is refused or missing.
 */
export async function startPose(video, onFrame, onStatus = () => {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
  video.srcObject = stream
  video.setAttribute('playsinline', '')
  video.muted = true
  await video.play()
  onStatus('video')
  const lm = await model()
  onStatus('ready')
  let on = true, last = -1
  const loop = () => {
    if (!on) return
    const ms = performance.now()
    if (video.readyState >= 2 && video.currentTime !== last) {
      last = video.currentTime
      try {
        const r = lm.detectForVideo(video, ms)
        onFrame(r?.landmarks?.[0] || null, ms)
      } catch { /* a bad frame: skip it */ }
    }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
  return () => { on = false; stream.getTracks().forEach(tr => tr.stop()); video.srcObject = null }
}
