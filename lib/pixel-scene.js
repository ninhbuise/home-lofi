// The pixel Lâm Viên Square (Đà Lạt) behind the page: its big yellow dome up close (app/pixel-scene.js draws it): the pure half. Time of day from the Weather card's
// sunrise / sunset, the palette for it (dimmed by bad weather), what the weather adds (rain, fog, leaves...), seeded
// randomness so the town is the same on every visit, and the ridge lines. No canvas here, so node:test can check it.

export const W = 320
export const H = 180
export const HORIZON = 30 // where the hills meet the sky (a drone's view of the dome, ~40° down)
export const PLAZA = 62 // the plaza's far edge: the hills and the town above it, the plaza and the dome below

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
// Live weather, finer than the six scene weathers: the WMO code (Open-Meteo's weather_code) tunes the look within
// its scene weather: how cloudy a clear sky is, fog without rain (a haze over everything), light or heavy rain.
const BY_CODE = {
  0: { clouds: 0 },
  1: { clouds: 3 },
  2: { clouds: 6, gloom: 0.1 },
  3: { clouds: 10, gloom: 0.3, fog: 0.6 },
  45: { clouds: 7, gloom: 0.25, rain: 0, fog: 1.6, haze: 0.4, light: false },
  48: { clouds: 7, gloom: 0.3, rain: 0, fog: 1.8, haze: 0.48, light: false },
  51: { rain: 40 },
  55: { rain: 90 },
  61: { rain: 100, gloom: 0.4 },
  65: { rain: 240, gloom: 0.6 },
  80: { rain: 110, gloom: 0.4 },
  82: { rain: 260, gloom: 0.65 },
  71: { snow: 60 },
  75: { snow: 200 },
}
export function weatherLook(mode, code) {
  const look = LOOKS[mode] ?? LOOKS.clear
  return Number.isInteger(code) && BY_CODE[code] ? { ...look, ...BY_CODE[code] } : look
}

// [sky top, sky bottom, far mountains, pine hill, town greenery, dark pines, grass, road, fog, walls, roofs, paving,
//  the artichoke's green glass, the dã quỳ dome's yellow]
const BASE = {
  night: ['#0b1030', '#3a2f6b', '#2b2c5c', '#14243a', '#1c2e3a', '#0c1626', '#1f3a34', '#1a1a26', '#8a8fc8', '#4a4c70', '#5a3348', '#3a3b58', '#1f5a46', '#9a7424'],
  dawn: ['#3b3a78', '#f2a07b', '#7b6a9c', '#3f5a5a', '#566a62', '#2a3e3e', '#6f8a5a', '#4a4450', '#f6c9b0', '#d8c4c0', '#b8604c', '#b3a0a2', '#4f9f78', '#e6ad4a'],
  day: ['#3f8fe0', '#cfe8f8', '#7f9fb8', '#2f5a36', '#5a8a4e', '#1f3e28', '#7cb85a', '#4a4a52', '#ffffff', '#f2ece0', '#c8643c', '#d8d0c0', '#3fae6a', '#f2b81e'],
  dusk: ['#2a2a66', '#ff8a5c', '#6b4f7a', '#2c3a40', '#4a5048', '#1c2626', '#5c7048', '#3a3040', '#ffb38a', '#d0b0a8', '#a8503f', '#a68888', '#4a8f6a', '#e39a32'],
}
export const PALETTE_KEYS = ['skyTop', 'skyBottom', 'far', 'hills', 'near', 'pines', 'grass', 'road', 'fog', 'wall', 'roof', 'stone', 'glass', 'bud']

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
const toHex = (rgb) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
export const mix = (a, b, k) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * k))

// the phase's colors, pulled toward storm grey by the weather's gloom
export function palette(phase, mode, code) {
  const g = weatherLook(mode, code).gloom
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

// A scene's own colour as the phase lights it: deep blue at night, rosy at dawn, orange at dusk, then pulled toward
// storm grey by the weather's gloom. `k` = how much the light changes it (lamps and lanterns pass less).
const LIGHT = { night: ['#141a3a', 0.62], dawn: ['#e89a8a', 0.22], dusk: ['#d06a50', 0.3], day: ['#ffffff', 0] }
export function tint(c, phase, gloom = 0, k = 1) {
  const [to, amt] = LIGHT[phase] ?? LIGHT.night
  const lit = amt ? mix(c, to, amt * k) : c
  return gloom ? mix(lit, phase === 'night' ? '#1a1c2a' : '#7d8794', gloom * 0.4 * k) : lit
}

// The pixel scenes and where they are: the gallery's names, and which one the Weather card's city calls up
export const PLACES = [
  { id: 'lam-vien-square', name: 'Lâm Viên Square', city: 'Đà Lạt', lat: 11.9404, lon: 108.4583 },
  { id: 'ho-chi-minh-city', name: 'Hồ Chí Minh City', city: 'Sài Gòn river', lat: 10.7769, lon: 106.7009 },
  { id: 'ha-noi', name: 'Hà Nội', city: 'Hoàn Kiếm Lake', lat: 21.0287, lon: 105.8523 },
  { id: 'ha-long', name: 'Hạ Long Bay', city: 'Quảng Ninh', lat: 20.9101, lon: 107.1839 },
  { id: 'hoi-an', name: 'Hội An', city: 'Thu Bồn river', lat: 15.8801, lon: 108.338 },
  { id: 'tokyo', name: 'Tokyo', city: 'Tokyo Tower', lat: 35.6586, lon: 139.7454 },
  { id: 'paris', name: 'Paris', city: 'the Seine', lat: 48.8584, lon: 2.2945 },
  { id: 'moscow', name: 'Moscow', city: 'Red Square', lat: 55.7539, lon: 37.6208 },
  { id: 'singapore', name: 'Singapore', city: 'Marina Bay', lat: 1.2834, lon: 103.8607 },
  { id: 'hong-kong', name: 'Hong Kong', city: 'Victoria Harbour', lat: 22.293, lon: 114.1694 },
]
const NEAR_KM = 22 // the city's own scene within this distance (Đà Nẵng, 25 km from Hội An, keeps its own pick)

// the scene for a place (the Weather card's lat / lon): the nearest one within NEAR_KM, else null
export function sceneFor(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  let best = null, bestD = NEAR_KM
  for (const pl of PLACES) {
    const dLat = ((pl.lat - lat) * Math.PI) / 180, dLon = ((pl.lon - lon) * Math.PI) / 180
    const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat * Math.PI) / 180) * Math.cos((pl.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
    const d = 2 * 6371 * Math.asin(Math.sqrt(a))
    if (d < bestD) (best = pl.id), (bestD = d)
  }
  return best
}
