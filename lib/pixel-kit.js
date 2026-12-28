// Shared tools for the pixel scenes (lib/scenes/*.js, run by lib/pixel-draw.js): blank layers, whole-pixel shapes,
// colour helpers, water reflections, people, lit windows, blinking beacons, drifting mist. Everything that touches a
// canvas; the pure half (palettes, weather looks, seeded randomness) is lib/pixel-scene.js.
import { H, W, mix } from './pixel-scene.js'

// a blank canvas to draw a layer on (the browser's, or a stand-in's for rendering outside one)
let makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
export const setLayerMaker = (fn) => (makeCanvas = fn)
export const layer = (w = W, h = H) => makeCanvas(w, h)

export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] // 4×4 ordered dither
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
export const frac = (v) => v - Math.floor(v)
export const dither = (x, y, k) => k * 16 > BAYER[(y & 3) * 4 + (x & 3)] // true on a share k of the pixels, evenly spread

// filled pixel shapes (whole pixels only, no anti-aliasing)
export function disc(g, cx, cy, r) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy))
    g.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1)
  }
}
export function ellipse(g, cx, cy, rx, ry) {
  for (let dy = -Math.ceil(ry); dy <= ry; dy++) {
    const dx = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))))
    g.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1)
  }
}
export function pine(g, x, top, h) {
  for (let y = 0; y < h; y++) {
    const half = Math.floor((y + 1) / 2.2)
    g.fillRect(x - half, top + y, half * 2 + 1, 1)
  }
}
// a round shrub or tree crown, lit from the upper left
export function shrub(g, x, y, r, base, dark) {
  g.fillStyle = mix(base, '#000000', 0.3)
  disc(g, x, y, r)
  g.fillStyle = base
  disc(g, x - 0.5, y - 0.5, Math.max(0, r - 1))
  g.fillStyle = mix(base, '#ffffff', dark ? 0.05 : 0.25)
  g.fillRect(Math.round(x - r / 2), Math.round(y - r / 2), 1, 1)
}
// a leafy crown made of a few shrubs, for bigger trees
export function crown(g, x, y, r, base, dark, rand) {
  for (let k = 0; k < 5; k++) shrub(g, x + (rand() - 0.5) * r * 1.4, y + (rand() - 0.5) * r * 0.8, Math.max(2, Math.round(r * (0.5 + rand() * 0.3))), base, dark)
}

// The sky: bands from top to bottom colour down to `horizon`, dithered into each other (below it: the bottom colour)
export function skyLayer(p, horizon, h = H) {
  const c = layer(W, h)
  const g = c.getContext('2d')
  const img = g.createImageData(W, h)
  const BANDS = 10
  const bands = Array.from({ length: BANDS + 1 }, (_, i) => rgb(mix(p.skyTop, p.skyBottom, i / BANDS)))
  for (let y = 0; y < h; y++) {
    const t = Math.min(1, y / horizon) * BANDS
    const b = Math.floor(t), f = t - b
    for (let x = 0; x < W; x++) {
      const col = bands[f * 16 > BAYER[(y % 4) * 4 + (x % 4)] ? Math.min(BANDS, b + 1) : b]
      img.data.set([col[0], col[1], col[2], 255], (y * W + x) * 4)
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

// A still lake / river: the picture above `line` (the layers given, drawn in order onto one canvas) flipped below it,
// pulled toward the water's colour, darker with depth. Returns a layer the size of the picture; draw it with
// `ripple` so its rows sway.
export function reflection(sources, line, water, { k = 0.45, fade = 0.35 } = {}) {
  const src = layer()
  const sg = src.getContext('2d')
  for (const s of sources) sg.drawImage(s, 0, 0)
  const from = sg.getImageData(0, 0, W, H).data
  const out = layer()
  const og = out.getContext('2d')
  const img = og.createImageData(W, H)
  const wc = rgb(water)
  for (let y = line; y < H; y++) {
    const sy = 2 * line - y - 1
    if (sy < 0) continue
    const depth = (y - line) / (H - line)
    for (let x = 0; x < W; x++) {
      const i = (sy * W + x) * 4
      if (!from[i + 3]) continue
      const c = lerp([from[i], from[i + 1], from[i + 2]], wc, Math.min(1, k + depth * fade))
      img.data.set([c[0], c[1], c[2], 255], (y * W + x) * 4)
    }
  }
  og.putImageData(img, 0, 0)
  return out
}
// draw a reflection layer from `line` down, each row nudged sideways by a slow wave (stronger in the wind / rain)
export function ripple(g, refl, line, t, amp = 1, bottom = H) {
  for (let y = line; y < bottom; y++) {
    const d = (y - line) / (H - line)
    const dx = Math.round(Math.sin(y * 0.9 + t * 2.2) * amp * (0.4 + d) + Math.sin(y * 0.31 - t * 1.3) * amp * 0.5)
    g.drawImage(refl, 0, y, W, 1, dx, y, W, 1)
  }
}
// short light streaks on the water: the sky's glints, a lamp's or the moon's path
export function glints(g, t, { x0 = 0, x1 = W, y0, y1, color, n = 40, seed = 1, a = 0.35 }) {
  g.fillStyle = color
  for (let k = 0; k < n; k++) {
    const r = frac(Math.sin((k + seed) * 91.7) * 4375.85)
    const y = Math.round(y0 + frac(r * 7.3) * (y1 - y0))
    const x = x0 + frac(r * 13.1 + t * 0.01 * (k % 3 ? 1 : -1)) * (x1 - x0)
    const on = Math.sin(t * (1 + r * 2) + k) > 0.2
    if (!on) continue
    g.globalAlpha = a
    g.fillRect(Math.round(x), y, 2 + Math.round(((y - y0) / (y1 - y0 || 1)) * 3), 1)
  }
  g.globalAlpha = 1
}

// one person: shadow, legs (a step), coat, head, an umbrella when it rains
export function person(g, x, y, { coat, brolly, step, wet, dark, hat }) {
  g.fillStyle = 'rgba(0,0,0,0.25)'
  g.fillRect(x, y + 1, 3, 1)
  g.fillStyle = dark ? '#2a2a34' : '#3a3a48'
  g.fillRect(x + (step ? 0 : 1), y - 1, 1, 2)
  g.fillStyle = dark ? mix(coat, '#000000', 0.45) : coat
  g.fillRect(x, y - 4, 2, 3)
  g.fillStyle = dark ? '#8a6a5a' : '#f1c9a5'
  g.fillRect(x, y - 6, 2, 2)
  if (wet) {
    g.fillStyle = dark ? mix(brolly, '#000000', 0.35) : brolly
    g.fillRect(x - 2, y - 8, 6, 1)
    g.fillRect(x - 1, y - 9, 4, 1)
    g.fillRect(x + 1, y - 7, 1, 1)
  } else if (hat) {
    // a nón lá: the conical leaf hat
    g.fillStyle = dark ? '#8a7a50' : '#e8d8a0'
    g.fillRect(x - 1, y - 6, 4, 1)
    g.fillRect(x, y - 7, 2, 1)
  }
}
export const COATS = ['#e05a5a', '#5a8ae0', '#f2c230', '#f4f4f4', '#6ad09a', '#c77ae0', '#3a3a4a', '#ff9a5a']

// lit windows after dark: each { x, y, seed, warm, w?, h? }, now and then one goes off for a while
export function windowsGlow(g, t, windows) {
  for (const w of windows) {
    if (Math.sin(t * 0.05 + w.seed) < -0.5) continue
    g.globalAlpha = 0.8 + 0.2 * Math.sin(t * (2 + w.warm * 3) + w.seed)
    g.fillStyle = w.color ?? (w.warm > 0.5 ? '#ffd27a' : '#ffb35c')
    g.fillRect(w.x, w.y, w.w ?? 1, w.h ?? 1)
  }
  g.globalAlpha = 1
}
// red aircraft lights on masts and towers: each { x, y }, blinking, with a glow after dark
export function beacons(g, t, list, dark) {
  list.forEach((m, i) => {
    if (Math.sin(t * 3 + i * 1.7) <= 0) return
    g.fillStyle = '#ff3b3b'
    g.fillRect(m.x, m.y, 1, 1)
    if (dark) {
      g.globalAlpha = 0.3
      disc(g, m.x, m.y, 2)
      g.globalAlpha = 1
    }
  })
}
// mist drifting in bands: each [y, height, speed]; `a` = how thick
export function mist(g, t, bands, color, a) {
  g.fillStyle = color
  for (const [y, hgt, sp] of bands) {
    for (let x = -16; x < W + 16; x += 4) {
      const al = a * (0.55 + 0.45 * Math.sin((x + t * sp * 6) / 23 + y))
      if (al <= 0.02) continue
      g.globalAlpha = al
      g.fillRect(x, y + Math.round(Math.sin((x + t * sp * 4) / 31) * 2), 4, hgt)
    }
  }
  g.globalAlpha = 1
}
// a soft round glow (lamps, lanterns): two rings of light around a point
export function glow(g, x, y, r, color, a) {
  g.fillStyle = color
  g.globalAlpha = a * 0.5
  disc(g, x, y, r)
  g.globalAlpha = a
  disc(g, x, y, Math.max(1, Math.round(r / 2)))
  g.globalAlpha = 1
}

// A picture made pixel by pixel: at(x, y) -> [r, g, b, alpha 0..255] or nothing
export function paint(w, h, at) {
  const c = layer(w, h), g = c.getContext('2d'), img = g.createImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = at(x, y)
    if (v) img.data.set(v, (y * w + x) * 4)
  }
  g.putImageData(img, 0, 0)
  return c
}
// A pool of light, drawn once: it fades outward in dithered steps, so no rings show. `shine` adds it to the picture as
// light does (a warm lamp over blue night stays warm, not brown); cheap enough for every frame.
export function light(rx, ry, color, power = 1.8, steps = 12) {
  const c = rgb(color), sprite = paint(rx * 2 + 1, ry * 2 + 1, (x, y) => {
    const d = Math.hypot((x - rx) / rx, (y - ry) / ry)
    if (d >= 1) return
    const k = (1 - d) ** power * steps, q = Math.floor(k) + (dither(x, y, k - Math.floor(k)) ? 1 : 0)
    return q ? [...c, (q / steps) * 255] : undefined
  })
  return { sprite, rx, ry }
}
export function shine(g, l, x, y, a) {
  if (a <= 0.01) return
  g.globalCompositeOperation = 'screen'
  g.globalAlpha = Math.min(1, a)
  g.drawImage(l.sprite, Math.round(x) - l.rx, Math.round(y) - l.ry)
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
}
// A bank of mist, drawn once and as wide as the picture, soft above and below; `driftMist` lets it wander and wrap round
export const mistBank = (h, color, seed) => {
  const c = rgb(color)
  return paint(W, h, (x, y) => {
    const u = (x / W) * Math.PI * 2, thick = 0.5 + 0.28 * Math.sin(u * 2 + seed) + 0.22 * Math.sin(u * 5 + seed * 2.3), mid = h / 2 + Math.sin(u * 3 + seed) * h * 0.12
    const k = Math.max(0, thick) * Math.max(0, 1 - Math.abs(y - mid) / (h * 0.38)) * 8, q = Math.floor(k) + (dither(x, y, k - Math.floor(k)) ? 1 : 0)
    return q ? [...c, (q / 8) * 255] : undefined
  })
}
export function driftMist(g, t, bank, y, speed, a) {
  if (a <= 0.01) return
  const x = Math.round((((t * speed) % W) + W) % W)
  g.globalAlpha = Math.min(1, a)
  g.drawImage(bank, x, y)
  if (x) g.drawImage(bank, x - W, y)
  g.globalAlpha = 1
}

// An ordinary tower for a skyline: a box shaded on the right, a lit edge, a grid of windows; lit ones go into
// `windows` (and are painted onto `lights`, for reflections, when given). Returns its colour.
export function tower(g, x, w, top, base, c, r, windows, lights, { every = 2, chance = 0.42, cool = 0.3 } = {}) {
  g.fillStyle = c
  g.fillRect(x, top, w, base - top)
  const side = Math.max(1, Math.round(w / 4))
  g.fillStyle = mix(c, '#000000', 0.25)
  g.fillRect(x + w - side, top, side, base - top)
  g.fillStyle = mix(c, '#ffffff', 0.18)
  g.fillRect(x, top, 1, base - top)
  g.fillRect(x, top, w, 1)
  const win = mix(c, '#0a1020', 0.45)
  for (let y = top + 2; y < base - 1; y += every) {
    for (let wx = x + 1; wx < x + w - 1; wx += 2) {
      g.fillStyle = win
      g.fillRect(wx, y, 1, 1)
      if (r() < chance) {
        const lw = { x: wx, y, seed: r() * 100, warm: r(), color: r() < cool ? '#cfe6ff' : undefined }
        windows.push(lw)
        if (lights) {
          lights.fillStyle = lw.color ?? (lw.warm > 0.5 ? '#ffd27a' : '#ffb35c')
          lights.fillRect(wx, y, 1, 1)
        }
      }
    }
  }
  return c
}
// a beam of light (a searchlight, a laser) from (x, y) at `angle` (radians, 0 = right, -π/2 = up), fading along `len`
export function beam(g, x, y, angle, len, color, a = 0.25, width = 1) {
  g.fillStyle = color
  const dx = Math.cos(angle), dy = Math.sin(angle)
  for (let k = 0; k < len; k++) {
    g.globalAlpha = a * (1 - k / len)
    const w = Math.max(1, Math.round(width * (1 + k / len)))
    g.fillRect(Math.round(x + dx * k), Math.round(y + dy * k), w, 1)
  }
  g.globalAlpha = 1
}
// true for the first `on` seconds of every `period` (a light show that runs now and then)
export const onEvery = (t, period, on) => t % period < on

// a junk: a dark wooden hull with an upswept stern, a cabin, three batwing sails with battens
export function junk(g, x, y, { hull, sail, cabin, dark, t, flip = false, a = 1 }) {
  const Y = (yy) => (flip ? 2 * y - yy : yy)
  g.globalAlpha = a
  g.fillStyle = hull
  for (let i = 0; i < 22; i++) {
    const rise = i < 3 ? 3 - i : i > 18 ? i - 18 : 0
    g.fillRect(x + i, Y(y - 1 - rise), 1, 2 + rise)
  }
  g.fillStyle = cabin
  g.fillRect(x + 6, Y(y - 4), 10, 3)
  if (dark && !flip) {
    g.fillStyle = '#ffd27a'
    for (let k = 7; k < 16; k += 2) g.fillRect(x + k, y - 3, 1, 1)
  }
  for (const [mx, mh, sw] of [
    [5, 14, 7],
    [11, 18, 9],
    [17, 12, 6],
  ]) {
    g.fillStyle = mix(hull, '#000000', 0.2)
    for (let k = 0; k < mh; k++) g.fillRect(x + mx, Y(y - 4 - k), 1, 1)
    // the sail: a batwing, wider at the top, curved, ribbed
    for (let k = 1; k < mh - 1; k++) {
      const t2 = k / mh
      const half = Math.round(sw * (0.4 + 0.6 * t2) * (1 - Math.pow(t2, 6) * 0.4))
      const curve = Math.round(Math.sin(t2 * Math.PI) * 1.5)
      g.fillStyle = k % 3 === 0 ? mix(sail, '#000000', 0.35) : k % 3 === 1 ? sail : mix(sail, '#ffffff', 0.08)
      g.fillRect(x + mx - half + curve + 1, Y(y - 4 - k), half, 1)
    }
  }
  g.globalAlpha = 1
}
