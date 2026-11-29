// The pixel Lâm Viên Square's drawing (app/pixel-scene.js runs it): everything that touches a canvas.
// Seen from about 45° above the square: the paved plaza in front with the green-glass artichoke dome and the yellow
// wild-sunflower (dã quỳ) bud, flower beds, pines and lamps, people strolling; behind it Xuân Hương lake, the town on
// the far shore, pine hills and Langbiang's twin peaks. createScene(canvas, { phase, mode }) draws the parts that don't
// move once and returns frame(t), which draws the picture at t seconds. `makeLayer` (optional): how to make a blank
// canvas for a layer, for rendering outside a browser.
import { H, HORIZON, SHORE, W, mix, palette, ridge, rng, twinPeaks, weatherLook } from './pixel-scene.js'

const LAKE_END = SHORE - 5 // the railing; the embankment and the steps below it
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] // 4×4 ordered dither for the sky's bands
const ARTICHOKE = { cx: 204, base: 146, rmax: 36 }
const BUD = { cx: 108, base: 140, rmax: 14 }

// a blank canvas to draw a layer on (the browser's, or a stand-in's for rendering outside one)
let makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
const layer = (w = W, h = H) => makeCanvas(w, h)

// filled pixel shapes (whole pixels only, no anti-aliasing)
function disc(g, cx, cy, r) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy))
    g.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1)
  }
}
function ellipse(g, cx, cy, rx, ry) {
  for (let dy = -ry; dy <= ry; dy++) {
    const dx = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))))
    g.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1)
  }
}
const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
// a far pine: stacked tiers, its tip at (x, top)
function pine(g, x, top, h) {
  const tiers = Math.max(2, Math.round(h / 3))
  for (let y = 0; y < h; y++) {
    const half = Math.floor(((y % Math.ceil(h / tiers)) + 1 + Math.floor(y / (h / tiers))) / 1.6)
    g.fillRect(x - half, top + y, half * 2 + 1, 1)
  }
}
// a near pine seen from above: lit on the left, shaded on the right, its shadow on the paving
function tree(g, x, base, h, p) {
  g.globalAlpha = 0.28
  g.fillStyle = '#000000'
  ellipse(g, x + 3, base, Math.ceil(h / 3.5), 2)
  g.globalAlpha = 1
  const lit = mix(p.pines, p.hills, 0.55), dark = mix(p.pines, '#000000', 0.25)
  for (let y = 0; y < h; y++) {
    const half = Math.floor(((y + 1) / h) * (h / 3.2)) + (y % 5 === 4 ? 1 : 0)
    g.fillStyle = lit
    g.fillRect(x - half, base - h + y, half, 1)
    g.fillStyle = dark
    g.fillRect(x, base - h + y, half + 1, 1)
  }
  g.fillStyle = mix(p.roof, '#000000', 0.5)
  g.fillRect(x, base - 1, 1, 2)
}
// one glass bract / petal: a fat scale with a short point at (x, y), widening fast below it; `round` = a rounded
// petal (the bud) instead of a point
function petal(g, x, y, w, h, fill, edge, round) {
  for (let dy = 0; dy < h; dy++) {
    const u = (dy + 1) / h
    const half = Math.round((w / 2) * (round ? Math.sqrt(Math.min(1, u * 1.8)) : Math.sin((Math.PI / 2) * Math.min(1, u / 0.6))))
    g.fillStyle = fill
    g.fillRect(x - half, y + dy, half * 2 + 1, 1)
    g.fillStyle = edge
    g.fillRect(x - half, y + dy, 1, 1)
    g.fillRect(x + half, y + dy, 1, 1)
  }
}
// A dome of overlapping petals in rows, drawn from the top (inner) row down, so each outer row's tips overlap the one
// above. Each row is the front half of a ring, flattened by the view from above; petals seen edge-on are narrower.
function dome(g, { cx, base, rmax, rows, step, pw, ph, round, profile, dark, light, edge, dense = 0.5 }) {
  // a solid body first, so no gap between petals shows the plaza through
  const topY = base - (rows - 1) * step - ph
  g.fillStyle = mix(dark, '#000000', 0.2)
  for (let y = topY + 2; y <= base; y++) {
    const u = Math.min(1, Math.max(0, (base - ph * 0.6 - y) / ((rows - 1) * step)))
    const half = Math.round(rmax * profile(u) * 0.92)
    g.fillRect(cx - half, y, half * 2 + 1, 1)
  }
  for (let k = rows - 1; k >= 0; k--) {
    const r = Math.max(2, rmax * profile(k / (rows - 1)))
    const rowY = base - k * step - ph
    const n = Math.max(2, Math.round(r / (pw * dense)))
    const petals = []
    for (let j = 0; j < n; j++) {
      const th = (Math.PI * (j + 0.5)) / n + (k % 2 ? Math.PI / (2 * n) : 0)
      if (th >= Math.PI) continue
      petals.push(th)
    }
    petals.sort((a, b) => Math.sin(a) - Math.sin(b)) // the sides first, the nearest petals last
    for (const th of petals) {
      const lit = (1 + Math.cos(th)) / 2 // the light comes from the left
      petal(g, Math.round(cx - r * Math.cos(th)), Math.round(rowY + r * 0.3 * Math.sin(th)), Math.max(3, pw * (0.45 + 0.55 * Math.sin(th))), ph, mix(dark, light, 0.2 + 0.65 * lit), edge, round)
    }
  }
  petal(g, cx, base - rows * step - ph + 1, Math.max(3, pw - 4), ph - 2, light, edge, round)
}

// The parts that don't move, drawn once per phase + weather: the sky, the land beyond the lake (transparent above the
// ridges), the square in front, and where the windows, lamps and people are
function build(phase, mode) {
  const p = palette(phase, mode)
  const dark = phase !== 'day'
  const r = rng(1584071) // Đà Lạt's id: the same square every time

  // sky: 10 bands from top to bottom color, dithered into each other
  const sky = layer(W, HORIZON)
  const sg = sky.getContext('2d')
  const img = sg.createImageData(W, HORIZON)
  const BANDS = 10
  const rgb = Array.from({ length: BANDS + 1 }, (_, i) => mix(p.skyTop, p.skyBottom, i / BANDS)).map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
  for (let y = 0; y < HORIZON; y++) {
    const t = (y / HORIZON) * BANDS
    const b = Math.floor(t), f = t - b
    for (let x = 0; x < W; x++) {
      const c = rgb[f * 16 > BAYER[(y % 4) * 4 + (x % 4)] ? Math.min(BANDS, b + 1) : b]
      img.data.set([c[0], c[1], c[2], 255], (y * W + x) * 4)
    }
  }
  sg.putImageData(img, 0, 0)

  // beyond the lake: Langbiang's two summits on the far range, the pine hills, the town on the far shore
  const land = layer(W, HORIZON)
  const g = land.getContext('2d')
  const fill = (line, color) => {
    g.fillStyle = color
    line.forEach((y, x) => g.fillRect(x, y, 1, HORIZON - y))
  }
  fill(twinPeaks(ridge(11, W, 40, 12), 64, 20, 14), p.far)
  const hills = ridge(23, W, 50, 8)
  fill(hills, p.hills)
  g.fillStyle = p.pines
  for (let x = 1; x < W; x += 2 + Math.floor(r() * 3)) {
    const h = 3 + Math.floor(r() * 3)
    pine(g, x, hills[x] - h + 1, h)
  }
  const near = ridge(37, W, 57, 3)
  fill(near, p.near)
  const windows = []
  for (let x = 2; x < W - 6; x += 5 + Math.floor(r() * 5)) {
    const tall = r() < 0.15
    const w = tall ? 6 : 3 + Math.floor(r() * 3), h = tall ? 8 : 2 + Math.floor(r() * 2)
    const base = Math.min(HORIZON - 1, near[x] + 3)
    g.fillStyle = mix(p.wall, p.near, 0.35)
    g.fillRect(x, base - h, w, h)
    g.fillStyle = mix(p.roof, p.near, 0.3)
    g.fillRect(x - (tall ? 0 : 1), base - h - 1, w + (tall ? 0 : 2), 1)
    for (let wy = base - h + 1; wy < base; wy += 2) for (let wx = x + 1; wx < x + w - 1; wx += 2) if (r() < 0.6) windows.push({ x: wx, y: wy, seed: r() * 100, warm: r() })
  }
  const farLamps = []
  for (let x = 8; x < W; x += 14 + Math.floor(r() * 10)) farLamps.push({ x, y: HORIZON - 1, seed: r() * 10 })

  // the square, from the railing down
  const fg = layer()
  const f = fg.getContext('2d')
  // the embankment's railing and wall, then the steps down to the plaza
  f.fillStyle = mix(p.stone, '#000000', 0.45)
  f.fillRect(0, LAKE_END + 1, W, SHORE - LAKE_END)
  f.fillStyle = mix(p.stone, '#ffffff', 0.15)
  f.fillRect(0, LAKE_END, W, 1)
  for (let x = 1; x < W; x += 5) f.fillRect(x, LAKE_END, 1, 3)
  for (let k = 0; k < 4; k++) {
    f.fillStyle = k % 2 ? mix(p.stone, '#000000', 0.25) : mix(p.stone, '#ffffff', 0.08)
    f.fillRect(0, SHORE + 1 + k, W, 1)
  }
  // the plaza: paving darker toward the back, rings and spokes of stone around the artichoke, a fine tile dither
  const top = SHORE + 5
  for (let y = top; y < H; y++) {
    f.fillStyle = mix(p.stone, p.near, 0.35 * (1 - (y - top) / (H - top)))
    f.fillRect(0, y, W, 1)
  }
  const line = mix(p.stone, '#000000', 0.18)
  f.fillStyle = line
  for (const rx of [46, 80, 118, 160, 205]) {
    const ry = rx * 0.4
    for (let a = 0; a < Math.PI * 2; a += 0.6 / rx) {
      const x = Math.round(ARTICHOKE.cx + Math.cos(a) * rx), y = Math.round(ARTICHOKE.base + 2 + Math.sin(a) * ry)
      if (y >= top) f.fillRect(x, y, 1, 1)
    }
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2
    for (let rr = 40; rr < 230; rr += 1.5) {
      const x = Math.round(ARTICHOKE.cx + Math.cos(a) * rr), y = Math.round(ARTICHOKE.base + 2 + Math.sin(a) * rr * 0.4)
      if (y >= top && y < H) f.fillRect(x, y, 1, 1)
    }
  }
  f.fillStyle = mix(p.stone, '#ffffff', 0.12)
  for (let y = top + 1; y < H; y += 4) for (let x = (y >> 2) % 2 ? 2 : 0; x < W; x += 4) f.fillRect(x, y, 1, 1)

  // flower beds: a green top with Đà Lạt's flowers, a darker front
  const flowers = ['#ff8fb1', '#b07cff', '#ffd36e', '#ffffff', '#ff6f6f']
  for (const [x, y, w, h] of [
    [14, 104, 46, 6],
    [262, 104, 46, 6],
    [26, 150, 42, 7],
    [250, 158, 48, 7],
    [122, 168, 66, 7],
  ]) {
    f.fillStyle = mix(p.hills, '#000000', 0.15)
    f.fillRect(x, y, w, h)
    f.fillStyle = mix(p.stone, '#000000', 0.35)
    f.fillRect(x, y + h, w, 2)
    for (let k = 0; k < w * h * 0.35; k++) {
      f.fillStyle = dark ? mix(flowers[k % flowers.length], p.near, 0.45) : flowers[k % flowers.length]
      f.fillRect(x + Math.floor(r() * w), y + Math.floor(r() * h), 1, 1)
    }
  }

  // the dã quỳ bud and the artichoke, each on its round stone base
  for (const [b, rx, ry] of [
    [BUD, 17, 5],
    [ARTICHOKE, 37, 10],
  ]) {
    f.globalAlpha = 0.25
    f.fillStyle = '#000000'
    ellipse(f, b.cx + 6, b.base + 3, rx + 4, ry + 1)
    f.globalAlpha = 1
    f.fillStyle = mix(p.stone, '#000000', 0.3)
    ellipse(f, b.cx, b.base + 2, rx, ry)
    f.fillStyle = mix(p.stone, '#ffffff', 0.1)
    ellipse(f, b.cx, b.base + 1, rx - 2, ry - 2)
  }
  const seam = dark ? '#ffe3a0' : mix(p.glass, '#0b2a22', 0.55) // after dark the light inside shows through the seams
  dome(f, {
    cx: BUD.cx, base: BUD.base, rmax: BUD.rmax, rows: 5, step: 6, pw: 10, ph: 9, round: true, dense: 0.32,
    profile: (u) => Math.max(0.15, Math.sin(Math.PI * (0.3 + 0.7 * u)) * (1 - 0.2 * u)), // a teardrop bud
    dark: mix(p.bud, '#3a2400', 0.45), light: mix(p.bud, '#fff3b0', dark ? 0.35 : 0.45), edge: dark ? '#fff1b8' : mix(p.bud, '#5a3a00', 0.5),
  })
  dome(f, {
    cx: ARTICHOKE.cx, base: ARTICHOKE.base, rmax: ARTICHOKE.rmax, rows: 7, step: 6, pw: 13, ph: 11, dense: 0.42,
    profile: (u) => Math.max(0.12, Math.sin(Math.PI * (0.35 + 0.65 * u)) * (1 - 0.25 * u)), // a bulb, widest low down
    dark: mix(p.glass, '#06201a', 0.5), light: mix(p.glass, '#d8fff0', dark ? 0.25 : 0.5), edge: seam,
  })

  // pines around the square, lamps, both nearer ones lower and bigger
  for (const [x, base, h] of [
    [56, 112, 15],
    [270, 118, 17],
    [8, 130, 26],
    [304, 134, 26],
    [18, 174, 34],
    [312, 178, 36],
  ])
    tree(f, x, base, h, p)
  const lamps = []
  f.fillStyle = mix(p.stone, '#000000', 0.6)
  for (const [x, y] of [
    [74, 112],
    [150, 106],
    [252, 110],
    [296, 150],
    [16, 146],
    [84, 172],
    [238, 176],
    [178, 178],
  ]) {
    f.fillRect(x, y - 8, 1, 8)
    lamps.push({ x, y: y - 9 })
  }

  // people strolling (walk paths that keep off the domes and their bases)
  const people = []
  const coats = ['#e05a5a', '#5a8ae0', '#f2c230', '#f4f4f4', '#6ad09a', '#c77ae0', '#3a3a4a', '#ff9a5a']
  while (people.length < 16) {
    const x = 30 + r() * 260, y = top + 8 + r() * (H - top - 14)
    if (inEllipse(x, y, ARTICHOKE.cx, ARTICHOKE.base - 4, 48, 26) || inEllipse(x, y, BUD.cx, BUD.base - 4, 24, 14)) continue
    people.push({ x, y, ph: r() * 6, sp: 0.15 + r() * 0.25, coat: coats[Math.floor(r() * coats.length)], brolly: coats[Math.floor(r() * coats.length)] })
  }

  return { p, sky, land, fg, windows, farLamps, lamps, people }
}

function makeClouds(look, phase) {
  const r = rng(99)
  return Array.from({ length: look.clouds }, (_, i) => {
    const w = 22 + Math.floor(r() * 34)
    return {
      x: r() * (W + 80) - 40,
      y: 4 + r() * 24,
      puffs: Array.from({ length: 3 + Math.floor(w / 11) }, (_, k) => ({ dx: (k / (2 + w / 11)) * w, dy: (r() - 0.5) * 3, r: 3 + Math.floor(r() * 4) })),
      speed: 0.6 + r() * 1.2 + (look.gloom > 0.3 ? 1 : 0),
      shade: i % 3,
      night: phase === 'night',
    }
  })
}

function makeDrops(n, light) {
  const r = rng(5)
  return Array.from({ length: n }, () => ({ x: r() * (W + 40), y: r() * H, v: (light ? 90 : 160) + r() * 60, end: HORIZON + 2 + r() * (H - HORIZON - 2) }))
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
  const stars = Array.from({ length: 70 }, () => ({ x: Math.floor(r() * W), y: Math.floor(r() * 40), tw: r() * 6, big: r() < 0.12 }))
  const flakes = Array.from({ length: look.snow }, () => ({ x: r() * W, y: r() * H, v: 8 + r() * 10, ph: r() * 6 }))
  const leaves = Array.from({ length: look.leaves }, () => ({ x: r() * W, y: r() * H, v: 10 + r() * 12, ph: r() * 6, c: ['#d9822b', '#b5522b', '#e0b44a'][Math.floor(r() * 3)] }))
  const dark = phase !== 'day'
  const wet = look.rain > 0
  const crowd = s.people.slice(0, wet ? (phase === 'night' ? 5 : 9) : phase === 'night' ? 9 : 16)
  let strike = { at: 3 + r() * 6, bolt: null }

  return function frame(t) {
    g.imageSmoothingEnabled = false
    g.drawImage(s.sky, 0, 0)

    // stars (fewer at twilight, hidden by cloud), then the moon or the sun
    if (phase !== 'day') {
      const show = (phase === 'night' ? 1 : 0.35) * (1 - look.gloom)
      g.fillStyle = '#fff6d8'
      for (const st of stars) {
        const a = show * (0.45 + 0.55 * Math.max(0, Math.sin(t * 1.3 + st.tw * 7)))
        if (a < 0.08) continue
        g.globalAlpha = a
        g.fillRect(st.x, st.y, 1, 1)
        if (st.big && a > 0.7) g.fillRect(st.x - 1, st.y, 3, 1), g.fillRect(st.x, st.y - 1, 1, 3)
      }
      g.globalAlpha = 1
    }
    const body =
      phase === 'night' ? { x: 258, y: 16, r: 6, c: '#fff1c2', glow: '#fff1c2' }
      : phase === 'day' ? { x: 58, y: 16, r: 6, c: '#fff4b0', glow: '#fffbe0' }
      : phase === 'dawn' ? { x: 40, y: 36, r: 8, c: '#ffd59a', glow: '#ffb27a' }
      : { x: 280, y: 36, r: 8, c: '#ffb07a', glow: '#ff8a5c' }
    g.globalAlpha = 0.12 * (1 - look.gloom)
    g.fillStyle = body.glow
    disc(g, body.x, body.y, body.r + 6)
    g.globalAlpha = 0.2 * (1 - look.gloom)
    disc(g, body.x, body.y, body.r + 2)
    g.globalAlpha = 1 - look.gloom * 0.8
    g.fillStyle = body.c
    disc(g, body.x, body.y, body.r)
    if (phase === 'night') {
      g.fillStyle = mix(body.c, '#b9a98a', 0.5)
      g.fillRect(body.x - 2, body.y - 2, 2, 1)
      g.fillRect(body.x + 1, body.y + 1, 2, 2)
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

    // the far town's windows: warm and flickering after dark (a few off)
    if (dark) {
      for (const w of s.windows) {
        if (Math.sin(t * 0.05 + w.seed) < -0.5) continue
        g.globalAlpha = 0.8 + 0.2 * Math.sin(t * (2 + w.warm * 3) + w.seed)
        g.fillStyle = w.warm > 0.5 ? '#ffd27a' : '#ffb35c'
        g.fillRect(w.x, w.y, 1, 1)
      }
      g.globalAlpha = 1
    }
    for (const l of s.farLamps) {
      g.fillStyle = dark ? '#ffe2a0' : mix(p.near, '#000000', 0.3)
      g.fillRect(l.x, l.y, 1, 1)
    }

    // mist drifting over the hills and the lake
    const fogA = look.fog * (phase === 'day' ? 0.22 : 0.16)
    g.fillStyle = p.fog
    for (const [y, hgt, sp] of [
      [44, 5, 3],
      [53, 5, -2],
      [66, 6, 1.5],
    ]) {
      for (let x = -16; x < W + 16; x += 4) {
        const a = fogA * (0.55 + 0.45 * Math.sin((x + t * sp * 6) / 23 + y))
        if (a <= 0.02) continue
        g.globalAlpha = a
        g.fillRect(x, y + Math.round(Math.sin((x + t * sp * 4) / 31) * 2), 4, hgt)
      }
    }
    g.globalAlpha = 1

    // Xuân Hương lake: the far shore upside down and rippling, under the water's color
    for (let i = 0; i <= LAKE_END - HORIZON; i++) {
      const sy = HORIZON - 1 - Math.floor(i * 1.25)
      if (sy < 0) break
      g.drawImage(canvas, 0, sy, W, 1, Math.round(Math.sin(t * 2.2 + i * 0.6) * (0.6 + i * 0.05)), HORIZON + i, W, 1)
    }
    const water = g.createLinearGradient(0, HORIZON, 0, LAKE_END)
    water.addColorStop(0, p.water)
    water.addColorStop(1, p.deep)
    g.globalAlpha = 0.6
    g.fillStyle = water
    g.fillRect(0, HORIZON, W, LAKE_END - HORIZON + 1)
    // the far shore's lamps streaking across the water after dark
    if (dark) {
      g.fillStyle = '#ffc870'
      for (const l of s.farLamps) {
        for (let y = HORIZON + 1; y < LAKE_END - 1; y += 2) {
          if (Math.sin(t * 3 + y * 1.7 + l.seed) < -0.3) continue
          g.globalAlpha = 0.45 * (1 - (y - HORIZON) / (LAKE_END - HORIZON)) * (1 - look.gloom * 0.5)
          g.fillRect(l.x - 1 + Math.round(Math.sin(t * 2.2 + y * 0.6 + l.seed)), y, 2 + ((y >> 1) % 2), 1)
        }
      }
    }
    g.globalAlpha = 0.35
    g.fillStyle = dark ? '#ffd9a0' : '#ffffff'
    for (let k = 0; k < 12; k++) {
      const y = HORIZON + 2 + ((k * 7 + Math.floor(t * 3)) % (LAKE_END - HORIZON - 2))
      g.fillRect(((k * 53 + Math.floor(t * (6 + (k % 3)))) % (W + 20)) - 10, y, 3 + (k % 4), 1)
    }
    g.globalAlpha = 1

    g.drawImage(s.fg, 0, 0)

    // after dark the artichoke and the bud glow from inside, and the lamps are lit
    if (dark) {
      const pulse = 0.85 + 0.15 * Math.sin(t * 0.8)
      g.fillStyle = '#9dffd9'
      g.globalAlpha = 0.07 * pulse
      ellipse(g, ARTICHOKE.cx, ARTICHOKE.base - 30, 44, 40)
      g.globalAlpha = 0.06 * pulse
      ellipse(g, ARTICHOKE.cx, ARTICHOKE.base - 30, 34, 32)
      g.fillStyle = '#ffd36e'
      g.globalAlpha = 0.08 * pulse
      ellipse(g, BUD.cx, BUD.base - 16, 22, 22)
      g.globalAlpha = 1
    }
    for (const l of s.lamps) {
      if (dark) {
        g.globalAlpha = 0.18
        g.fillStyle = '#ffcf7a'
        ellipse(g, l.x, l.y + 10, 7, 3) // its pool of light on the paving
        disc(g, l.x, l.y, 2)
        g.globalAlpha = 1
        g.fillStyle = '#ffe9b0'
      } else g.fillStyle = mix(p.stone, '#000000', 0.5)
      g.fillRect(l.x - 1, l.y, 3, 1)
    }

    // people strolling: a coat, a head, an umbrella when it rains
    for (const m of crowd) {
      const x = Math.round(m.x + Math.sin(t * m.sp * 0.4 + m.ph) * 16)
      const y = Math.round(m.y + Math.cos(t * m.sp * 0.3 + m.ph) * 4)
      g.fillStyle = 'rgba(0,0,0,0.25)'
      g.fillRect(x, y + 2, 2, 1)
      g.fillStyle = dark ? mix(m.coat, '#000000', 0.45) : m.coat
      g.fillRect(x, y, 1, 2)
      g.fillStyle = dark ? '#8a6a5a' : '#f1c9a5'
      g.fillRect(x, y - 1, 1, 1)
      if (wet) {
        g.fillStyle = dark ? mix(m.brolly, '#000000', 0.35) : m.brolly
        g.fillRect(x - 1, y - 3, 3, 1)
        g.fillRect(x, y - 4, 1, 1)
      }
    }

    // rain: slanted streaks, a splash on the water or the paving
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
    g.fillStyle = '#ffffff'
    for (const fl of flakes) g.fillRect(Math.round((fl.x + Math.sin(t + fl.ph) * 4 + W) % W), Math.round((fl.y + t * fl.v) % H), 1, 1)
    for (const l of leaves) {
      const y = (l.y + t * l.v) % H
      const x = (l.x + t * 6 + Math.sin(t * 1.5 + l.ph) * 10 + W) % W
      const flat = Math.sin(t * 3 + l.ph) > 0
      g.fillStyle = l.c
      g.fillRect(Math.round(x), Math.round(y), flat ? 2 : 1, flat ? 1 : 2)
    }

    // thunder: now and then a flash and a jagged bolt down to the hills
    if (look.thunder) {
      if (t > strike.at) {
        const b = [{ x: 40 + r() * 240, y: 10 }]
        while (b.at(-1).y < 50) b.push({ x: b.at(-1).x + (r() - 0.5) * 12, y: b.at(-1).y + 4 + r() * 6 })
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
}
