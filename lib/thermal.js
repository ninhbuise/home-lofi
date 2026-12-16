// The Hub's temperature history and over-heat warning. Server-only; instrumentation.js starts it.
// Every SAMPLE_MS the server reads the CPU temperature (lib/host.js cpuTemp) and the GPU's (lib/hub.js gpuStats,
// nvidia-smi) and keeps the last 24 h in memory, saved to THERMAL_FILE (~/.local/state/home-lofi/thermal.json) every few minutes so a restart keeps the chart.
// /api/hub/thermal serves it in BUCKET_MS buckets (the hottest reading of each) for the Hub's chart.
// Warning: when CPU stays >= CPU_HOT or GPU >= GPU_HOT for HOLD_MS, Dapan (DAPAN_PUSH_URL, the Discord bot cctv also
// uses) posts once; again every REPEAT_MS while it stays hot; and one "cooled down" post when both have been
// COOL_GAP below their limits for HOLD_MS. Empty DAPAN_PUSH_URL = chart only, no posts.
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { homedir } from 'node:os'

export const SAMPLE_MS = 30_000
export const KEEP_MS = 24 * 3600_000
export const BUCKET_MS = 120_000
export const HOLD_MS = 5 * 60_000
export const REPEAT_MS = 60 * 60_000
export const COOL_GAP = 5
export const LIMITS = { cpu: Number(process.env.CPU_HOT) || 90, gpu: Number(process.env.GPU_HOT) || 85 }
const SAVE_MS = 5 * 60_000

const mem = () => (globalThis.__homeThermal ??= { samples: [], alert: { hot: false, since: null, last: 0, coolSince: null }, saved: 0 })

// samples [{ t, cpu, gpu }] (°C or null) -> how long each has been at/over its limit right up to `now` (ms; 0 = not
// now). A missing reading breaks the run, so a sensor that drops out doesn't count as hot.
export function hotFor(samples, key, limit, now) {
  let start = null
  for (let i = samples.length - 1; i >= 0; i--) {
    const v = samples[i][key]
    if (v == null || v < limit) break
    start = samples[i].t
  }
  return start == null ? 0 : now - start
}

// same, for "comfortably cool": every reading below limit - gap
export function coolFor(samples, key, limit, now) {
  let start = null
  for (let i = samples.length - 1; i >= 0; i--) {
    const v = samples[i][key]
    if (v != null && v >= limit - COOL_GAP) break
    start = samples[i].t
  }
  return start == null ? 0 : now - start
}

// The warning's rules: (samples, alert state, now) -> { state, send: null | 'hot' | 'still' | 'cool', which: ['cpu'...] }
export function alertStep(samples, a, now, limits = LIMITS) {
  const which = ['cpu', 'gpu'].filter((k) => hotFor(samples, k, limits[k], now) >= HOLD_MS)
  if (which.length) {
    if (!a.hot) return { state: { hot: true, since: now, last: now, coolSince: null }, send: 'hot', which }
    if (now - a.last >= REPEAT_MS) return { state: { ...a, last: now }, send: 'still', which }
    return { state: a, send: null, which }
  }
  if (a.hot && ['cpu', 'gpu'].every((k) => coolFor(samples, k, limits[k], now) >= HOLD_MS)) {
    return { state: { hot: false, since: null, last: 0, coolSince: now }, send: 'cool', which: [] }
  }
  return { state: a, send: null, which: [] }
}

const NAME = { cpu: 'CPU', gpu: 'GPU' }
const latest = (samples, k) => samples.findLast((s) => s[k] != null)?.[k]
// the Discord post for a step
export function alertText(send, which, samples, a, now, limits = LIMITS) {
  const now2 = ['cpu', 'gpu'].map((k) => `${NAME[k]} ${latest(samples, k) ?? '--'}°C`).join(' · ')
  if (send === 'cool') return { title: '✅ Server cooled down', message: `${now2} (hot for ${Math.round((now - (a.since ?? now)) / 60_000)} min)` }
  const parts = which.map((k) => `${NAME[k]} ≥ ${limits[k]}°C for ${Math.round(hotFor(samples, k, limits[k], now) / 60_000)} min`)
  return { title: `${send === 'still' ? '🔁 Server still hot' : '🌡️ Server running hot'}`, message: `${parts.join(', ')}. Now: ${now2}` }
}

// samples -> [{ t, cpu, gpu }] one per bucket (bucket start, hottest reading), oldest first
export function bucketize(samples, ms = BUCKET_MS) {
  const out = new Map()
  for (const s of samples) {
    const t = Math.floor(s.t / ms) * ms
    const b = out.get(t) ?? { t, cpu: null, gpu: null }
    for (const k of ['cpu', 'gpu']) if (s[k] != null && (b[k] == null || s[k] > b[k])) b[k] = s[k]
    out.set(t, b)
  }
  return [...out.values()]
}

// not under the project: the standalone server runs from .next/standalone, which a rebuild replaces
const file = () => process.env.THERMAL_FILE || `${homedir()}/.local/state/home-lofi/thermal.json`

async function load() {
  try {
    const j = JSON.parse(await readFile(file(), 'utf8'))
    const cut = Date.now() - KEEP_MS
    if (Array.isArray(j.samples)) mem().samples = j.samples.filter((s) => Number.isFinite(s?.t) && s.t > cut)
    if (j.alert && typeof j.alert.hot === 'boolean') mem().alert = j.alert
  } catch {}
}

async function save() {
  const m = mem()
  const tmp = `${file()}.tmp`
  await mkdir(file().replace(/\/[^/]+$/, ''), { recursive: true })
  await writeFile(tmp, JSON.stringify({ samples: m.samples, alert: m.alert }))
  await rename(tmp, file())
  m.saved = Date.now()
}

async function post(text) {
  const url = (process.env.DAPAN_PUSH_URL ?? '').trim()
  if (!/^https?:\/\//.test(url)) return
  await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(text), signal: AbortSignal.timeout(20_000) })
}

export async function thermalTick(now = Date.now()) {
  const [{ cpuTemp }, { gpuStats }] = await Promise.all([import('./host.js'), import('./hub.js')])
  const [cpu, gpu] = await Promise.all([cpuTemp().catch(() => null), gpuStats().catch(() => null)])
  const m = mem()
  m.samples.push({ t: now, cpu: cpu == null ? null : Math.round(cpu), gpu: gpu?.temp ?? null })
  const cut = now - KEEP_MS
  while (m.samples.length && m.samples[0].t < cut) m.samples.shift()
  const step = alertStep(m.samples, m.alert, now)
  if (step.send) {
    const text = alertText(step.send, step.which, m.samples, m.alert, now)
    try {
      await post(text)
    } catch {} // Dapan away: the state still moves on, so it isn't retried every 30 s
  }
  m.alert = step.state
  if (now - m.saved >= SAVE_MS || step.send) await save().catch(() => {})
}

// For the route: 24 h in buckets, the limits, and the warning's state
export function thermalHistory() {
  const m = mem()
  return { bucket: BUCKET_MS, limits: LIMITS, points: bucketize(m.samples), hot: m.alert.hot, since: m.alert.since }
}

export function startThermal() {
  if (globalThis.__homeThermalTicker) return
  globalThis.__homeThermalTicker = true
  const run = () => thermalTick().catch(() => {})
  load().finally(() => {
    run()
    setInterval(run, SAMPLE_MS).unref?.()
  })
}
