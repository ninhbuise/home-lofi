// The pixel Đà Lạt's drawing (app/pixel-scene.js runs it): everything that touches a canvas. createScene(canvas, { phase,
// mode }) draws the parts that don't move once and returns frame(t), which draws the picture at t seconds.
// `makeLayer` (optional): how to make a blank canvas for a layer, for rendering outside a browser.
import { H, HORIZON, W, mix, palette, ridge, rng, twinPeaks, weatherLook } from './pixel-scene.js'

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] // 4×4 ordered dither for the sky's bands

// a blank canvas to draw a layer on (the browser's, or a stand-in's for rendering outside one)
let makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
function layer(w = W, h = H) {
  return makeCanvas(w, h)
}
// a filled pixel disc (no anti-aliasing: whole pixels only)
function disc(g, cx, cy, r) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy))
    g.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1)
  }
}
// a pixel pine: stacked triangles, `h` tall, its tip at (x, top)
function pine(g, x, top, h) {
  const tiers = Math.max(2, Math.round(h / 3))
  for (let y = 0; y < h; y++) {
    const inTier = y % Math.ceil(h / tiers)
    const half = Math.floor((inTier + 1 + Math.floor(y / (h / tiers))) / 1.6)
    g.fillRect(x - half, top + y, half * 2 + 1, 1)
  }
  g.fillRect(x, top + h, 1, 2)
}

// The parts that don't move, drawn once per phase + weather: the sky, the land (transparent above the ridges), the
// framing pines, and where the windows and the church clock are (lit each frame)
function build(phase, mode) {
  const p = palette(phase, mode)
  const r = rng(1584071) // Đà Lạt's id: the same town every time

  // sky: 10 bands from top to bottom color, dithered into each other
  const sky = layer(W, HORIZON)
  const sg = sky.getContext('2d')
  const img = sg.createImageData(W, HORIZON)
  const BANDS = 10
  const cols = Array.from({ length: BANDS + 1 }, (_, i) => mix(p.skyTop, p.skyBottom, i / BANDS))
  const rgb = cols.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
  for (let y = 0; y < HORIZON; y++) {
    const t = (y / HORIZON) * BANDS
    const b = Math.floor(t), f = t - b
    for (let x = 0; x < W; x++) {
      const c = rgb[f * 16 > BAYER[(y % 4) * 4 + (x % 4)] ? Math.min(BANDS, b + 1) : b]
      const o = (y * W + x) * 4
      img.data[o] = c[0]
      img.data[o + 1] = c[1]
      img.data[o + 2] = c[2]
      img.data[o + 3] = 255
    }
  }
  sg.putImageData(img, 0, 0)

  const land = layer(W, HORIZON)
  const g = land.getContext('2d')
  const fill = (line, color) => {
    g.fillStyle = color
    line.forEach((y, x) => g.fillRect(x, y, 1, HORIZON - y))
  }
  // far range with Langbiang's two summits, then the pine hills, then the town's hill
  const far = twinPeaks(ridge(11, W, 96, 20), 62, 24, 24)
  fill(far, p.far)
  const hills = ridge(23, W, 106, 16)
  fill(hills, p.hills)
  g.fillStyle = p.pines
  for (let x = 2; x < W; x += 3 + Math.floor(r() * 4)) {
    const h = 4 + Math.floor(r() * 6)
    pine(g, x, hills[x] - h + 2, h)
  }
  // villas up the hillside: smaller, half hidden in the pines
  const windows = []
  const upper = []
  for (let i = 0; i < 40 && upper.length < 12; i++) {
    const x = 40 + Math.floor(r() * (W - 80))
    if (upper.some((u) => Math.abs(u - x) < 9)) continue
    upper.push(x)
  }
  for (const x of upper) {
    const w = 4 + Math.floor(r() * 3), h = 3 + Math.floor(r() * 2)
    const base = hills[x + (w >> 1)] + 4 + Math.floor(r() * 4)
    g.fillStyle = mix(p.wall, p.hills, 0.3)
    g.fillRect(x, base - h, w, h)
    g.fillStyle = mix(p.roof, p.hills, 0.25)
    for (let k = 0; k <= Math.ceil(w / 2); k++) g.fillRect(x - 1 + k, base - h - k, w + 2 - k * 2, 1)
    windows.push({ x: x + 1 + Math.floor(r() * (w - 2)), y: base - h + 1, seed: r() * 100, warm: r() })
  }

  const near = ridge(37, W, 117, 8)
  fill(near, p.near)

  // villas: a wall, a stepped terracotta roof, windows (lit later)
  const spots = []
  for (let i = 0; i < 40 && spots.length < 15; i++) {
    const x = 8 + Math.floor(r() * (W - 24))
    if (x > 182 && x < 212) continue // the church's place
    if (spots.some((s) => Math.abs(s - x) < 11)) continue
    spots.push(x)
  }
  for (const x of spots.sort((a, b) => a - b)) {
    const w = 6 + Math.floor(r() * 4), h = 4 + Math.floor(r() * 3)
    const base = near[x + (w >> 1)] + 3
    g.fillStyle = p.wall
    g.fillRect(x, base - h, w, h)
    g.fillStyle = p.roof
    for (let k = 0; k <= Math.ceil(w / 2); k++) g.fillRect(x - 1 + k, base - h - k, w + 2 - k * 2, 1)
    for (let wx = x + 1; wx < x + w - 1; wx += 3) windows.push({ x: wx, y: base - h + 1 + Math.floor(r() * Math.max(1, h - 3)), seed: r() * 100, warm: r() })
  }

  // the Chicken Church: a tower, its spire, the rooster on top, a round clock
  const cx = 196, cbase = near[cx] + 4
  g.fillStyle = p.wall
  g.fillRect(cx - 7, cbase - 9, 15, 9) // nave
  g.fillRect(cx - 3, cbase - 24, 7, 16) // tower
  g.fillStyle = p.roof
  for (let k = 0; k < 8; k++) g.fillRect(cx - 7 + k, cbase - 10 - k, 15 - k * 2, 1)
  g.fillStyle = mix(p.wall, p.roof, 0.35)
  for (let k = 0; k < 12; k++) g.fillRect(cx - 3 + Math.floor(k / 3.4), cbase - 25 - k, 7 - Math.floor(k / 3.4) * 2, 1)
  g.fillStyle = p.roof
  g.fillRect(cx, cbase - 40, 1, 4) // the cross
  g.fillRect(cx - 1, cbase - 39, 3, 1)
  g.fillRect(cx - 1, cbase - 41, 2, 1) // the rooster
  windows.push({ x: cx - 5, y: cbase - 6, seed: 3, warm: 1 }, { x: cx + 5, y: cbase - 6, seed: 7, warm: 1 })
  const clock = { x: cx, y: cbase - 19 }

  // street lamps along the lake road (lit, and streaking across the water, after dark)
  g.fillStyle = mix(p.near, '#000000', 0.4)
  const lamps = []
  for (let x = 46; x < 286; x += 24 + Math.floor(r() * 10)) {
    g.fillRect(x, HORIZON - 4, 1, 4)
    lamps.push({ x, y: HORIZON - 5, seed: r() * 10 })
  }

  // framing pines on both shores, darker, standing in front of the lake
  const fg = layer()
  const fgc = fg.getContext('2d')
  fgc.fillStyle = mix(p.pines, '#000000', 0.45)
  const big = rng(7)
  for (const [x0, x1] of [
    [-6, 34],
    [288, 330],
  ]) {
    for (let x = x0; x < x1; x += 6 + Math.floor(big() * 6)) {
      const h = 34 + Math.floor(big() * 30)
      pine(fgc, x, HORIZON + 10 - h, h)
    }
  }
  // the banks slope down into the water toward the middle
  for (let x = -6; x < 46; x++) {
    const k = Math.max(0, x / 46)
    fgc.fillRect(x, Math.round(HORIZON + 4 + k * k * 46), 1, H)
  }
  for (let x = 276; x < W; x++) {
    const k = Math.max(0, (W - x) / 44)
    fgc.fillRect(x, Math.round(HORIZON + 4 + k * k * 46), 1, H)
  }
  // a shore line, and the far bank where the town meets the water
  fgc.fillStyle = mix(p.near, '#000000', 0.25)
  fgc.fillRect(34, HORIZON, 254, 1)

  return { p, sky, land, fg, windows, clock, lamps }
}

function makeClouds(look, phase) {
  const r = rng(99)
  return Array.from({ length: look.clouds }, (_, i) => {
    const w = 26 + Math.floor(r() * 40)
    return {
      x: r() * (W + 80) - 40,
      y: 8 + r() * (look.gloom > 0.3 ? 40 : 50),
      w,
      puffs: Array.from({ length: 3 + Math.floor(w / 12) }, (_, k) => ({ dx: (k / (2 + w / 12)) * w, dy: (r() - 0.5) * 4, r: 4 + Math.floor(r() * 5) })),
      speed: 0.6 + r() * 1.2 + (look.gloom > 0.3 ? 1 : 0),
      shade: i % 3,
      night: phase === 'night',
    }
  })
}

function makeDrops(n, light) {
  const r = rng(5)
  return Array.from({ length: n }, () => ({ x: r() * (W + 40), y: r() * H, v: (light ? 90 : 160) + r() * 60, end: HORIZON + 4 + r() * (H - HORIZON - 4) }))
}

export function createScene(canvas, { phase = 'night', mode = 'clear' } = {}, makeLayer) {
  if (makeLayer) makeCanvas = makeLayer
  const g = canvas.getContext('2d')
  const look = weatherLook(mode)
  const s = build(phase, mode)
  const { p } = s
  const clouds = makeClouds(look, phase)
  const drops = makeDrops(look.rain, look.light)
  const r = rng(42)
  const stars = Array.from({ length: 90 }, () => ({ x: Math.floor(r() * W), y: Math.floor(r() * 92), tw: r() * 6, big: r() < 0.12 }))
  const flakes = Array.from({ length: look.snow }, () => ({ x: r() * W, y: r() * H, v: 8 + r() * 10, ph: r() * 6 }))
  const leaves = Array.from({ length: look.leaves }, () => ({ x: r() * W, y: r() * H, v: 10 + r() * 12, ph: r() * 6, c: ['#d9822b', '#b5522b', '#e0b44a'][Math.floor(r() * 3)] }))
  const flies = Array.from({ length: phase === 'night' && !look.rain && !look.snow ? 16 : 0 }, () => ({ x: 40 + r() * 240, y: 108 + r() * 22, ph: r() * 6 }))
  const dark = phase === 'night' || phase === 'dusk' || phase === 'dawn'
  let strike = { at: 3 + r() * 6, bolt: null }

  function frame(t) {
    g.imageSmoothingEnabled = false
    g.drawImage(s.sky, 0, 0)

    // stars (fewer at twilight, hidden by cloud), then the moon or the sun
    if (phase !== 'day') {
      const show = (phase === 'night' ? 1 : 0.35) * (1 - look.gloom)
      for (const st of stars) {
        const a = show * (0.45 + 0.55 * Math.max(0, Math.sin(t * 1.3 + st.tw * 7)))
        if (a < 0.08) continue
        g.globalAlpha = a
        g.fillStyle = '#fff6d8'
        g.fillRect(st.x, st.y, 1, 1)
        if (st.big && a > 0.7) g.fillRect(st.x - 1, st.y, 3, 1), g.fillRect(st.x, st.y - 1, 1, 3)
      }
      g.globalAlpha = 1
    }
    const body =
      phase === 'night' ? { x: 252, y: 28, r: 8, c: '#fff1c2', glow: '#fff1c2' }
      : phase === 'day' ? { x: 62, y: 30, r: 8, c: '#fff4b0', glow: '#fffbe0' }
      : phase === 'dawn' ? { x: 44, y: HORIZON - 34, r: 10, c: '#ffd59a', glow: '#ffb27a' }
      : { x: 276, y: HORIZON - 32, r: 10, c: '#ffb07a', glow: '#ff8a5c' }
    g.globalAlpha = 0.12 * (1 - look.gloom)
    g.fillStyle = body.glow
    disc(g, body.x, body.y, body.r + 7)
    g.globalAlpha = 0.2 * (1 - look.gloom)
    disc(g, body.x, body.y, body.r + 3)
    g.globalAlpha = 1 - look.gloom * 0.8
    g.fillStyle = body.c
    disc(g, body.x, body.y, body.r)
    if (phase === 'night') {
      g.fillStyle = mix(body.c, '#b9a98a', 0.5)
      g.fillRect(body.x - 3, body.y - 2, 2, 2)
      g.fillRect(body.x + 2, body.y + 2, 3, 2)
      g.fillRect(body.x - 1, body.y + 4, 1, 1)
    }
    g.globalAlpha = 1

    // clouds drifting right, wrapping around
    for (const c of clouds) {
      const x = ((c.x + t * c.speed) % (W + 90)) - 45
      const base = phase === 'day' ? '#ffffff' : phase === 'night' ? mix(p.skyBottom, '#ffffff', 0.12) : mix(p.skyBottom, '#ffffff', 0.35)
      const col = look.gloom ? mix(base, phase === 'night' ? '#10121c' : '#5c6470', look.gloom * (0.6 + c.shade * 0.15)) : base
      g.fillStyle = mix(col, '#000000', 0.12)
      for (const pf of c.puffs) disc(g, x + pf.dx, c.y + pf.dy + 1, pf.r)
      g.fillStyle = col
      for (const pf of c.puffs) disc(g, x + pf.dx, c.y + pf.dy, pf.r)
    }

    g.drawImage(s.land, 0, 0)

    // windows: warm and flickering after dark (a few off), dark glass by day
    for (const w of s.windows) {
      if (dark) {
        const on = Math.sin(t * 0.05 + w.seed) > -0.6
        if (!on) continue
        const flick = 0.85 + 0.15 * Math.sin(t * (2 + w.warm * 3) + w.seed)
        g.globalAlpha = flick
        g.fillStyle = w.warm > 0.5 ? '#ffd27a' : '#ffb35c'
      } else g.fillStyle = mix(p.wall, '#2a3140', 0.6)
      g.fillRect(w.x, w.y, 1, 2)
      g.globalAlpha = 1
    }
    g.fillStyle = dark ? '#fff0b8' : mix(p.wall, '#2a3140', 0.4)
    disc(g, s.clock.x, s.clock.y, 1)
    for (const l of s.lamps) {
      if (dark) {
        g.globalAlpha = 0.25
        g.fillStyle = '#ffcf7a'
        disc(g, l.x, l.y, 2)
        g.globalAlpha = 1
        g.fillStyle = '#ffe2a0'
      } else g.fillStyle = mix(p.near, '#000000', 0.2)
      g.fillRect(l.x - 1, l.y, 3, 1)
    }

    // mist drifting through the valleys
    const fogA = look.fog * (phase === 'day' ? 0.22 : 0.16)
    g.fillStyle = p.fog
    for (const [y, hgt, sp] of [
      [100, 6, 3],
      [111, 7, -2],
      [121, 6, 1.5],
    ]) {
      for (let x = -16; x < W + 16; x += 4) {
        const a = fogA * (0.55 + 0.45 * Math.sin((x + t * sp * 6) / 23 + y))
        if (a <= 0.02) continue
        g.globalAlpha = a
        g.fillRect(x, y + Math.round(Math.sin((x + t * sp * 4) / 31) * 2), 4, hgt)
      }
    }
    g.globalAlpha = 1

    // the lake: the scene above, upside down and rippling, under the water's color
    for (let i = 0; i < H - HORIZON; i++) {
      const sy = HORIZON - 1 - Math.floor(i * 1.35)
      if (sy < 0) break
      const dx = Math.round(Math.sin(t * 2.2 + i * 0.55) * (0.6 + i * 0.05))
      g.drawImage(canvas, 0, sy, W, 1, dx, HORIZON + i, W, 1)
    }
    const water = g.createLinearGradient(0, HORIZON, 0, H)
    water.addColorStop(0, p.water)
    water.addColorStop(1, p.deep)
    g.globalAlpha = 0.62
    g.fillStyle = water
    g.fillRect(0, HORIZON, W, H - HORIZON)
    // the lamps' light streaking across the water, broken up by the ripples
    if (dark) {
      g.fillStyle = '#ffc870'
      for (const l of s.lamps) {
        for (let y = HORIZON + 1; y < H - 4; y += 2) {
          if (Math.sin(t * 3 + y * 1.7 + l.seed) < -0.3) continue
          const wob = Math.round(Math.sin(t * 2.2 + y * 0.55 + l.seed) * (1 + (y - HORIZON) * 0.04))
          g.globalAlpha = 0.5 * (1 - (y - HORIZON) / (H - HORIZON)) * (1 - look.gloom * 0.5)
          g.fillRect(l.x - 1 + wob, y, 2 + ((y >> 1) % 2), 1)
        }
      }
      g.globalAlpha = 1
    }
    g.globalAlpha = 0.35
    g.fillStyle = dark ? '#ffd9a0' : '#ffffff'
    for (let k = 0; k < 14; k++) {
      const y = HORIZON + 3 + ((k * 7 + Math.floor(t * 3)) % (H - HORIZON - 3))
      const x = ((k * 53 + Math.floor(t * (6 + (k % 3)))) % (W + 20)) - 10
      g.fillRect(x, y, 3 + (k % 4), 1)
    }
    g.globalAlpha = 1

    g.drawImage(s.fg, 0, 0)

    // fireflies by the shore at night
    for (const f of flies) {
      const a = Math.max(0, Math.sin(t * 1.7 + f.ph * 3))
      if (a < 0.2) continue
      g.globalAlpha = a
      g.fillStyle = '#e8ff8a'
      g.fillRect(Math.round(f.x + Math.sin(t * 0.4 + f.ph) * 8), Math.round(f.y + Math.cos(t * 0.5 + f.ph) * 3), 1, 1)
    }
    g.globalAlpha = 1

    // rain: slanted streaks, a splash where each meets the lake
    if (drops.length) {
      g.fillStyle = mix(p.fog, '#ffffff', 0.3)
      g.globalAlpha = look.light ? 0.45 : 0.6
      const len = look.light ? 2 : 4
      for (const d of drops) {
        const y = (d.y + t * d.v) % (d.end + 10)
        const x = (d.x - y * 0.25) % (W + 40)
        if (y < d.end) {
          for (let k = 0; k < len; k++) g.fillRect(Math.round(x - k * 0.25), Math.round(y - k), 1, 1)
        } else g.fillRect(Math.round(x) - 1, Math.round(d.end), 3, 1)
      }
      g.globalAlpha = 1
    }
    for (const f of flakes) {
      const y = (f.y + t * f.v) % H
      g.fillStyle = '#ffffff'
      g.fillRect(Math.round((f.x + Math.sin(t + f.ph) * 4 + W) % W), Math.round(y), 1, 1)
    }
    for (const l of leaves) {
      const y = (l.y + t * l.v) % H
      const x = (l.x + t * 6 + Math.sin(t * 1.5 + l.ph) * 10 + W) % W
      g.fillStyle = l.c
      g.fillRect(Math.round(x), Math.round(y), Math.sin(t * 3 + l.ph) > 0 ? 2 : 1, Math.sin(t * 3 + l.ph) > 0 ? 1 : 2)
    }

    // thunder: now and then a flash and a jagged bolt down to the hills
    if (look.thunder) {
      if (t > strike.at) {
        const b = [{ x: 60 + r() * 200, y: 18 }]
        while (b.at(-1).y < 104) b.push({ x: b.at(-1).x + (r() - 0.5) * 14, y: b.at(-1).y + 6 + r() * 8 })
        strike = { at: t + 6 + r() * 10, from: t, bolt: b }
      }
      const since = t - (strike.from ?? -9)
      if (since < 0.35) {
        g.globalAlpha = since < 0.08 ? 0.45 : 0.18
        g.fillStyle = '#e8ecff'
        g.fillRect(0, 0, W, H)
        g.globalAlpha = 1
        g.fillStyle = '#ffffff'
        const b = strike.bolt
        for (let k = 1; k < b.length; k++) {
          const steps = Math.ceil(b[k].y - b[k - 1].y)
          for (let j = 0; j <= steps; j++) g.fillRect(Math.round(b[k - 1].x + ((b[k].x - b[k - 1].x) * j) / steps), Math.round(b[k - 1].y + j), 1, 1)
        }
      }
    }
  }
  return frame
}
