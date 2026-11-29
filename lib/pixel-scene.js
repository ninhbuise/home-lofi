// The pixel Lâm Viên Square (Đà Lạt) behind the page (app/pixel-scene.js draws it): the pure half. Time of day from the Weather card's
// sunrise / sunset, the palette for it (dimmed by bad weather), what the weather adds (rain, fog, leaves...), seeded
// randomness so the town is the same on every visit, and the ridge lines. No canvas here, so node:test can check it.

export const W = 320
export const H = 180
export const HORIZON = 62 // the far shore: Xuân Hương lake starts here (seen from above the square, ~45°)
export const SHORE = 94 // the square's embankment: the lake ends a little above it, the plaza is below

// mulberry32: the same layout for the same seed
export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TWILIGHT = 40 * 60_000 // dawn / dusk: 40 min either side of sunrise / sunset
// 'night' | 'dawn' | 'day' | 'dusk' at `now` (ms). Without sun times: the weather's day flag, else 06:00-18:00 local.
export function phaseOf(now, sunrise, sunset, isDay) {
  if (Number.isFinite(sunrise) && Number.isFinite(sunset)) {
    if (Math.abs(now - sunrise) < TWILIGHT) return 'dawn'
    if (Math.abs(now - sunset) < TWILIGHT) return 'dusk'
    return now > sunrise && now < sunset ? 'day' : 'night'
  }
  if (typeof isDay === 'boolean') return isDay ? 'day' : 'night'
  const h = new Date(now).getHours()
  return h >= 6 && h < 18 ? 'day' : 'night'
}

// What a scene weather (lib/settings.js sceneWeather / SCENE_WEATHER) adds. 'signature' and 'live' before the weather
// loads: a calm clear sky.
const LOOKS = {
  clear: { clouds: 2, gloom: 0, rain: 0, snow: 0, leaves: 0, fog: 0.35, thunder: false },
  drizzle: { clouds: 6, gloom: 0.35, rain: 60, snow: 0, leaves: 0, fog: 0.8, thunder: false, light: true },
  rain: { clouds: 8, gloom: 0.5, rain: 170, snow: 0, leaves: 0, fog: 0.6, thunder: false },
  thunderstorm: { clouds: 9, gloom: 0.7, rain: 240, snow: 0, leaves: 0, fog: 0.5, thunder: true },
  snow: { clouds: 6, gloom: 0.3, rain: 0, snow: 120, leaves: 0, fog: 0.5, thunder: false },
  leaves: { clouds: 3, gloom: 0.05, rain: 0, snow: 0, leaves: 26, fog: 0.4, thunder: false },
}
export const weatherLook = (mode) => LOOKS[mode] ?? LOOKS.clear

// [sky top, sky bottom, far peaks, hills, far shore, pines, water, water deep, fog, wall, roof, paving, glass, bud]
const BASE = {
  night: ['#0b1030', '#3a2f6b', '#2b2c5c', '#1d2147', '#141634', '#0c0e24', '#18204a', '#0c1030', '#8a8fc8', '#3b3f6e', '#5a3348', '#3a3b58', '#21505a', '#8a6a24'],
  dawn: ['#3b3a78', '#f2a07b', '#7b6a9c', '#4d4a7a', '#33325e', '#22224a', '#6a6aa0', '#2c2c5c', '#f6c9b0', '#c9a6a6', '#b0584c', '#b3a0a2', '#4f8f86', '#e3a948'],
  day: ['#4f9fe0', '#c8e6f7', '#8fb3c9', '#4f8a6a', '#3b6e54', '#244a3a', '#5aa0c8', '#2f6e94', '#ffffff', '#efe6d6', '#c0573f', '#cdc4b2', '#5aad88', '#f2c230'],
  dusk: ['#2a2a66', '#ff8a5c', '#6b4f7a', '#46385f', '#30284a', '#1f1a36', '#6a4a7a', '#2a2048', '#ffb38a', '#c79a8f', '#a4483f', '#a68888', '#4a7f78', '#e3993a'],
}
export const PALETTE_KEYS = ['skyTop', 'skyBottom', 'far', 'hills', 'near', 'pines', 'water', 'deep', 'fog', 'wall', 'roof', 'stone', 'glass', 'bud']

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
const toHex = (rgb) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
export const mix = (a, b, k) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * k))

// the phase's colors, pulled toward storm grey by the weather's gloom
export function palette(phase, mode) {
  const g = weatherLook(mode).gloom
  const grey = phase === 'night' ? '#1a1c2a' : '#7d8794'
  const cols = BASE[phase] ?? BASE.night
  return Object.fromEntries(PALETTE_KEYS.map((k, i) => [k, g ? mix(cols[i], grey, g * (i < 2 ? 0.8 : 0.45)) : cols[i]]))
}

// A ridge line: y for every x (0..w-1), midpoint displacement from `base` with `amp` of roughness, smoothed a little
export function ridge(seed, w, base, amp, rough = 0.55) {
  const r = rng(seed)
  let size = 1
  while (size < w) size *= 2
  const pts = new Array(size + 1).fill(0)
  pts[0] = base + (r() - 0.5) * amp
  pts[size] = base + (r() - 0.5) * amp
  for (let step = size, a = amp; step > 1; step /= 2, a *= rough) {
    for (let i = step / 2; i < size; i += step) pts[i] = (pts[i - step / 2] + pts[i + step / 2]) / 2 + (r() - 0.5) * a
  }
  return Array.from({ length: w }, (_, x) => Math.round((pts[Math.max(0, x - 1)] + pts[x] + pts[x + 1]) / 3))
}

// Langbiang's two summits on the far range: a smooth double peak added to a ridge
export function twinPeaks(line, at, width, height) {
  return line.map((y, x) => {
    const d1 = (x - at) / width, d2 = (x - at - width * 0.9) / (width * 0.8)
    return Math.round(y - height * Math.exp(-d1 * d1 * 3) - height * 0.8 * Math.exp(-d2 * d2 * 3))
  })
}
